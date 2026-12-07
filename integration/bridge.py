"""Forward NITAN MQTT button events to the HTTPS ingestion endpoint."""

import json
import logging
import os
import sqlite3
import ssl
from pathlib import Path
from threading import Event, Thread
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

import paho.mqtt.client as mqtt

TOPIC = "nitan/v1/devices/+/readings"
MAX_SIZE = 4096
LOG = logging.getLogger("nitan-bridge")


class NoRedirects(HTTPRedirectHandler):
    def redirect_request(self, request, file, code, message, headers, new_url):
        return None


def open_queue(path):
    db = sqlite3.connect(path, timeout=8)
    db.execute("PRAGMA journal_mode=WAL")
    db.execute(
        "CREATE TABLE IF NOT EXISTS outbox ("
        "id INTEGER PRIMARY KEY, body BLOB NOT NULL UNIQUE, rejected_status INTEGER)"
    )
    return db


def post_event(opener, endpoint, token, payload):
    request = Request(
        endpoint,
        data=payload,
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {token}"},
        method="POST",
    )
    with opener.open(request, timeout=8) as response:
        return response.status


def send_pending(path, endpoint, token, stop):
    opener = build_opener(NoRedirects())
    database = open_queue(path)
    delay = 2
    try:
        while not stop.is_set():
            row = database.execute(
                "SELECT id,body FROM outbox WHERE rejected_status IS NULL ORDER BY id LIMIT 1"
            ).fetchone()
            if row is None:
                stop.wait(1)
                continue
            identifier, payload = row
            try:
                status = post_event(opener, endpoint, token, payload)
            except HTTPError as error:
                status = error.code
            except (URLError, TimeoutError, OSError):
                status = 0

            if status in (200, 201):
                with database:
                    database.execute("DELETE FROM outbox WHERE id=?", (identifier,))
                LOG.info("Kiriman diterima dashboard (%s).", status)
                delay = 2
            elif status in (400, 409, 413, 415, 422):
                with database:
                    database.execute("UPDATE outbox SET rejected_status=? WHERE id=?", (status, identifier))
                LOG.error("Kiriman %s ditolak (%s) dan disimpan dalam antrean.", identifier, status)
                delay = 2
            else:
                LOG.warning("Dashboard belum menerima data (%s). Mencoba lagi dalam %s detik.", status, delay)
                stop.wait(delay)
                delay = min(delay * 2, 60)
    finally:
        database.close()


def main():
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    endpoint = os.environ["NITAN_INGEST_URL"]
    address = urlsplit(endpoint)
    token = os.environ["NITAN_INGEST_TOKEN"]
    if (address.scheme != "https" or not address.hostname or address.username or address.query
            or address.fragment or address.path != "/api/iot/readings"):
        raise ValueError("NITAN_INGEST_URL harus berupa URL HTTPS /api/iot/readings.")
    if len(token) < 24:
        raise ValueError("NITAN_INGEST_TOKEN terlalu pendek.")

    queue_path = Path(os.environ.get("NITAN_QUEUE_PATH", "nitan-outbox.sqlite3"))
    os.umask(0o077)
    queue_path.parent.mkdir(parents=True, exist_ok=True)
    database = open_queue(queue_path)
    stop = Event()
    client = mqtt.Client(
        mqtt.CallbackAPIVersion.VERSION2,
        client_id=os.environ.get("MQTT_CLIENT_ID", "nitan-dashboard-bridge"),
        clean_session=False,
        protocol=mqtt.MQTTv311,
        manual_ack=True,
    )
    if username := os.environ.get("MQTT_USERNAME"):
        client.username_pw_set(username, os.environ.get("MQTT_PASSWORD"))
    client.tls_set_context(ssl.create_default_context(cafile=os.environ.get("MQTT_CA_FILE")))
    client.reconnect_delay_set(min_delay=2, max_delay=45)

    def connected(connection, userdata, flags, reason_code, properties):
        if reason_code.is_failure:
            LOG.error("Broker menolak koneksi (%s).", reason_code)
            return
        connection.subscribe(TOPIC, qos=1)

    def on_message(connection, userdata, message):
        if message.retain or len(message.payload) > MAX_SIZE:
            LOG.warning("Pesan retained atau melebihi batas ukuran diabaikan.")
            connection.ack(message.mid, message.qos)
            return
        try:
            payload = json.loads(message.payload)
        except (UnicodeError, ValueError):
            LOG.warning("Pesan MQTT bukan JSON yang valid.")
            connection.ack(message.mid, message.qos)
            return
        if not isinstance(payload, dict) or payload.get("device_id") != message.topic.split("/")[-2]:
            LOG.warning("ID perangkat tidak sesuai dengan topik MQTT.")
            connection.ack(message.mid, message.qos)
            return
        try:
            with database:
                database.execute(
                    "INSERT OR IGNORE INTO outbox (body) VALUES (?)", (message.payload,)
                )
        except sqlite3.Error:
            LOG.exception("Antrean gagal menyimpan pesan. MQTT belum diberi ACK.")
            connection.disconnect()
            return
        connection.ack(message.mid, message.qos)

    client.on_connect = connected
    client.on_message = on_message
    sender = Thread(target=send_pending, args=(queue_path, endpoint, token, stop), daemon=True)
    sender.start()
    try:
        client.connect_async(os.environ["MQTT_HOST"], int(os.environ.get("MQTT_PORT", "8883")), keepalive=45)
        client.loop_forever(retry_first_connection=True)
    except KeyboardInterrupt:
        pass
    finally:
        stop.set()
        client.disconnect()
        sender.join(timeout=10)
        database.close()


if __name__ == "__main__":
    main()

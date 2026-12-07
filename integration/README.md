# Integrasi MQTT NITAN

Alur pengiriman berjalan dari tombol alat ke broker MQTT, lalu ke bridge HTTPS dan dashboard **Live IoT**. Satu tekanan tombol menghasilkan satu rekaman dengan tiga posisi sensor. Dashboard mengambil pembaruan setiap sekitar 4 detik saat tab terlihat dan menunjukkan waktu pengukuran. Waktu kiriman terakhir menunjukkan umur data yang tersedia. Status perangkat membutuhkan heartbeat terpisah bila diperlukan.

## Kontrak alat

Publikasikan ke `nitan/v1/devices/<device_id>/readings` menggunakan QoS 1 dan retain false. Akun alat di broker sebaiknya dibatasi pada topik miliknya. Akun bridge hanya perlu berlangganan topik pembacaan.

- Ikuti format di `button-event.json`. Nilai dan koordinat di file itu adalah contoh. Gunakan waktu UTC dari alat yang tersinkronisasi dan koordinat GPS hasil pengukuran.
- Isi `temperature_c` dengan urutan 20, 40, 60 cm. Pakai `null` untuk probe gagal dan kirim minimal satu bacaan valid. `mq7_raw` opsional dan ditampilkan apa adanya. `province` opsional.
- Gunakan ID perangkat yang tetap dan `event_id` berbeda untuk tiap tekanan tombol. Saat mengirim ulang kejadian yang sama, kirim payload dan ID yang sama. Gunakan `site_id` yang sama untuk pengukuran ulang titik fisik yang sama dan ID baru untuk titik yang berbeda.
- Debounce tombol di firmware. Antrekan pengiriman ketika jaringan putus. ACK broker menunjukkan penerimaan oleh broker. Verifikasi dashboard untuk memastikan kiriman sudah mencapai server.

## Menjalankan bridge

1. Di pengaturan deployment, tetapkan `NITAN_INGEST_TOKEN` sebagai secret yang dibuat secara acak dengan minimal 24 karakter. Terbitkan ulang versi dashboard agar pengaturan berlaku. Isi nilai yang sama pada konfigurasi bridge. Endpoint menerima penulisan setelah secret tersedia.
2. Di mesin yang diizinkan terhubung ke broker, isi `bridge.env` dari contoh. Konfigurasi default menggunakan MQTT lewat TLS dan port 8883. Gunakan kredensial broker yang dibatasi untuk bridge dan simpan file konfigurasi secara privat. Folder antrean harus dapat ditulis dan dipertahankan saat proses restart.
3. Jalankan dari folder paket.

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
test -e bridge.env || cp bridge.env.example bridge.env
chmod 600 bridge.env
# Isi broker, kredensial, dan token pada bridge.env sebelum melanjutkan.
set -a
. ./bridge.env
set +a
.venv/bin/python bridge.py
```

Bridge mengantrekan payload ke SQLite sebelum memberi ACK kepada broker. Kiriman sementara gagal tetap ada dalam antrean. Kiriman yang ditolak karena format atau konflik ID disimpan dengan kode HTTP untuk pemeriksaan.

Dashboard versi publik menampilkan koordinat, waktu, dan bacaan yang dikirim ke mode **Live IoT**. Gunakan lokasi uji untuk demo. Jika data lapangan harus dibatasi untuk petugas, atur pembatasan akses sebelum mengirim data tersebut.

## Cara menghitung

Untuk dua probe bertetangga pada kedalaman `d1` dan `d2` yang mengapit 60 °C, gunakan interpolasi linear.

```text
d60 = d1 + (60 - T1) / (T2 - T1) * (d2 - d1)
```

Pada data demo A-01, suhu 49,7 °C di 40 cm dan 62,8 °C di 60 cm memberi batas sekitar 55,7 cm di bawah permukaan. Jika probe terdangkal sudah mencapai 60 °C, dashboard menunjukkan batas kedalaman sesuai probe tersebut karena lapisan di atasnya belum terukur. Probe gagal tidak diinterpolasi melintasi celah bacaan. Simulasi 3D mengikuti suhu probe yang valid.

Prioritas dihitung dari suhu valid tertinggi pada tiap kiriman terbaru. Kategori tampilan adalah di bawah 50 °C, 50 hingga di bawah 60 °C, dan 60 °C ke atas. Heatmap demo memakai bobot jarak untuk memberi ilustrasi lokal. Mode Live IoT menampilkan titik aktual. Bacaan ini memperkirakan ambang suhu secara vertikal. Luas, arah, dan laju penyebaran belum dihitung.

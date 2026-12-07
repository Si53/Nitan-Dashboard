function watchLiveReadings({onReadings,onError}) {
 const interval=4000;
 let timer, busy=false, previous;
 async function poll() {
   if (document.hidden || busy) return;
   busy=true;
   try {
     const response=await fetch('/api/iot/latest',{signal:AbortSignal.timeout(6500),cache:'no-store'});
     if (!response.ok) throw Error('live_readings_unavailable');
     const payload=await response.json();
     if (payload.source!=='iot-button' || !Array.isArray(payload.points)) throw Error('invalid_live_response');
     const signature=JSON.stringify(payload.points);
     onReadings(payload,signature!==previous);
     previous=signature;
   } catch {
     onError();
   } finally {
     busy=false;
     if (!document.hidden) timer=setTimeout(poll,interval);
   }
 }
 document.addEventListener('visibilitychange',()=>{
   clearTimeout(timer);
   if (!document.hidden) poll();
 });
 poll();
}

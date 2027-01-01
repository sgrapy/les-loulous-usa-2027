export const MAX_VLOG_SOURCE_BYTES=8*1024**3;
export const AV_LIMITS=Object.freeze({video:6000000,audio:1000000,videoSeconds:30,audioSeconds:90,input:100*1024*1024});
export const avMime=kind=>kind==='video'?'video/webm;codecs=vp8,opus':'audio/webm;codecs=opus';
export function avSupported(kind){return !!globalThis.MediaRecorder?.isTypeSupported?.(avMime(kind));}
export function geometry(w,h,quality=1080){
 if(!Number.isFinite(w)||!Number.isFinite(h)||w<2||h<2||![720,1080].includes(quality))throw Error('MEDIA_FORMAT');
 const ratio=Math.min(1,quality/Math.min(w,h),(quality===1080?1920:1280)/Math.max(w,h));
 return {width:Math.max(2,Math.floor(w*ratio/2)*2),height:Math.max(2,Math.floor(h*ratio/2)*2)};
}
export function clipRange(total,start,duration,kind){
 const max=kind==='video'?AV_LIMITS.videoSeconds:AV_LIMITS.audioSeconds;
 if(!Number.isFinite(total)||total<=0||!Number.isFinite(start)||start<0||start>=total||!Number.isFinite(duration)||duration<=0)throw Error('MEDIA_RANGE');
 return {start,duration:Math.min(duration,max,total-start)};
}
export function bitrates(kind,seconds,limit){
 const b=Math.floor(limit*8*.85/Math.max(1,seconds));
 if(kind==='audio'){if(b<16000)throw Error('MEDIA_TOO_LARGE');return {audioBitsPerSecond:Math.min(64000,b)};}
 if(b<180000)throw Error('MEDIA_TOO_LARGE');
 return {videoBitsPerSecond:Math.min(1600000,b-48000),audioBitsPerSecond:48000};
}
function waitEvent(el,name,signal,timeout=10000){return new Promise((resolve,reject)=>{
 let timer;const clean=()=>{clearTimeout(timer);el.removeEventListener(name,ok);el.removeEventListener('error',fail);signal?.removeEventListener('abort',cancel);};
 const ok=()=>{clean();resolve();},fail=()=>{clean();reject(Error('MEDIA_DECODE'));},cancel=()=>{clean();reject(Error('MEDIA_CANCELLED'));};
 if(signal?.aborted)return cancel();el.addEventListener(name,ok,{once:true});el.addEventListener('error',fail,{once:true});signal?.addEventListener('abort',cancel,{once:true});timer=setTimeout(fail,timeout);
});}
function recorder(stream,kind,seconds,limit,signal,progress,onStop){
 if(!avSupported(kind))throw Error('MEDIA_AV_UNSUPPORTED');
 const mimeType=avMime(kind),r=new MediaRecorder(stream,{mimeType,...bitrates(kind,seconds,limit)});
 return new Promise((resolve,reject)=>{
  const chunks=[];let bytes=0,reason='',timer,tick,started=performance.now();
  function stop(){if(r.state!=='inactive')r.stop();}
  function abort(){reason='MEDIA_CANCELLED';stop();}
  function hidden(){if(document.hidden){reason='MEDIA_BACKGROUND';stop();}}
  function clean(){clearTimeout(timer);clearInterval(tick);signal?.removeEventListener('abort',abort);document.removeEventListener('visibilitychange',hidden);}
  r.ondataavailable=e=>{if(e.data.size){bytes+=e.data.size;if(bytes>limit){reason='MEDIA_TOO_LARGE';stop();}else chunks.push(e.data);}};
  r.onerror=()=>{reason='MEDIA_ENCODE';stop();clean();reject(Error(reason));};
  r.onstop=()=>{clean();const blob=new Blob(chunks,{type:kind+'/webm'});if(reason||!blob.size||blob.size>limit)reject(Error(reason||'MEDIA_TOO_LARGE'));else resolve(blob);};
  if(signal?.aborted||document.hidden){reject(Error(signal?.aborted?'MEDIA_CANCELLED':'MEDIA_BACKGROUND'));return;}
  signal?.addEventListener('abort',abort,{once:true});document.addEventListener('visibilitychange',hidden);onStop?.(stop);
  try{r.start(250);timer=setTimeout(stop,seconds*1000);tick=setInterval(()=>progress?.(Math.min(99,Math.round((performance.now()-started)/(seconds*1000)*100))),200);}
  catch(e){clean();reject(e);}
 });
}
// Trigger resume synchronously from the user gesture, never wait indefinitely.
export function resumeAudio(context,signal,timeout=5000){
 return new Promise((resolve,reject)=>{
  let timer,finished=false;
  const done=error=>{if(finished)return;finished=true;clearTimeout(timer);signal?.removeEventListener('abort',cancel);error?reject(error):resolve(context)};
  const cancel=()=>done(Error('MEDIA_CANCELLED'));
  if(signal?.aborted)return cancel();
  signal?.addEventListener('abort',cancel,{once:true});
  timer=setTimeout(()=>done(Error('MEDIA_AUDIO_START')),timeout);
  try{Promise.resolve(context.resume()).then(()=>done(context.state==='running'?null:Error('MEDIA_AUDIO_START')),()=>done(Error('MEDIA_AUDIO_START')))}catch{done(Error('MEDIA_AUDIO_START'))}
 });
}
export function startAudio(signal){
 const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;if(!Audio)throw Error('MEDIA_AV_UNSUPPORTED');
 const context=new Audio();
 const ready=resumeAudio(context,signal);ready.catch(()=>{});
 return {context,ready,close:()=>context.close().catch(()=>{})};
}
// The original stays as a local File/object URL. Only each encoded clip is sent.
export function validAVSource(file,kind,inputLimit=AV_LIMITS.input){
 const hardLimit=kind==='video'?MAX_VLOG_SOURCE_BYTES:AV_LIMITS.input;
 return !!file&&Number.isSafeInteger(file.size)&&file.size>0&&file.size<=Math.min(hardLimit,inputLimit);
}
export async function prepareClip(file,kind,opts){
 if(!validAVSource(file,kind,opts.inputLimit))throw Error('MEDIA_SOURCE_SIZE');
 if(!avSupported(kind))throw Error('MEDIA_AV_UNSUPPORTED');
 const {signal,progress,limit,quality=1080}=opts;
 const decodeTimeout=opts.inputLimit>AV_LIMITS.input?45000:10000;
 const own=!opts.audio,audio=opts.audio||startAudio(signal),context=audio.context,el=document.createElement(kind==='video'?'video':'audio'),url=URL.createObjectURL(file);
 let frame,stream,canvasStream,drawTimer,source,ended,playTimer;
 try{
  await audio.ready;if(context.state!=='running')await resumeAudio(context,signal);el.preload='auto';el.playsInline=true;
  const loaded=waitEvent(el,'loadeddata',signal,decodeTimeout);el.src=url;await loaded;
  const range=clipRange(el.duration,opts.start,opts.duration,kind);
  if(range.start>0){const seek=waitEvent(el,'seeked',signal,decodeTimeout);el.currentTime=range.start;await seek;}
  const dest=context.createMediaStreamDestination();source=context.createMediaElementSource(el);source.connect(dest);
  stream=new MediaStream(dest.stream.getAudioTracks());
  if(kind==='video'){
   const dims=geometry(el.videoWidth,el.videoHeight,quality),canvas=document.createElement('canvas');canvas.width=dims.width;canvas.height=dims.height;
   if(!canvas.captureStream)throw Error('MEDIA_AV_UNSUPPORTED');
   const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw Error('MEDIA_AV_UNSUPPORTED');
   const draw=()=>ctx.drawImage(el,0,0,canvas.width,canvas.height);draw();canvasStream=canvas.captureStream(24);
   for(const t of canvasStream.getVideoTracks())stream.addTrack(t);
   drawTimer=setInterval(draw,1000/24);
  }
  let stop;const result=recorder(stream,kind,range.duration+.15,limit,signal,progress,fn=>stop=fn);
  // Observe rejection immediately even if playback fails.
  result.catch(()=>{});ended=()=>stop?.();el.addEventListener('ended',ended,{once:true});
  try{await Promise.race([el.play(),new Promise((_,reject)=>{playTimer=setTimeout(()=>reject(Error('MEDIA_DECODE')),4000);})]);}catch(e){stop?.();throw e;}
  const blob=await result;return {blob,kind,duration:range.duration};
 }finally{clearTimeout(playTimer);clearInterval(drawTimer);if(ended)el.removeEventListener('ended',ended);el.pause();el.removeAttribute('src');el.load();source?.disconnect();stream?.getTracks().forEach(t=>t.stop());canvasStream?.getTracks().forEach(t=>t.stop());if(own)await audio.close();URL.revokeObjectURL(url);}
}
export async function recordMicrophone({signal,limit,progress,onStop}){
 if(!avSupported('audio')||!navigator.mediaDevices?.getUserMedia)throw Error('MEDIA_AV_UNSUPPORTED');
 const stream=await navigator.mediaDevices.getUserMedia({audio:true,video:false});
 try{if(signal?.aborted)throw Error('MEDIA_CANCELLED');const blob=await recorder(stream,'audio',AV_LIMITS.audioSeconds,limit,signal,progress,onStop);return {blob,kind:'audio'};}
 finally{stream.getTracks().forEach(t=>t.stop());}
}

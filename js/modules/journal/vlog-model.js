export const MAX_CLIPS=20, SEGMENT_SECONDS=29.5, MAX_VLOG_SECONDS=MAX_CLIPS*SEGMENT_SECONDS;
export function vlogSegments(duration,available=MAX_CLIPS){
 if(!Number.isFinite(duration)||duration<=0||duration>available*SEGMENT_SECONDS+0.001)throw Error('VLOG_DURATION');
 return Array.from({length:Math.ceil(duration/SEGMENT_SECONDS)},(_,i)=>({start:i*SEGMENT_SECONDS,duration:Math.min(SEGMENT_SECONDS,duration-i*SEGMENT_SECONDS)}));
}

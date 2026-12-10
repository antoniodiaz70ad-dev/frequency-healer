type Segment={from:number;to:number;tones:number[];beat?:number};
export function createCcsPlayback(segments:Segment[],offset:number,volume:number){
 const scope=globalThis as typeof globalThis&{webkitAudioContext?:typeof AudioContext};
 const Constructor=scope.AudioContext??scope.webkitAudioContext;
 if(!Constructor)throw new Error('Audio no disponible');
 const ctx=new Constructor(),master=ctx.createGain();
 master.gain.value=volume;master.connect(ctx.destination);
 const nodes:OscillatorNode[]=[];
 let closed=false;
 const stop=()=>{if(closed)return;closed=true;for(const node of nodes){try{node.stop();}catch{}node.disconnect();}master.disconnect();void ctx.close().catch(()=>{});};
 const ready=ctx.resume().then(()=>{
  if(closed)return;
  if(ctx.state!=='running')throw new Error('Audio suspendido');
  const origin=ctx.currentTime+.05;
  for(const segment of segments){
   if(segment.to<=offset)continue;
   const start=origin+Math.max(0,segment.from-offset),end=origin+segment.to-offset;
   const fade=Math.min(.08,(end-start)/3);
   for(const hz of segment.tones){
    const channels=segment.beat?[[-1,hz],[1,hz+segment.beat]]:[[0,hz]];
    for(const [pan,freq] of channels){
     const osc=ctx.createOscillator(),gain=ctx.createGain();
     osc.frequency.value=freq;osc.type='sine';
     const level=1/segment.tones.length;
     gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(level,start+fade);gain.gain.setValueAtTime(level,end-fade);gain.gain.linearRampToValueAtTime(0,end);
     osc.connect(gain);
     if(pan!==0){const p=ctx.createStereoPanner();p.pan.value=pan;gain.connect(p);p.connect(master);}else gain.connect(master);
     nodes.push(osc);osc.start(start);osc.stop(end);
    }
   }
  }
 }).catch(error=>{stop();throw error;});
 return {ready,stop,setVolume(value:number){if(!closed)master.gain.setTargetAtTime(value,ctx.currentTime,.03);}};
}

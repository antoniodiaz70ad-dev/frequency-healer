// Decode before the first play. The media element owns the entire timeline,
// including reflection time. No Web Audio graph or JS cue runs during playback.
export const phases = [
  {name:"Presencia", at:0}, {name:"Desidentificación", at:120},
  {name:"Memoria del futuro", at:240}, {name:"Reconstrucción inversa", at:420},
  {name:"Ruptura del automatismo", at:540}, {name:"Registro", at:660}
];
export const seconds = 720;
export const rate = 24000;
export const storageKey = "fh-architect-isabella-v1";
const positions = [...phases.map(p => p.at), 700];

export function readPack(data:unknown): string[] {
  const p = data as {schema?:string; track?:number; clips?:unknown[]};
  if (p?.schema !== "fh.isabella.c.1" || p.track !== 9 || !Array.isArray(p.clips)
    || ![6,7].includes(p.clips.length) || !p.clips.every(x => typeof x === "string" &&
    x.length > 0 && x.length <= 800000 && /^[A-Za-z0-9+/]+={0,2}$/.test(x)))
    throw Error("Selecciona la guía del Arquitecto de Isabella C.");
  return p.clips as string[];
}

// Store only the fixed narration on this device. Never store the private origin,
// nonce, voice credentials or journal contents. Cache failures are nonfatal.
export async function cachedClips(value?:string[]|null): Promise<string[]|undefined> {
  const key = "/emocion/arquitecto-isabella-local";
  if(value === null){ await caches.delete(storageKey); return; }
  const cache = await caches.open(storageKey);
  if(value){
    await cache.put(key, Response.json({schema:"fh.isabella.c.1",track:9,clips:value}));
    return;
  }
  const response = await cache.match(key);
  if(response) return readPack(await response.json());
}

export type SoundBed = "original" | "geometric";
export async function renderGuide(encoded:string[],soundBed:SoundBed="original") {
  const decoder = new OfflineAudioContext(1,rate,rate);
  const speech:Float32Array[]=[];
  for(const clip of encoded){
    const bytes=Uint8Array.from(atob(clip),s=>s.charCodeAt(0));
    const audio=await decoder.decodeAudioData(bytes.buffer);
    if(audio.sampleRate!==rate || audio.numberOfChannels<1) throw Error("Formato de audio incompatible.");
    speech.push(audio.getChannelData(0));
  }
  return renderWave(speech,soundBed);
}

export function renderWave(speech:Float32Array[],soundBed:SoundBed="original") {
  if(speech.length!==6 && speech.length!==7)throw Error("Faltan indicaciones.");
  const bytes=seconds*rate*2;
  const buffer=new ArrayBuffer(44+bytes), header=new DataView(buffer);
  const tag=(offset:number,name:string)=>new Uint8Array(buffer,offset,name.length).set(new TextEncoder().encode(name));
  tag(0,"RIFF");header.setUint32(4,36+bytes,true);tag(8,"WAVEfmt ");
  header.setUint32(16,16,true);header.setUint16(20,1,true);header.setUint16(22,1,true);
  header.setUint32(24,rate,true);header.setUint32(28,2*rate,true);
  header.setUint16(32,2,true);header.setUint16(34,16,true);
  tag(36,"data");header.setUint32(40,bytes,true);
  const out = new Int16Array(buffer,44);
  // One seamless, softly breathing fifth. Leave headroom for voice and bells.
  const tau = Math.PI*2, bed = new Int16Array(rate*12);
  for(let i=0;i<bed.length;i++){
    const t=i/rate;
    bed[i]=(170-75*Math.cos(tau*t/12))*(Math.sin(tau*220*t)+.35*Math.sin(tau*330*t));
  }
  for(let start=0;start<out.length;start+=bed.length)out.set(bed,start);
  // Optional 3-minute fifth during Memoria del futuro. Mix inside the same
  // WAV, not a second player or a separate cue; preserve all narration positions.
  if(soundBed==="geometric"){
    const from=phases[2].at*rate,to=phases[3].at*rate,fadeSamples=rate*2;
    const fifth=new Int16Array(bed.length);
    for(let i=0;i<fifth.length;i++){
      const t=i/rate;
      fifth[i]=(170-75*Math.cos(tau*t/12))*(Math.sin(tau*432*t)+.35*Math.sin(tau*648*t));
    }
    for(let i=from;i<to;i++){
      const mix=Math.min(1,(i-from)/fadeSamples,(to-1-i)/fadeSamples);
      out[i]=out[i]*(1-mix)+fifth[i%fifth.length]*mix;
    }
  }
  function bell(at:number,hz:number){
    const start=at*rate;
    for(let i=0;i<3*rate;i++){
      const t=i/rate;
      out[start+i]+=1500*Math.min(1,t*28)*Math.exp(-2.1*t)*(Math.sin(tau*hz*t)+.28*Math.sin(tau*hz*2*t));
    }
  }
  speech.forEach((clip,n)=>{
    const at=positions[n];
    const end=n===5 && speech.length===6 ? seconds : positions[n+1]??seconds;
    if(clip.length<rate/4 || clip.length>(end-at-4)*rate) throw Error("Duración de la indicación inválida.");
    let peak=0;
    for(const sample of clip)peak=Math.max(peak,Math.abs(sample));
    if(!Number.isFinite(peak)||peak<.0001)throw Error("Indicación sin audio.");
    const gain=26000/peak, start=(at+1)*rate;
    bell(at,n%2?660:440);
    for(let i=0;i<clip.length;i++){
      const fade=Math.min(1,i/120,(clip.length-i-1)/120);
      out[start+i]+=clip[i]*gain*fade;
    }
  });
  bell(715,440);bell(716,660);
  for(let i=0;i<rate;i++){
    out[i]*=i/rate;
    out[out.length-1-i]*=i/rate;
  }
  return new Blob([buffer],{type:"audio/wav"});
}

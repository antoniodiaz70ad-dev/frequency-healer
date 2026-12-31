"use client";
import {useCallback, useEffect, useRef, useState} from "react";
import {cachedClips, phases, readPack, renderGuide, seconds, type SoundBed} from "./architect-audio";

const fmt=(n:number)=>Math.floor(n/60).toString().padStart(2,"0")+":"+(n%60).toString().padStart(2,"0");
const gold = "#ffdb9d";
const button = {background:gold,color:"#12213a",padding:"15px 12px",fontSize:16,fontWeight:700,border:0,borderRadius:14,width:"100%",cursor:"pointer"};
const secondary = {...button,background:"#182c46",color:"#e2f2ff",border:"1px solid #47607b",fontWeight:500};
type SessionNavigator = {audioSession?:{type:string}};

 function introWave(){
  const b=new ArrayBuffer(44+48000*4),d=new DataView(b)
  const tag=(i:number,s:string)=>new Uint8Array(b,i,s.length).set(new TextEncoder().encode(s))
  tag(0,'RIFF');tag(8,'WAVEfmt ');tag(36,'data')
  for(const [i,v] of [[4,b.byteLength-8],[16,16],[24,24000],[28,48000],[40,b.byteLength-44]])d.setUint32(i,v,true)
  for(const [i,v] of [[20,1],[22,1],[32,2],[34,16]])d.setUint16(i,v,true)
  const out=new Int16Array(b,44)
  for(let i=0;i<out.length;i++)out[i]=380*Math.sin(Math.PI*i/out.length)**2*Math.sin(2*Math.PI*220*i/24000)
  return new Blob([b],{type:'audio/wav'})
 }

export default function ContinuousGuide({origin,guide}:{origin:string;guide:string[]}) {
  const [message,report]=useState("Buscando tu guía en este dispositivo…");
  const [url,show]=useState("");
  const [busy,wait]=useState(true);
  const [playing,playState]=useState(false);
  const [position,move]=useState(0);
  const [started,markStarted]=useState(false);
  const [ended,finish]=useState(false);
  const remember=useRef(true);
  const [soundBed,showSoundBed]=useState<SoundBed>("original");
  const selectedBed=useRef<SoundBed>("original");
  const renderedBed=useRef<SoundBed>("original");
  const voiceClips=useRef<string[]|null>(null);
  const bridge=useRef<HTMLIFrameElement>(null);
  const [ready,setReady]=useState("");
  const [blocked,setBlocked]=useState(false);
  const pending=useRef("");
  const timer=useRef<number>(0);
  const player="/frequency-healer/arquitecto";
  const audio=useRef<HTMLAudioElement>(null);
  const sequence=useRef(0);
  const release=useRef<null|(()=>void)>(null);
  const source=useRef("");
  const [attempt,retry]=useState(0);

  const prepare=useCallback(async (clips:string[],cached=false,auto=false)=>{
    const run=++sequence.current;
    wait(true);report("Uniendo la voz, las pausas y el cierre en una pista de 12 minutos…");
    try{
      const variant=selectedBed.current;
      const wave=await renderGuide(clips,variant);
      if(run!==sequence.current)return;
      voiceClips.current=clips;renderedBed.current=variant;
      if(source.current)URL.revokeObjectURL(source.current);
      source.current=URL.createObjectURL(wave);
      if(audio.current){audio.current.loop=false;audio.current.src=source.current;}
      show(source.current);move(0);markStarted(false);finish(false);wait(false);
      report(cached?"Guía preparada con la voz de este dispositivo.":"Isabella C lista para escuchar.");
      if(auto && audio.current){
        const el=audio.current;
        void el.play().catch(()=>{if(run===sequence.current)report("La pista está lista. Pulsa Reproducir para continuar.");});
      }
      if(!cached && remember.current){
        try { await cachedClips(clips); }
        catch { if(run===sequence.current) report("Pista lista para esta sesión. Puedes descargarla para conservarla."); }
      }
      return true;
    }catch{
      if(run===sequence.current){
        wait(false);
        if(voiceClips.current&&source.current){selectedBed.current=renderedBed.current;showSoundBed(renderedBed.current);report("No se pudo cambiar el acompañamiento; la pista anterior sigue disponible.");}
        else report("No se pudo leer la guía completa. Vuelve a cargar el archivo del Arquitecto.");
      }
      return false;
    }
  },[]);

  useEffect(()=>{
    const run=++sequence.current;
    void cachedClips().catch(()=>undefined).then(clips=>{
      if(sequence.current!==run)return;
      if(clips?.length)void prepare(clips,true);
      else{wait(false);report("");}
    });
    return ()=>{
      ++sequence.current;pending.current="";window.clearTimeout(timer.current);
      release.current?.();release.current=null;
      if(source.current)URL.revokeObjectURL(source.current);
      source.current="";
    };
  },[prepare]);

  function stopIntro(){
    const el=audio.current;
    if(el?.loop){el.pause();el.loop=false;el.removeAttribute("src");el.load();}
    if(source.current){URL.revokeObjectURL(source.current);source.current="";}
    release.current?.();release.current=null;
  }
  function failed(){
    pending.current="";window.clearTimeout(timer.current);stopIntro();
    wait(false);setBlocked(true);report("No se pudo conectar la voz. Reintenta aquí o importa la guía guardada.");
  }
  useEffect(()=>{
    if(!origin||url)return;
    const check=window.setTimeout(()=>{if(!pending.current)setBlocked(true);},9000);
    async function receive(e:MessageEvent){
      if(!bridge.current||e.source!==bridge.current.contentWindow||e.origin!==origin)return;
      if(e.data?.type==="fh-ready"){
        window.clearTimeout(check);setReady(origin);setBlocked(false);return;
      }
      if(!pending.current||e.data?.nonce!==pending.current)return;
      if(e.data.type==="fh-progress"){
        report("Preparando Isabella C · "+(Number(e.data.i)+1)+" de 7. Mantén la pantalla encendida.");return;
      }
      if(e.data.type==="fh-error"){failed();return;}
      if(e.data.type!=="fh-pack")return;
      pending.current="";window.clearTimeout(timer.current);
      try{
        const ok=await prepare(readPack(e.data.pack),false,true);
        if(ok===false)failed();
      }catch{failed();}
    }
    window.addEventListener("message",receive);
    return ()=>{window.clearTimeout(check);window.removeEventListener("message",receive);};
  },[origin,prepare,url,attempt]);

  function connect(){
    const win=bridge.current?.contentWindow,el=audio.current;
    if(!el||!win||pending.current||ready!==origin)return;
    pending.current=crypto.randomUUID();
    wait(true);report("Preparando Isabella C… Mantén la pantalla encendida.");
    bindSession(el);
    source.current=URL.createObjectURL(introWave());
    el.src=source.current;el.loop=true;
    void el.play().catch(()=>{});
    timer.current=window.setTimeout(failed,180000);
    win.postMessage({type:"fh-start",nonce:pending.current},origin);
  }
  function bindSession(el:HTMLAudioElement){
    if(release.current)return;
    const sound=(navigator as unknown as SessionNavigator).audioSession;
    const old=sound?.type;
    try{if(sound)sound.type="playback";}catch{}
    const media=navigator.mediaSession;
    const actions:MediaSessionAction[]=[];
    if(media){
      try{media.metadata=new MediaMetadata({title:"Protocolo del Arquitecto",artist:"Isabella C",album:"Frequency Healer"});}catch{}
      const set=(key:MediaSessionAction,fn:(detail:MediaSessionActionDetails)=>void)=>{
        try{media.setActionHandler(key,fn);actions.push(key);}catch{}
      };
      const seek=(t:number)=>{ el.currentTime=Math.max(0,Math.min(seconds,t)); };
      set("play",()=>{void el.play().catch(()=>report("Pulsa Reanudar para seguir."));});
      set("pause",()=>el.pause());
      set("seekto",e=>{if(e.seekTime!==undefined)seek(e.seekTime);});
      set("seekbackward",e=>seek(el.currentTime-(e.seekOffset||15)));
      set("seekforward",e=>seek(el.currentTime+(e.seekOffset||15)));
    }
    release.current=()=>{
      el.pause();
      try{if(sound&&old)sound.type=old;}catch{}
      if(media){
        for(const key of actions)try{media.setActionHandler(key,null);}catch{}
        try{media.metadata=null;media.playbackState="none";}catch{}
      }
    };
  }
  function toggle(){
    const el=audio.current;
    if(!el||!url||busy)return;
    if(!el.paused){el.pause();return;}
    if(el.ended)el.currentTime=0;
    bindSession(el);
    void el.play().catch(()=>{
      release.current?.();release.current=null;
      report("Safari no inició la reproducción. Vuelve a pulsar o descarga la pista completa.");
    });
  }
  function remove(){
    ++sequence.current;voiceClips.current=null;
    audio.current?.pause();release.current?.();release.current=null;
    URL.revokeObjectURL(source.current);source.current="";audio.current?.removeAttribute("src");show("");playState(false);markStarted(false);move(0);finish(false);
    report("");
    void cachedClips(null).catch(()=>report("No se pudo borrar la copia local. Revisa el almacenamiento de Safari."));
  }
  function changeBed(value:SoundBed){
    if(busy||playing||(started&&!ended)||value===selectedBed.current)return;
    selectedBed.current=value;showSoundBed(value);
    if(voiceClips.current)void prepare(voiceClips.current,true);
  }
  const step=phases.filter(p=>p.at<=position).length-1;
  return <article style={{background:"#11243a",borderRadius:20,padding:18,marginBottom:16}}>
    <div style={{color:"#9beddc",fontSize:14,letterSpacing:1}}>ISABELLA C · MANOS LIBRES</div>
    <fieldset disabled={busy||playing||(started&&!ended)} style={{border:"1px solid #47607b",borderRadius:12,padding:12,marginTop:12}}>
      <legend>Acompañamiento sonoro</legend>
      <label><input type="radio" name="architect-bed" checked={soundBed==="original"} onChange={()=>changeBed("original")}/> Original · 220 + 330 Hz</label>
      <label style={{display:"block",marginTop:8}}><input type="radio" name="architect-bed" checked={soundBed==="geometric"} onChange={()=>changeBed("geometric")}/> Resonancia geométrica · 432 + 648 Hz</label>
      {soundBed==="geometric"&&<p style={{fontSize:14}}>Durante Memoria del futuro (4:00–7:00), escucha la quinta y, si te resulta útil, representa círculos o tu escena elegida. Isabella conserva sus indicaciones. Escucha a volumen cómodo; la proporción es matemática, no un efecto garantizado.</p>}
    </fieldset>
    {!url&&origin&&<iframe key={origin+":"+attempt} ref={bridge} hidden title="Preparación privada de Isabella C" referrerPolicy="no-referrer" src={origin+player+"/bridge"}/>}
    <audio ref={audio} preload="auto" playsInline
        onPlay={e=>{if(e.currentTarget.loop)return;bindSession(e.currentTarget);markStarted(true);playState(true);finish(false);report("");try{navigator.mediaSession.playbackState="playing";}catch{}}}
        onPause={e=>{if(e.currentTarget.loop)return;playState(false);try{navigator.mediaSession.playbackState="paused";}catch{}}}
        onTimeUpdate={e=>!e.currentTarget.loop&&move(Math.floor(e.currentTarget.currentTime))}
        onEnded={()=>{finish(true);move(seconds);playState(false);release.current?.();release.current=null;}}
        onError={()=>report("No se pudo abrir el audio. Descarga la pista o carga la guía otra vez.")}/>
    {url?<><h3 style={{font:"25px Georgia,serif",margin:"14px 0"}} aria-live="polite">{ended?"Práctica terminada":(step+1)+" de 6 · "+phases[step].name}</h3>
      <p>{ended?"Cuando quieras, anota tu acción en Génesis. Esta escucha no generó registros.":guide[step]}</p>
      
      <input type="range" aria-label="Posición de la práctica" min={0} max={seconds} value={position}
        onChange={e=>{const el=audio.current;if(el){el.currentTime=+e.target.value;move(el.currentTime);finish(false);}}}
        style={{display:"block",width:"100%",height:36,accentColor:gold}}/>
      <div style={{display:"flex",justifyContent:"space-between",fontVariantNumeric:"tabular-nums",marginBottom:14}}><span>{fmt(position)}</span><span>12:00</span></div>
      <button type="button" style={button} disabled={busy} onClick={toggle}>{playing?"Pausar":ended?"Escuchar de nuevo":started||position?"Reanudar":"Reproducir con Isabella C"}</button>
      <p>Cuando oigas la voz, puedes bloquear la pantalla. Las seis fases avanzan solas. Responde mentalmente.</p>
      <a href={busy?undefined:url} aria-disabled={busy} download={soundBed==="geometric"?"Arquitecto-Isabella-C-Geometrico-12min.wav":"Arquitecto-Isabella-C-12min.wav"} style={{color:gold}}>Descargar pista completa · WAV</a>
      <p style={{fontSize:14}}>Si el audio se interrumpe, pulsa Reanudar aquí o desde la pantalla bloqueada.</p>
      {!playing&&<details><summary>Administrar voz</summary><button type="button" onClick={remove} style={secondary}>Quitar guía de este navegador</button></details>}
    </>:!busy&&<>
      <p>Mantén la pantalla encendida hasta oír a Isabella. Después puedes bloquear el iPhone.</p>
      {origin?(blocked?<button type="button" style={button} onClick={()=>{setReady("");setBlocked(false);retry(n=>n+1);report("");}}>Reintentar aquí</button>
        :<button type="button" disabled={ready!==origin} style={button} onClick={connect}>{ready===origin?"Iniciar con Isabella C":"Conectando la voz…"}</button>)
        :<a href="#conexion-atenea" style={{color:gold}}>Conectar mi ATENEA privada</a>}
      <p style={{fontSize:14}}>Solo las frases de la guía se generan con créditos de ElevenLabs. El micrófono queda apagado.</p>
      <label><input type="checkbox" defaultChecked onChange={e=>{remember.current=e.target.checked;}}/> Conservar la voz en este navegador</label>
      <details style={{marginTop:14}}><summary>Importar guía de voz · JSON</summary>
        <label>Pegar paquete de voz
          <textarea rows={2} style={{width:"100%"}} placeholder="Pega la guía en JSON" onPaste={e=>{
            e.preventDefault();
            try{
              const raw=e.clipboardData.getData("text/plain");
              if(raw.length>6000000)throw Error();
              void prepare(readPack(JSON.parse(raw)));
            }catch{report("El paquete de voz no es válido.");}
          }}/>
        </label>
        <label>Archivo de Isabella C<input type="file" accept=".json,application/json" style={{width:"100%",marginTop:12}} onChange={async e=>{
          const file=e.target.files?.[0];e.target.value="";if(!file)return;
          try{
            if(file.size>6000000)throw Error();
            const clips=readPack(JSON.parse(await file.text()));pending.current="";
            await prepare(clips);
          }catch{report("Elige el JSON de Isabella C para Arquitecto.");}
        }}/></label>
      </details>
    </>}
    <div role="status" style={{color:"#b3e7df",marginTop:12}}>{message}</div>
  </article>;
}

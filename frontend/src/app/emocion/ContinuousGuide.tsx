"use client";
import {useCallback, useEffect, useRef, useState} from "react";
import {cachedClips, phases, readPack, renderGuide, seconds} from "./architect-audio";

const fmt=(n:number)=>Math.floor(n/60).toString().padStart(2,"0")+":"+(n%60).toString().padStart(2,"0");
const gold = "#ffdb9d";
const button = {background:gold,color:"#12213a",padding:"15px 12px",fontSize:16,fontWeight:700,border:0,borderRadius:14,width:"100%",cursor:"pointer"};
const secondary = {...button,background:"#182c46",color:"#e2f2ff",border:"1px solid #47607b",fontWeight:500};
type SessionNavigator = {audioSession?:{type:string}};

export default function ContinuousGuide({origin,guide}:{origin:string;guide:string[]}) {
  const [message,report]=useState("Buscando tu guía en este dispositivo…");
  const [url,show]=useState("");
  const [busy,wait]=useState(true);
  const [playing,playState]=useState(false);
  const [position,move]=useState(0);
  const [started,markStarted]=useState(false);
  const [ended,finish]=useState(false);
  const remember=useRef(true);
  const pending=useRef<{win:Window;origin:string;nonce:string}|null>(null);
  const audio=useRef<HTMLAudioElement>(null);
  const sequence=useRef(0);
  const release=useRef<null|(()=>void)>(null);
  const source=useRef("");
  const path="/?viva=1&inicio=2&isac=audio&track=9&continuo=1";

  const prepare=useCallback(async (clips:string[],cached=false)=>{
    const run=++sequence.current;
    wait(true);report("Uniendo la voz, las pausas y el cierre en una pista de 12 minutos…");
    try{
      const wave=await renderGuide(clips);
      if(run!==sequence.current)return;
      if(source.current)URL.revokeObjectURL(source.current);
      source.current=URL.createObjectURL(wave);
      show(source.current);move(0);finish(false);wait(false);
      report(cached?"Guía recuperada de este dispositivo.":"Isabella C lista para escuchar.");
      if(!cached && remember.current){
        try { await cachedClips(clips); }
        catch { if(run===sequence.current) report("Pista lista para esta sesión. Puedes descargarla para conservarla."); }
      }
      return true;
    }catch{
      if(run===sequence.current){
        wait(false);report("No se pudo leer la guía completa. Vuelve a cargar el archivo del Arquitecto.");
      }
      return false;
    }
  },[]);

  useEffect(()=>{
    const run=++sequence.current;
    void cachedClips().catch(()=>undefined).then(clips=>{
      if(sequence.current!==run)return;
      if(clips)void prepare(clips,true);
      else{wait(false);report("");}
    });
    return ()=>{
      ++sequence.current;pending.current=null;
      release.current?.();release.current=null;
      if(source.current)URL.revokeObjectURL(source.current);
      source.current="";
    };
  },[prepare]);

  useEffect(()=>{
    async function receive(e:MessageEvent){
      const req=pending.current;
      if(!req||req.win!==e.source||req.origin!==e.origin||req.origin!==origin||req.nonce!==e.data?.nonce)return;
      if(e.data.type==="isa-ready")req.win.postMessage({type:"isa-accept",nonce:req.nonce},origin);
      if(e.data.type!=="isa-clips")return;
      try{
        const clips=readPack(e.data.pack);
        pending.current=null;
        // Acknowledge receipt before iOS suspends the background Frequency Healer tab.
        req.win.postMessage({type:"isa-received",nonce:req.nonce},origin);
        await prepare(clips);
      }catch{report("El archivo no corresponde al Arquitecto. Prueba con la descarga de ATENEA.");}
    }
    window.addEventListener("message",receive);
    return ()=>window.removeEventListener("message",receive);
  },[origin,prepare]);

  function connect(){
    const nonce=crypto.randomUUID(), win=window.open(origin+path+"#isa-link="+nonce,"_blank");
    pending.current=win?{win,origin,nonce}:null;
    report(win?"Pulsa Preparar en ATENEA y vuelve aquí. Si las pestañas no se conectan, importa el archivo de voz.":"Abre ATENEA desde el enlace de descarga e importa el archivo.");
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
    if(!el||!url)return;
    if(!el.paused){el.pause();return;}
    if(el.ended)el.currentTime=0;
    bindSession(el);
    void el.play().catch(()=>{
      release.current?.();release.current=null;
      report("Safari no inició la reproducción. Vuelve a pulsar o descarga la pista completa.");
    });
  }
  function remove(){
    ++sequence.current;
    audio.current?.pause();release.current?.();release.current=null;
    URL.revokeObjectURL(source.current);source.current="";show("");playState(false);markStarted(false);move(0);finish(false);
    report("");
    void cachedClips(null).catch(()=>report("No se pudo borrar la copia local. Revisa el almacenamiento de Safari."));
  }
  const step=phases.filter(p=>p.at<=position).length-1;
  return <article style={{background:"#11243a",borderRadius:20,padding:18,marginBottom:16}}>
    <div style={{color:"#9beddc",fontSize:14,letterSpacing:1}}>ISABELLA C · MANOS LIBRES</div>
    {url?<><h3 style={{font:"25px Georgia,serif",margin:"14px 0"}} aria-live="polite">{ended?"Práctica terminada":(step+1)+" de 6 · "+phases[step].name}</h3>
      <p>{ended?"Cuando quieras, anota tu acción en Génesis. Esta escucha no generó registros.":guide[step]}</p>
      <audio ref={audio} src={url} preload="auto" playsInline
        onPlay={e=>{bindSession(e.currentTarget);markStarted(true);playState(true);finish(false);report("");try{navigator.mediaSession.playbackState="playing";}catch{}}}
        onPause={()=>{playState(false);try{navigator.mediaSession.playbackState="paused";}catch{}}}
        onTimeUpdate={e=>move(Math.floor(e.currentTarget.currentTime))}
        onEnded={()=>{finish(true);move(seconds);playState(false);release.current?.();release.current=null;}}
        onError={()=>report("No se pudo abrir el audio. Descarga la pista o carga la guía otra vez.")}/>
      <input type="range" aria-label="Posición de la práctica" min={0} max={seconds} value={position}
        onChange={e=>{const el=audio.current;if(el){el.currentTime=+e.target.value;move(el.currentTime);finish(false);}}}
        style={{display:"block",width:"100%",height:36,accentColor:gold}}/>
      <div style={{display:"flex",justifyContent:"space-between",fontVariantNumeric:"tabular-nums",marginBottom:14}}><span>{fmt(position)}</span><span>12:00</span></div>
      <button type="button" style={button} onClick={toggle}>{playing?"Pausar":ended?"Escuchar de nuevo":started||position?"Reanudar":"Reproducir con Isabella C"}</button>
      <p>Cuando oigas la voz, puedes bloquear la pantalla. Las seis fases avanzan solas. Responde mentalmente.</p>
      <a href={url} download="Arquitecto-Isabella-C-12min.wav" style={{color:gold}}>Descargar pista completa · WAV</a>
      <p style={{fontSize:14}}>Si Safari interrumpe el audio, abre la descarga en Archivos y pulsa reproducir.</p>
      {!playing&&<details><summary>Administrar voz</summary><button type="button" onClick={remove} style={secondary}>Quitar guía de este navegador</button></details>}
    </>:!busy&&<>
      <p>Prepara la voz una vez. Después podrás escuchar las seis fases con la pantalla bloqueada, sin responder ni tocar cada paso.</p>
      {origin?<button type="button" style={button} onClick={connect}>Preparar Isabella C en ATENEA</button>
        :<a href="#conexion-atenea" style={{color:gold}}>Conectar mi ATENEA privada</a>}
      <p style={{fontSize:14}}>Solo las frases de la guía se generan con créditos de ElevenLabs. El micrófono queda apagado.</p>
      <label><input type="checkbox" defaultChecked onChange={e=>{remember.current=e.target.checked;}}/> Conservar la voz en este navegador</label>
      <details style={{marginTop:14}}><summary>Importar guía de voz · JSON</summary>
        {origin&&<p><a href={origin+path} target="_blank" rel="noopener noreferrer" style={{color:gold}}>Descargar guía en ATENEA</a></p>}
        <label>Archivo de Isabella C<input type="file" accept=".json,application/json" style={{width:"100%",marginTop:12}} onChange={async e=>{
          const file=e.target.files?.[0];e.target.value="";if(!file)return;
          try{
            if(file.size>6000000)throw Error();
            const clips=readPack(JSON.parse(await file.text()));pending.current=null;
            await prepare(clips);
          }catch{report("Elige el JSON de Isabella C para Arquitecto.");}
        }}/></label>
      </details>
    </>}
    <div role="status" style={{color:"#b3e7df",marginTop:12}}>{message}</div>
  </article>;
}

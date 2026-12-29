"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import ContinuousGuide from "./ContinuousGuide";

const guides=[["Siente los pies. Sin forzar una emoción, ¿cómo llegas a este día?","¿Qué cualidad eliges encarnar hoy?","Imagina una escena dentro de noventa días. ¿Qué detalle te permitiría comprobar el avance?","Observa tu voz y tu postura en esa escena. ¿Qué sensación quieres traer al presente?","Recuerda un obstáculo anterior. ¿Qué señal reconocerás antes de repetirlo?","Ensaya la ruta principal y una alternativa. Si aparece la señal, ¿qué harás?","Vuelve al presente. ¿Qué acción harás hoy y qué evidencia dejará?"],["Haz una pausa. Nota tu emoción. Recuerda lo aprendido y separa los hechos de lo que imaginas. ¿Qué decides hacer ahora?"],["Afloja los hombros y siente el cuerpo. ¿Qué emoción sigue contigo?","Recuerda la escena que imaginaste al comenzar el día. ¿Qué esperabas que sucediera?","¿Qué hiciste realmente y qué resultado puedes comprobar?","¿Qué señal reconociste o pasaste por alto?","Imagina que vuelve a aparecer esa señal. ¿Qué harás de otra manera mañana?","Vuelve a tu respiración. ¿Qué puedes dejar en pausa esta noche?"],["Siente los pies, suelta la mandíbula y respira a tu ritmo. YO SOY. Observa sin corregirte. ¿Qué emoción reconoces ahora?","Abre la atención al cuerpo y los sonidos. Recuerda una situación parecida. ¿Qué señal podrías estar pasando por alto hoy?","Imagina tres futuros. Uno que deseas, otro si sigues igual y una alternativa inesperada. ¿Cómo sería cada uno?","Elige una escena y observa tu postura y tu voz. ¿Qué cualidad de esa versión de ti puedes encarnar ahora?","Recorre hacia atrás el camino desde esa escena. Identifica un obstáculo y la decisión que lo resuelve. ¿Qué paso darás hoy y cómo lo comprobarás?","Recuerda lo aprendido. Imagina que aparece la señal y ensaya tu alternativa. ¿Qué harás cuando la reconozcas?"],["Siente el apoyo de tus pies y escucha un sonido cercano. Observa un pensamiento sin seguirlo. ¿Con qué intención llegas y qué sientes en el cuerpo?","Di para ti, YO SOY. Observa una exigencia que cargas como si fuera tu identidad. Si dejas de obedecerla por un instante, ¿qué puedes elegir?","Imagina un día dentro de noventa días. Mira una escena breve, escucha una frase y siente tu postura. ¿Qué detalle observable te indicaría que avanzaste?","Desde esa escena, vuelve al momento anterior. ¿Qué decisión la hizo posible? Retrocede un paso más hasta encontrar algo que dependa de ti hoy.","Reconoce la señal que suele activar tu reacción habitual. Ensaya una respuesta diferente. ¿Qué harás hoy cuando aparezca esa señal y a qué hora lo revisarás?","Vuelve a sentir tus pies. Elige una evidencia para comprobar tu acción. ¿Qué observarás esta noche, incluso si el resultado es distinto al que deseabas?"]];
const tracks = [
  {id:"manana", label:"Mañana", time:"7 min", title:"Elige tu intención", cue:"Imagina una señal concreta de avance. ¿Qué obstáculo podrías encontrar y qué harás al reconocerlo?", color:"#f6cf8f", hz:220},
  {id:"dia", label:"Día", time:"30 s", title:"Antes de decidir", cue:"Siente los pies. ¿Qué sabes con certeza y qué impulso puedes dejar pasar antes de actuar?", color:"#91e4cd", hz:264},
  {id:"noche", label:"Noche", time:"5 min", title:"Reconoce lo aprendido", cue:"Recuerda una acción de hoy. ¿Qué ocurrió en realidad y qué quieres recordar mañana?", color:"#c8baff", hz:196},
  {id:"kushi", label:"Kushi", time:"12 min", title:"Memoria del Futuro", cue:"Seis fases de dos minutos inspiradas en Michio Kushi. Observa tu emoción, imagina tres desenlaces y ensaya una decisión concreta.", color:"#f7c2a3", hz:220},
  {id:"arquitecto", label:"Arquitecto", time:"12 min", title:"Protocolo del Arquitecto", cue:"Reconoce una reacción habitual, imagina una escena a 90 días y elige una acción que puedas comprobar hoy.", color:"#ffdb9d", hz:220},
];

const phases = [{"name":"Presencia","duration":120},{"name":"Desidentificación","duration":120},{"name":"Memoria del futuro","duration":180},{"name":"Reconstrucción inversa","duration":120},{"name":"Ruptura del automatismo","duration":120},{"name":"Registro","duration":60}];
const duration = phases.reduce((total, item) => total + item.duration, 0);
const mmss = (seconds:number) => [Math.floor(seconds/60),seconds%60].map(v=>String(v).padStart(2,"0")).join(":");

function phaseAt(seconds:number) {
  let end = 0;
  const step = phases.findIndex(item => (end += item.duration) > seconds);
  return { step, remaining: Math.max(0, end-seconds) };
}

function Architect({stop,guide}:{stop:()=>void;guide:string[]}) {
  const [elapsed,setElapsed] = useState(0);
  const [running,setRunning] = useState(false);
  const [speak,setSpeak] = useState(true);
  const [notice,setNotice] = useState("");
  const start = useRef(0);
  const saved = useRef(0);
  const ownsVoice = useRef(false);
  const {step,remaining} = phaseAt(elapsed);
  function quiet(){
    if(ownsVoice.current && "speechSynthesis" in window) window.speechSynthesis.cancel();
    ownsVoice.current=false;
  }
  const say = useCallback((i:number)=>{
    if(!speak)return;
    try{
      quiet();
      const msg=new SpeechSynthesisUtterance(i<0?"Has terminado. Conserva tu acción y revísala esta noche.":phases[i].name+". "+guide[i]);
      msg.lang="es-MX";msg.rate=.92;
      msg.onerror=e=>{if(!["canceled","interrupted"].includes(e.error))setNotice("Sigue las indicaciones en pantalla. La voz del dispositivo no está disponible.")};
      ownsVoice.current=true;
      window.speechSynthesis.speak(msg);
    }catch{setNotice("Puedes continuar leyendo las indicaciones en pantalla.")}
  },[speak,guide]);
  useEffect(()=>{
    if(!running)return;
    let last = phaseAt(Math.floor(saved.current/1000)).step;
    function tick(){
      const seconds=Math.min(duration,Math.floor((performance.now()-start.current)/1000));
      const current=phaseAt(seconds).step;
      setElapsed(seconds);
      if(current!==last){last=current;say(current)}
      if(seconds>=duration){saved.current=duration*1000;setRunning(false)}
    }
    function hidden(){
      if(document.hidden){
        saved.current=Math.min(duration*1000,performance.now()-start.current);
        setElapsed(Math.floor(saved.current/1000));
        setRunning(false);quiet();
      }
    }
    const id=window.setInterval(tick,200);
    document.addEventListener("visibilitychange",hidden);
    return ()=>{clearInterval(id);document.removeEventListener("visibilitychange",hidden)};
  },[running,say]);
  useEffect(()=>()=>quiet(),[]);
  const control={padding:14,borderRadius:14,border:"1px solid #6b7891",fontSize:16,cursor:"pointer",color:"#edf3fc",background:"#172139"};
  function toggle(){
    stop();quiet();setNotice("");
    if(running){
      saved.current=Math.min(duration*1000,performance.now()-start.current);
      setElapsed(Math.floor(saved.current/1000));setRunning(false);
    }else{
      if(step<0){saved.current=0;setElapsed(0)}
      start.current=performance.now()-saved.current;
      say(step<0?0:step);setRunning(true);
    }
  }
  return <article style={{padding:"16px",background:"#12213a",borderRadius:20,marginBottom:18}}>
    <div style={{display:"flex",gap:5}} aria-hidden="true">
      {phases.map((p,i)=><span key={p.name} style={{flex:p.duration,height:5,borderRadius:5,background:step<0||i<step?"#75d6bf":i===step?"#ffd799":"#40516c"}}/>)}
    </div>
    <div aria-live="polite">
      <h3 style={{font:"24px Georgia,serif",marginBottom:8}}>{step<0?"Práctica terminada":(step+1)+" de 6 · "+phases[step].name}</h3>
      <p>{step<0?"Esta noche revisa qué hiciste, qué ocurrió y qué sigue pendiente. Este ensayo no guardó datos.":guide[step]}</p>
    </div>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,marginBottom:16}}>
      <strong style={{font:"32px system-ui",fontVariantNumeric:"tabular-nums",color:"#ffd799"}}>{mmss(remaining)}</strong>
      <span>{mmss(duration-elapsed)} en total</span>
    </div>
    <button style={{...control,width:"100%",background:"#ffdb9d",color:"#12213a",fontWeight:700}} onClick={toggle}>
      {running?"Pausar":step<0?"Volver a empezar":elapsed?"Reanudar":"Comenzar · 12 min"}
    </button>
    <label style={{display:"block",padding:"14px 0"}}><input style={{accentColor:"#ffdb9d"}} type="checkbox" checked={speak} onChange={e=>{quiet();setSpeak(e.target.checked)}}/> Voz del dispositivo</label>
    <small>Las fases avanzan solas. Mantén la pantalla visible. Al ocultarla se pausa el reloj. Para registrar respuestas, usa Isabella C en ATENEA.</small>
    {notice&&<p role="status">{notice}</p>}
    <details style={{marginTop:14}}><summary>Ver las seis fases</summary>
      {phases.map((p,i)=><p key={p.name}>{mmss(p.duration)} · {p.name}<br/>{guide[i]}</p>)}
    </details>
  </article>;
}

function site(value:string) {
  try {
    const u=new URL(value.trim());
    if(u.protocol==="https:"&&!u.port&&!u.username&&!u.password&&/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.chatgpt\.site$/.test(u.hostname)) return u.origin;
  } catch {}
  return "";
}

function VoiceGuide({origin,index,stop}:{origin:string;index:number;stop:()=>void}){
  const [clips,save]=useState<string[]>([]);
  const [message,report]=useState("");
  const [step,move]=useState(0);
  const pending=useRef<{win:Window;nonce:string}|null>(null);
  const player=useRef<HTMLAudioElement>(null);
  const track=index+4;
  const install=useCallback((pack:unknown)=>{
    const p=pack as {schema:string;track:number;clips:unknown[]};
    if(p?.schema!=="fh.isabella.c.1"||p.track!==track||!Array.isArray(p.clips)||p.clips.length!==guides[index].length||!p.clips.every(c=>typeof c==="string"&&c.length>0&&c.length<=800000&&/^[a-zA-Z0-9+/]+=*$/.test(c)))return false;
    save(p.clips as string[]);move(0);report("Isabella C lista. Pulsa reproducir para cada paso.");return true;
  },[index,track]);
  useEffect(()=>{
    function receive(e:MessageEvent){
      const req=pending.current;
      if(!req||e.origin!==origin||req.win!==e.source||e.data?.nonce!==req.nonce)return;
      if(e.data.type==="isa-ready")req.win.postMessage({type:"isa-accept",nonce:req.nonce},origin);
      if(e.data.type==="isa-clips"&&install(e.data.pack)){
        req.win.postMessage({type:"isa-received",nonce:req.nonce},origin);
        pending.current=null;
      }
    }
    window.addEventListener("message",receive);
    return ()=>{window.removeEventListener("message",receive);pending.current=null;};
  },[origin,install]);
  const url=origin+"/?viva=1&inicio=2&isac=audio&track="+track;
  function prepare(){
    stop();
    const nonce=crypto.randomUUID(),win=window.open(url+"#isa-link="+nonce,"_blank");
    if(win)pending.current={win,nonce};
    report("Autoriza las preguntas fijas en ATENEA. Si Safari separa las pestañas, descarga y carga la guía.");
  }
  const guide=guides[index];
  const control={padding:11,background:"#142238",color:"#e8f4ff",borderRadius:12,border:"1px solid #637493",fontSize:16};
  return <details style={{marginTop:16}}><summary style={{cursor:"pointer"}}>Escuchar aquí · Guía sin registro</summary>
    <p>Para guardar tus respuestas usa «Abrir con Isabella C». El ensayo aquí reproduce solo las preguntas y no escribe en Génesis.</p>
    {!clips.length&&<><button type="button" style={control} onClick={prepare}>Preparar voz en ATENEA</button>
    <p><a href={url} target="_blank" rel="noopener noreferrer" style={{color:"#d6e8fc"}}>Descargar guía de voz en ATENEA</a></p>
    <label>Cargar guía de esta franja<input type="file" accept=".json" style={{width:"100%"}} onChange={async e=>{
      const file=e.target.files?.[0];if(!file)return;
      try{if(file.size>6000000||!install(JSON.parse(await file.text())))throw Error();}catch{report("Elige el archivo de esta práctica y franja.");}
    }}/></label></>}
    <p role="status">{message}</p>
    <p>{step+1} / {guide.length} · {guide[step]}</p>
    {clips.length>0&&<audio ref={player} onPlay={stop} controls style={{width:"100%"}} src={"data:audio/mpeg;base64,"+clips[step]}/>}
    <div style={{display:"flex",justifyContent:"space-between",gap:8}}>
      <button style={control} disabled={!step} onClick={()=>move(step-1)}>Anterior</button>
      <button style={control} disabled={step===guide.length-1} onClick={()=>move(step+1)}>Siguiente</button>
    </div>
  </details>;
}

const suggestions = [
  {key:"inicio",id:"manana",title:"Define una señal de avance",cue:"Elige una intención, nombra la emoción que la acompaña y decide qué podrás comprobar hoy."},
  {key:"pausa",id:"dia",title:"Haz una pausa antes de decidir",cue:"Siente los pies. Nombra la emoción presente. Elige una acción pequeña que dependa de ti."},
  {key:"ensayo",id:"arquitecto",title:"Ensaya una alternativa",cue:"Imagina el obstáculo, cambia un solo paso y define qué dato te hará reconsiderar el plan."},
  {key:"repetir",id:"kushi",title:"Pon a prueba lo que aprendiste",cue:"Recupera una acción que acompañó un avance. Repítela a pequeña escala y compara el resultado."},
  {key:"cierre",id:"noche",title:"Contrasta intención y resultado",cue:"Separa lo que planeaste, lo que hiciste y lo que ocurrió. Incluye lo que sigue pendiente."},
  {key:"paso",id:"manana",title:"Del recuerdo al primer paso",cue:"Elige una interpretación provisional. Define una acción, una hora y la evidencia que buscarás."},
  {key:"explorar",id:"kushi",title:"Explora tres opciones",cue:"Imagina tres formas de avanzar. Elige la más fácil de comprobar hoy."}
];
export default function Emocion() {
  const initialFragment=useRef<string|null>(null);
  const [focus,setFocus]=useState("");
  const suggestion=suggestions.find(item=>item.key===focus);
  const [index,choose]=useState(0);
  const [manual,manualMode]=useState(false);
  const [address,setAddress]=useState("");
  const [playing,setPlaying]=useState(false);
  const [error,setError]=useState("");
  const ctx=useRef<AudioContext|null>(null);
  const track=tracks[index], origin=site(address);
  useEffect(()=>{
    initialFragment.current??=location.hash.slice(1);
    const params=new URLSearchParams(initialFragment.current);
    const plan=suggestions.find(item=>item.key===params.get("enfoque"));
    let home=site(params.get("atenea")||"");
    if(!home)try{home=site((sessionStorage.getItem("fh.genesis.v1")||"").split("|")[0]);}catch{}
    if(params.has("atenea")||params.has("enfoque"))history.replaceState(history.state,"",location.pathname+location.search);
    const frame=requestAnimationFrame(()=>{setAddress(home);if(plan&&home){setFocus(plan.key);choose(tracks.findIndex(t=>t.id===plan.id));return;}const h=new Date().getHours();const rhythm=params.get("ritmo")||new URLSearchParams(location.search).get("ritmo");choose(rhythm==="arquitecto"?4:rhythm==="kushi"?3:rhythm==="noche"?2:rhythm==="manana"||rhythm==="despertar"?0:rhythm==="dia"?1:h<5||h>=19?2:h<12?0:1);});
    const stop=()=>{if(document.hidden){void ctx.current?.close();ctx.current=null;setPlaying(false);}};
    document.addEventListener("visibilitychange",stop);
    return ()=>{cancelAnimationFrame(frame);document.removeEventListener("visibilitychange",stop);void ctx.current?.close();ctx.current=null;};
  },[]);
  function silence(){void ctx.current?.close();ctx.current=null;setPlaying(false);}
  async function listen(){
    setError("");
    if(ctx.current){silence();return;}
    try{
      const audio=new AudioContext();ctx.current=audio;
      await audio.resume();if(ctx.current!==audio)return;
      const t=audio.currentTime, osc=audio.createOscillator(),gain=audio.createGain();
      osc.frequency.value=track.hz;
      gain.gain.setValueAtTime(0,t);
      for(let n=0;n<3;n++){gain.gain.linearRampToValueAtTime(.028,t+10*n+4);gain.gain.linearRampToValueAtTime(0,t+10*n+10);}
      osc.connect(gain).connect(audio.destination);
      osc.onended=()=>{if(ctx.current===audio)silence();};
      osc.start();osc.stop(t+30);setPlaying(true);
    }catch{silence();setError("El tono no está disponible. Puedes continuar en silencio.");}
  }
  const button={padding:"13px 10px",borderRadius:16,border:"1px solid #45516c",fontSize:16,cursor:"pointer",color:"#edf3fc",background:"#172139"};
  return <section style={{maxWidth:580,margin:"20px auto",padding:"22px 16px",borderRadius:26,background:"#0c1426",color:"#e5eefc",lineHeight:1.5}}>
    <small style={{color:track.color,letterSpacing:2}}>FREQUENCY HEALER · ISABELLA C</small>
    <h1 style={{font:"32px Georgia,serif",margin:"14px 0 20px"}}>Emoción y visualización</h1>
    <aside aria-label="Sugerencia de Isabella" style={{padding:"14px 16px",borderRadius:16,marginBottom:16,background:"#11293a",border:"1px solid #305465"}}>
      {suggestion&&track.id===suggestion.id&&<>
        <small style={{color:"#abe6d9"}}>TU SIGUIENTE PRÁCTICA · {track.label}</small>
        <h2 style={{font:"23px Georgia,serif",margin:"6px 0"}}>{suggestion.title}</h2>
        <p>{suggestion.cue}</p>
        <p style={{fontSize:14}}>Puedes ensayar aquí. Para completar tu registro, vuelve a la misma ficha en ATENEA.</p>
        {origin&&<a href={origin+"/?viva=1&inicio=2&incubar="+(suggestion.key==="inicio"?"noche":"despertar")} onClick={silence} referrerPolicy="no-referrer" style={{display:"block",marginBottom:12,color:"#f5d8a7"}}>Retomar mi ficha de Umbral</a>}
      </>}
      <a style={{color:"#abe6d9",fontWeight:600}} referrerPolicy="no-referrer" onClick={silence}
        href={origin?origin+"/?viva=1&inicio=2&incubar=practica":"#conexion-atenea"}>
        {origin?suggestion?"Revisar sugerencia con Isabella":"Elegir mi práctica con Isabella":"Conectar ATENEA para personalizar"}
      </a>
      {!suggestion&&<small style={{display:"block",marginTop:5}}>Tu historial se revisa en privado. Aquí solo se recibe el enfoque elegido.</small>}
    </aside>
    <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>{tracks.map((p,i)=><button type="button" key={p.id} aria-pressed={index===i} style={{...button,gridColumn:p.id==="arquitecto"?"1/-1":"auto",flex:1,padding:"11px 3px",...(index===i?{color:"#142035",background:p.color}:{})}} onClick={()=>{silence();manualMode(false);choose(i);}}>{p.label}<br/><small>{p.time}</small></button>)}</div>
    <div aria-live="polite" style={{padding:"15px 0"}}>
      <h2 style={{color:track.color,font:"25px Georgia,serif"}}>{track.title}</h2>
      <p>{track.cue}</p>
    </div>
    {(track.id==="noche"||track.id==="manana")&&<section aria-label="Creación consciente" style={{border:"1px solid #395064",borderRadius:18,padding:16,marginBottom:20}}>
      <h2 style={{font:"24px Georgia,serif",margin:0,color:"#f5d8a7"}}>Creación consciente</h2>
      <p style={{fontSize:15}}>{track.id==="noche"
        ?"Guarda tu intención, la escena y la emoción en Umbral. Al despertar volverás a la misma ficha de Génesis."
        :"Anota lo que recuerdas antes de releer tu intención. Después elige una acción y vuelve para registrar el resultado."}</p>
      {origin?<a style={{...button,display:"block",textAlign:"center",background:"#abe6d9",color:"#102239",fontWeight:600}}
        referrerPolicy="no-referrer" onClick={silence}
        href={origin+"/?viva=1&inicio=2&incubar="+(track.id==="noche"?"noche":"despertar")}>
        {track.id==="noche"?"Preparar mi noche":"Retomar al despertar"}
      </a>:<a href="#conexion-atenea" style={{color:"#abe6d9"}}>Conecta tu ATENEA privada para continuar</a>}
      <button type="button" onClick={()=>{silence();choose(track.id==="noche"?0:2)}} style={{...button,width:"100%",marginTop:10}}>
        {track.id==="noche"?"Ya desperté":"Ir a la noche"}
      </button>
      <small style={{display:"block",marginTop:10}}>Isabella C · Tus respuestas se confirman solo en ATENEA. La práctica diaria de abajo es independiente.</small>
    </section>}
    {track.id==="arquitecto"?<>
      {manual?<Architect guide={guides[index]} stop={silence}/>:<ContinuousGuide origin={origin} guide={guides[index]}/>}
      <button type="button" style={{...button,width:"100%"}} onClick={()=>manualMode(!manual)}>
        {manual?"Volver a Isabella C · Manos libres":"Cambiar a lectura con pantalla encendida"}
      </button>
    </>:<><button type="button" style={{...button,width:"100%"}} onClick={listen}>{playing?"Detener tono":"Preparación sonora · 30 s · "+track.hz+" Hz"}</button>
    <p role="status" style={{fontSize:14,margin:"8px 0 20px"}}>{error||"Tono opcional a volumen bajo. Termina al abrir la guía privada."}</p></>}
    <h2 style={{fontSize:19}}>{track.id==="arquitecto"?"Práctica privada con registro":"Memoria del Futuro"}</h2>
    <p style={{fontSize:15}}>Isabella te guía por voz en ATENEA. Las prácticas del día se guardan en una única ficha diaria de Génesis al confirmar tus respuestas.</p>
    <details id="conexion-atenea" open={!origin}><summary style={{cursor:"pointer",overflowWrap:"anywhere"}}>{origin||"Conecta tu ATENEA privada"}</summary>
      <label>Dirección de tu sitio de ATENEA<input type="url" autoComplete="off" placeholder="https://…chatgpt.site" value={address} onChange={e=>{setFocus("");setAddress(e.target.value);}} style={{...button,width:"100%",boxSizing:"border-box",margin:"10px 0"}}/></label>
    </details>
    {origin?<a href={origin+"/?viva=1&inicio=2&tres=1&ritmo="+track.id} referrerPolicy="no-referrer" onClick={silence} style={{...button,display:"block",textAlign:"center",background:track.color,color:"#10192c",fontWeight:700,marginTop:14}}>{track.id==="arquitecto"?"Abrir con respuestas paso a paso":"Abrir con Isabella C · "+track.label}</a>:<small>Introduce tu dirección para conectar con ATENEA. Aquí no se guardan respuestas.</small>}
    {origin&&track.id!=="arquitecto"&&<VoiceGuide key={origin+index} origin={origin} index={index} stop={silence}/>}
    <a href={origin?"/ondas.html#site="+encodeURIComponent(origin):"/ondas.html"} onClick={silence} style={{display:"block",marginTop:20,color:"#96f4de"}}>Laboratorio de ondas · Resonancia y diseño inverso</a>
    <a href="/plasma.html" onClick={silence} style={{display:"block",marginTop:20,color:"#d6e8fc"}}>Plasma y fotones oscuros · Laboratorio</a>
    <Link href="/yo-soy" style={{display:"block",marginTop:20,color:"#d6e8fc"}}>Volver a YO SOY</Link>
  </section>;
}

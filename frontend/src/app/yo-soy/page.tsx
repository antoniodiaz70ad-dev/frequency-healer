'use client';
import {useState,useRef,useEffect,useCallback} from 'react';
import Link from 'next/link';
import {getAudioEngine} from '@/lib/audioEngine';
import {acquirePlaybackSession} from '@/lib/marina/backgroundPlayback';
import {createCcsPlayback} from '@/lib/ccs/backgroundAudio';
import styles from '../pulso-de-luz/pulse.module.css';
import visualStyles from './ccs-visual.module.css';

const banks=[[333,666,999],[432,648,864],[528,660,792]];
const bankAt=(seconds:number)=>seconds<540?0:seconds<1080?1:2;
function CreatorVisual({stage,mode,motion,running}:{stage:number;mode:string;motion:boolean;running:boolean}){
 const m=stage+2,n=stage+4;
 const nodes=Array.from({length:41*41},(_,i)=>({x:i%41,y:Math.floor(i/41)})).filter(({x,y})=>Math.abs(Math.cos(m*Math.PI*x/40)*Math.cos(n*Math.PI*y/40)-Math.cos(n*Math.PI*x/40)*Math.cos(m*Math.PI*y/40))<.08);
 const label=stage===3?'Silencio':mode==='cymatic'?'Simulación de líneas nodales':stage===0?'Círculos concéntricos':stage===1?'Flor de la Vida':'Proyección toroidal';
 return <figure className={visualStyles.figure}><svg viewBox="0 0 320 320" role="img" aria-label={label} className={stage===3?visualStyles.quiet:visualStyles.art}><g fill="none" stroke="currentColor" strokeWidth="1" className={motion&&running&&stage!==3?visualStyles.rotate:undefined}>
 {stage===3?null:mode==='cymatic'?nodes.map(({x,y})=><circle key={x+','+y} cx={20+x*7} cy={20+y*7} r="1.2" fill="currentColor" stroke="none"/>):stage===0?[25,50,75,100,130].map(rad=><circle key={rad} cx="160" cy="160" r={rad}/>):stage===1?Array.from({length:25},(_,i)=>[Math.floor(i/5)-2,i%5-2]).filter(([q,r])=>Math.abs(q+r)<=2).map(([q,r])=><circle key={q+','+r} cx={160+43*(q+r/2)} cy={160+43*Math.sqrt(3)/2*r} r="43"/>):Array.from({length:12},(_,i)=><ellipse key={i} cx="160" cy="160" rx="125" ry="42" transform={'rotate('+i*15+' 160 160)'}/>)}
 </g>{stage!==3&&<circle cx="160" cy="160" r="5" fill="#fff4ca"/>}</svg><figcaption>{label}{mode==='cymatic'&&stage!==3?' · Modos '+m+' y '+n+' ilustrativos; no corresponden a Hz medidos.':''}</figcaption></figure>
}
const practices=[
 {name:'Punto Cero',minutes:12,tones:[432],steps:['Reconoce tu cuerpo y tu entorno. Respira naturalmente.','Observa tus pensamientos sin juzgarlos.','Identifica qué depende de ti.','Define tu intención y elige una acción.']},
 {name:'Creador Consciente',minutes:27,tones:[432,540,648],steps:['Reconoce tus valores.','Observa las condiciones presentes.','Define una intención concreta.','Imagina tres alternativas.','Reconoce tus emociones.','Elige una dirección.','Identifica recursos y restricciones.','Define tu siguiente acción.','Establece cómo verificar el resultado.']},
 {name:'Soberanía Onírica',minutes:15,tones:[432],steps:['Relaja el cuerpo.','Reconoce tu libertad sin necesidad de permanecer alerta.','Formula una intención sencilla.','Abandona el esfuerzo mental.','Permite el silencio y el descanso natural.']},
 {name:'Creador 33 · YO SOY',minutes:33,tones:[333,666,999],steps:['Presencia: reconoce tu cuerpo y tu entorno.','Identidad: recuerda tus valores.','Punto Cero: observa sin urgencia.','Conciencia: reconoce las condiciones presentes.','Imaginación: concibe tres posibilidades.','Intención: define una dirección.','Integración emocional: reconoce lo que sientes.','Voluntad: elige una trayectoria.','Creación: define una acción concreta.','Responsabilidad: considera las consecuencias y cómo verificar el resultado.','Silencio: integra la experiencia y descansa.']}
];
// A one-session return trip. Fragments stay out of HTTP requests. Never
// include notes, voice, scores, credentials or account identifiers.
const pairingKey='fh.genesis.v1';
const ticketPattern=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
function destination(value:string){
 try{
  const url=new URL(value.trim());
  if(url.protocol==='https:'&&!url.port&&!url.username&&!url.password&&/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.chatgpt\.site$/.test(url.hostname))return url.origin;
 }catch{}
 return '';
}
function readPair(raw:string){
 const [origin,ticket,extra]=raw.split('|');
 if(extra!==undefined||!origin||destination(origin)!==origin||!ticketPattern.test(ticket))return null;
 return {origin,ticket};
}
function useGenesis(){
 const [pair,setPair]=useState<ReturnType<typeof readPair>>(null);
 const [message,setMessage]=useState('');
 const sent=useRef(false);
 useEffect(()=>{
  if(location.origin!=='https://frequency-healer.vercel.app')return;
  let active=true;
  queueMicrotask(()=>{
   if(!active)return;
   try{
   if(location.hash.startsWith('#genesis=')){
    const raw=decodeURIComponent(location.hash.slice(9));
    history.replaceState(history.state,'',location.pathname+location.search);
    sessionStorage.removeItem(pairingKey);
    if(!readPair(raw))throw Error();
    sessionStorage.setItem(pairingKey+'.start',String(Date.now()));
    sessionStorage.setItem(pairingKey,raw);
   }
   const raw=sessionStorage.getItem(pairingKey)||'';
   if(raw){
    const created=Number(sessionStorage.getItem(pairingKey+'.start'));
    if(!created||Date.now()-created>12*3600000){sessionStorage.removeItem(pairingKey);throw Error();}
    setPair(readPair(raw));
   }
  }catch{setMessage('No se pudo conectar. Vuelve a abrir la práctica desde ATENEA.');}
  });
  return ()=>{active=false;};
 },[]);
 const disconnect=useCallback(()=>{
  try{sessionStorage.removeItem(pairingKey);}catch{}
  setPair(null);setMessage('Desconectado. Esta sesión no se enviará a Génesis.');
 },[]);
 const complete=useCallback((index:number)=>{
  if(!pair||sent.current)return;
  try{
   if(sessionStorage.getItem(pairingKey)!==pair.origin+'|'+pair.ticket)throw Error();
   const url=new URL('/?viva=1&view=journal',pair.origin);
   url.hash='fh-done='+pair.ticket+'.'+index+'.'+Date.now();
   sent.current=true;
   sessionStorage.removeItem(pairingKey);
   setPair(null);
   location.replace(url.href);
  }catch{setMessage('No se pudo volver a ATENEA. Comprueba la conexión y el registro antes de repetir.');}
 },[pair]);
 return {pair,complete,disconnect,message};
}
function ConnectGenesis({locked}:{locked:boolean}){
 const [address,setAddress]=useState('');
 const origin=destination(address);
 return <details><summary>Isabella C y Génesis · Conexión privada opcional</summary>
 <p>Antes de empezar, abre tu ATENEA privada y pulsa «Conectar y abrir Frequency Healer». Cuando vuelvas, elige la práctica y abre «Isabella C · Expresiva» antes de iniciar el reloj. Solo se devuelve el número de práctica y la hora de cierre con un código de un uso.</p>
 <label>Dirección de tu ATENEA <input value={address} type="url" autoComplete="off" placeholder="https://…chatgpt.site" onChange={e=>setAddress(e.target.value)}/></label>
 {locked?<p>Conecta antes de iniciar la siguiente sesión.</p>:origin?<a referrerPolicy="no-referrer" href={origin+'/?viva=1&view=viva&fh=1'}>Abrir {origin} para conectar</a>:address?<p>Usa la dirección HTTPS de tu sitio de ATENEA en ChatGPT Sites.</p>:null}
 </details>;
}
// A voice pack contains only pre-defined practice cues. Never request a microphone,
// a provider key, a transcript or a journal entry in this public player.
type CuePack={schema:'fh.isabella.c.1';track:number;clips:string[]};
function cuePack(data:unknown,track:number):CuePack|null{
 if(!data||typeof data!=='object')return null;
 const p=data as Partial<CuePack>;
 if(p.schema!=='fh.isabella.c.1'||p.track!==track||!Array.isArray(p.clips)||p.clips.length!==[4,9,4,10][track])return null;
 if(!p.clips.every(s=>typeof s==='string'&&s.length>3&&s.length<=800000&&s.length%4===0&&/^[A-Za-z0-9+/]+={0,2}$/.test(s)&&/^(?:SUQz|\/\/[A-Za-z0-9])/.test(s)))return null;
 return {schema:p.schema,track,clips:p.clips};
}
function useIsabella(origin:string,track:number,running:boolean,phase:number){
 const [pack,setPack]=useState<CuePack|null>(null);
 const [enabled,enable]=useState(false);
 const [note,report]=useState('');
 const [testing,setTesting]=useState(false);
 const pending=useRef<{win:Window;nonce:string;track:number}|null>(null);
 const ctx=useRef<AudioContext|null>(null),source=useRef<AudioBufferSourceNode|null>(null),serial=useRef(0);
 const ready=pack?.track===track;
 const voiceLease=useRef<null|(()=>void)>(null);
 const resumed=useRef<Promise<void>|null>(null);
 const stop=useCallback(()=>{serial.current++;const node=source.current;source.current=null;if(node){try{node.stop();}catch{}node.disconnect();}voiceLease.current?.();voiceLease.current=null;},[]);
 const clear=useCallback(()=>{
  pending.current=null;stop();setTesting(false);enable(false);setPack(null);report('');
  void ctx.current?.close().catch(()=>{});ctx.current=null;resumed.current=null;
 },[stop]);
 useEffect(()=>{
  if(!origin)return;
  function receive(e:MessageEvent){
   const req=pending.current;
   if(!req||running||e.origin!==origin||e.source!==req.win||e.data?.nonce!==req.nonce||req.track!==track)return;
   if(e.data.type==='isa-ready'){req.win.postMessage({type:'isa-accept',nonce:req.nonce},origin);return;}
   if(e.data.type!=='isa-clips')return;
   const clips=cuePack(e.data.pack,track);
   if(!clips){report('La guía recibida no es compatible con esta práctica. Descárgala en ATENEA y vuelve a cargarla.');return;}
   req.win.postMessage({type:'isa-received',nonce:req.nonce},origin);
   pending.current=null;setPack(clips);enable(true);report('Isabella C lista. Pulsa Comenzar práctica.');
  }
  window.addEventListener('message',receive);
  return ()=>window.removeEventListener('message',receive);
 },[origin,track,running]);
 useEffect(()=>()=>{stop();void ctx.current?.close().catch(()=>{});ctx.current=null;},[stop]);
 function prepare(){
  if(!origin||running)return;
  const nonce=crypto.randomUUID();
  const url=new URL('/?viva=1&inicio=2&isac=audio&track='+track,origin);
  url.hash='isa-link='+nonce;
  const win=window.open(url.href,'_blank');
  pending.current=win?{win,track,nonce}:null;
  report(win?'Autoriza las indicaciones en ATENEA. Si las pestañas están aisladas, carga el archivo de voz aquí.':'Permite la ventana de ATENEA o usa el enlace de descarga.');
 }
 async function load(file?:File){
  if(!file||running)return;
  try{
   if(file.size>8100000)throw Error();
   const clips=cuePack(JSON.parse(await file.text()),track);
   if(!clips)throw Error();
   pending.current=null;setPack(clips);enable(true);report('Guía local preparada. Pulsa Comenzar práctica.');
  }catch{report('Selecciona la guía de Isabella C que corresponde a esta práctica.');}
 }
 function unlock(){
  pending.current=null;
  if(!ready||!enabled){report('Voz no preparada o desactivada: solo sonarán las frecuencias.');return;}
  try{
   const scope=globalThis as typeof globalThis&{webkitAudioContext?:typeof AudioContext};
   const Constructor=scope.AudioContext??scope.webkitAudioContext;
   if(!Constructor)throw Error();
   voiceLease.current??=acquirePlaybackSession();
   const audio=ctx.current??=new Constructor();
   resumed.current=audio.resume();
   void resumed.current.catch(()=>report('Audio bloqueado. Pausa y toca Continuar para reintentar.'));
  }catch{report('Este navegador no pudo activar la voz. Sigue la guía en pantalla.');}
 }
 async function testVoice(){
  if(!ready||!pack||running||testing)return;
  stop();setTesting(true);
  const token=++serial.current;
  try{
   const scope=globalThis as typeof globalThis&{webkitAudioContext?:typeof AudioContext};
   const Constructor=scope.AudioContext??scope.webkitAudioContext;
   if(!Constructor)throw Error();
   voiceLease.current??=acquirePlaybackSession();
   const audio=ctx.current??=new Constructor();
   await audio.resume();
   const buffer=await audio.decodeAudioData(Uint8Array.from(atob(pack.clips[0]),c=>c.charCodeAt(0)).buffer);
   if(token!==serial.current)return;
   if(audio.state!=='running'||buffer.duration>45)throw Error();
   const node=audio.createBufferSource();node.buffer=buffer;node.connect(audio.destination);source.current=node;
   node.onended=()=>{if(token===serial.current){stop();setTesting(false);report('Prueba terminada. Si la escuchaste, inicia la práctica.');}};
   node.start();report('Reproduciendo prueba de Isabella C…');
  }catch{if(token===serial.current){stop();setTesting(false);report('No se pudo reproducir la prueba. Comprueba el volumen y vuelve a preparar la guía.');}}
 }
 useEffect(()=>{
  const clip=ready&&enabled&&running?pack?.clips[phase]:null;
  const audio=ctx.current;
  if(!clip||!audio)return;
  const token=++serial.current;
  voiceLease.current??=acquirePlaybackSession();
  const bytes=Uint8Array.from(atob(clip),c=>c.charCodeAt(0));
  void (resumed.current??Promise.resolve()).then(()=>audio.decodeAudioData(bytes.buffer)).then(buffer=>{
   if(serial.current!==token)return;
   if(audio.state!=='running'||buffer.duration>45)throw Error();
   const node=audio.createBufferSource();node.buffer=buffer;
   node.connect(audio.destination);source.current=node;node.start();report('Isabella C · reproduciendo indicación.');
  }).catch(()=>{if(serial.current===token)report('No se pudo leer esta indicación. Sigue el texto de la práctica.');});
  return stop;
 },[phase,running,enabled,ready,pack,stop]);
 const controls=<details open={ready||!origin}>
  <summary>Isabella C · Expresiva</summary>
  <p>Prepara las indicaciones de {practices[track].name} en tu ATENEA privada. Solo se reciben frases de la guía. El audio vive en esta pestaña. Tu diario y tus claves se quedan en ATENEA.</p>
 {!ready&&<p role="status">Voz no preparada. Las frecuencias no incluyen narración.</p>}
 {!origin&&!ready&&<p>Conecta ATENEA arriba o carga una guía de voz descargada previamente desde tu sitio privado.</p>}
  {ready?<><label><input type="checkbox" checked={enabled} onChange={e=>enable(e.target.checked)}/> Escuchar a Isabella al empezar cada etapa</label>{!running&&<button type="button" disabled={testing} onClick={()=>void testVoice()} className="fh-action fh-action--secondary">{testing?'Probando voz…':'Probar voz de Isabella C'}</button>}</>:!running&&<>
  {origin&&<button type="button" className="fh-action fh-action--secondary" onClick={prepare}>Preparar Isabella C en ATENEA</button>}
  <details><summary>Si Safari separa las pestañas</summary>
  {origin&&<p><a href={origin+'/?viva=1&inicio=2&isac=audio&track='+track} rel="noopener noreferrer" target="_blank">Preparar y descargar la guía en privado</a></p>}
  <label>Cargar solo la guía de voz de esta práctica <input type="file" accept=".json,application/json" onChange={e=>{void load(e.target.files?.[0]);e.target.value='';}}/></label></details></>}
  <small role="status">{note}</small>
 </details>;
 const cancel=useCallback(()=>{stop();setTesting(false);},[stop]);
 return {controls,stop:cancel,unlock,clear,testing};
}

export default function YoSoy(){
 const {pair,complete,disconnect,message}=useGenesis();
 const localId=useRef('');
 const [choice,setChoice]=useState(0),[elapsed,setElapsed]=useState(0),[running,setRunning]=useState(false),[audio,setAudio]=useState(false),[binaural,setBinaural]=useState(false),[visual,setVisual]=useState(true),[motion,setMotion]=useState(false),[visualMode,setVisualMode]=useState('geometry'),[volume,setVolume]=useState(.035),[notice,setNotice]=useState(''),[before,setBefore]=useState(5),[after,setAfter]=useState(5),[notes,setNotes]=useState('');
 const p=practices[choice],total=p.minutes*60;
 const phase=Math.min(p.steps.length-1,Math.floor(elapsed/180));
 const {controls,stop,unlock,clear,testing}=useIsabella(pair?.origin||'',choice,running,phase);
 const deadline=useRef(0),release=useRef<null|(()=>void)>(null),generation=useRef(0),playback=useRef<ReturnType<typeof createCcsPlayback>|null>(null),volumeRef=useRef(.035);
 const silence=useCallback(()=>{generation.current++; playback.current?.stop();playback.current=null;if(release.current){release.current();release.current=null;}},[]);
 const pause=useCallback(()=>{stop();silence();setRunning(false);},[silence,stop]);
 useEffect(()=>{window.addEventListener('pagehide',pause);return()=>{window.removeEventListener('pagehide',pause);silence();};},[pause,silence]);
 useEffect(()=>{if(!running)return;const tick=()=>{const remaining=Math.max(0,Math.ceil((deadline.current-Date.now())/1000));setElapsed(total-remaining);if(!remaining){pause();setNotice('Práctica completada.');complete(choice);}else if((choice===2||choice===3)&&remaining<=180&&release.current)silence();};const timer=window.setInterval(tick,250);document.addEventListener('visibilitychange',tick);return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick);};},[running,total,choice,pause,silence,complete]);
 async function start(){
  if(running){pause();return;}
  if(testing)return;
  unlock();if(elapsed>=total)localId.current='';
  const offset=elapsed>=total?0:elapsed;setElapsed(offset);deadline.current=Date.now()+(total-offset)*1000;setRunning(true);setNotice('');
  if(!audio||((choice===2||choice===3)&&offset>=total-180))return;
  const token=++generation.current;release.current=acquirePlaybackSession();
  try{
   getAudioEngine().stop();
   const segments=choice===3?[{from:0,to:540,tones:banks[0]},{from:540,to:1080,tones:banks[1]},{from:1080,to:1800,tones:banks[2]}]:[{from:0,to:choice===2?total-180:total,tones:p.tones,beat:binaural&&(choice===0||choice===2)?6:0}];
   playback.current=createCcsPlayback(segments,offset,volumeRef.current);await playback.current.ready;
   if(token!==generation.current)return;
  }catch{if(token===generation.current){silence();setNotice('No se pudo activar el audio. Puedes continuar en silencio o pausar y reintentar.');}}
 }
 function reset(){localId.current='';pause();setElapsed(0);setNotice('');}
 function save(){try{const key='fh.ccs.records.v1';const records=JSON.parse(localStorage.getItem(key)??'[]');if(!Array.isArray(records))throw Error();const id=localId.current||crypto.randomUUID();localId.current=id;localStorage.setItem(key,JSON.stringify([...records.filter(r=>r?.id!==id),{id,date:new Date().toISOString(),practice:p.name,elapsed,before,after,notes}].slice(-200)));setNotice('Registro guardado en este navegador.');}catch{setNotice('No se pudo guardar. Conserva tus notas por separado.');}}
 const remaining=total-elapsed;
 return <section className={styles.practice}><header><h1>YO SOY · CCS</h1><p>Creación Consciente Soberana. Elige una práctica, observa y registra tu experiencia.</p></header>
 {!running&&<Link href={pair?'/emocion#atenea='+encodeURIComponent(pair.origin):'/emocion'} style={{display:'block',padding:'12px 16px',border:'1px solid #887754',borderRadius:18,color:'#f6cf8f'}}>Emoción y visualización · Mañana, día y noche</Link>}
 <div className={styles.instrument}><div className={styles.controls}>
 {pair?<aside><strong>Génesis · Conexión para una práctica</strong><p>Al terminar el reloj volverás a {pair.origin} para guardar la sesión. Añade tus observaciones allí. Una pausa no cierra el registro.</p><button type="button" className="fh-action fh-action--secondary" onClick={()=>{clear();disconnect();}}>Desconectar</button></aside>:<ConnectGenesis locked={running||elapsed>0}/>}
 {message&&<p role="status">{message}</p>}
 <label>Práctica <select disabled={running} value={choice} onChange={e=>{reset();clear();setChoice(Number(e.target.value));setBinaural(false);}}>{practices.map((item,i)=><option key={item.name} value={i}>{item.name} · {item.minutes} min</option>)}</select></label>
 <p>{choice===3&&elapsed>=1800?'Silencio e integración':(choice===3?banks[bankAt(elapsed)]:p.tones).join(' · ')+' Hz'} {binaural&&(choice===0||choice===2)?' · binaural 6 Hz':''}</p>{choice===3&&<p>Identidad 0–9 min · Expansión 9–18 min · Creación 18–30 min · Silencio 30–33 min. Tres acordes sucesivos, nunca nueve tonos juntos.</p>}
 {controls}
 <label><input type="checkbox" disabled={running} checked={audio} onChange={e=>setAudio(e.target.checked)}/> Sonido opcional</label>
 {(choice===0||choice===2)&&<label><input type="checkbox" disabled={running} checked={binaural} onChange={e=>setBinaural(e.target.checked)}/> Binaural 6 Hz (auriculares estéreo)</label>}
 <label>Volumen <input type="range" min="0" max=".08" step=".005" value={volume} onChange={e=>{const v=Number(e.target.value);setVolume(v);volumeRef.current=v;playback.current?.setVolume(v);}}/></label>
 <label><input type="checkbox" checked={visual} onChange={e=>setVisual(e.target.checked)}/> Geometría contemplativa</label>
 {visual&&choice===3&&<><label>Visualización <select value={visualMode} onChange={e=>setVisualMode(e.target.value)}><option value="geometry">Geometría viva</option><option value="cymatic">Cimática simulada</option></select></label><label><input type="checkbox" checked={motion} onChange={e=>setMotion(e.target.checked)}/> Movimiento suave opcional</label><CreatorVisual stage={elapsed>=1800?3:bankAt(elapsed)} mode={visualMode} motion={motion} running={running}/></>}
 {visual&&choice!==3&&<svg viewBox="0 0 320 320" role="img" aria-label={choice===0?'Círculos concéntricos':'Flor de la Vida'} style={{width:'100%',maxHeight:300,opacity:choice===2&&elapsed>=720?.3:1}}><g fill="none" stroke="#d4af37" strokeWidth="1">{choice===0?[25,50,75,100,130].map(r=><circle key={r} cx="160" cy="160" r={r}/>):Array.from({length:25},(_,i)=>[Math.floor(i/5)-2,i%5-2]).filter(([q,r])=>Math.abs(q+r)<=2).map(([q,r])=><circle key={q+','+r} cx={160+43*(q+r/2)} cy={160+43*Math.sqrt(3)/2*r} r="43"/>)}</g><circle cx="160" cy="160" r="5" fill="#fff4ca"/></svg>}
 <h2>{Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')}</h2><p aria-live="polite">{elapsed===total?'Integra tu experiencia.':p.steps[phase]}</p>
 <button type="button" className="fh-action fh-action--primary" disabled={testing} onClick={()=>void start()}>{running?'Pausar':elapsed>0&&elapsed<total?'Continuar':'Comenzar práctica'}</button>
 <button type="button" className="fh-action fh-action--secondary" onClick={reset}>Detener y reiniciar</button>
 <p>Audio voluntario a volumen cómodo. Puedes bloquear la pantalla; la continuidad depende del navegador y del sistema operativo. Las frecuencias y figuras son acompañamientos contemplativos, no protección energética ni tratamiento.</p>
 {!pair&&<><h2>Registro personal</h2><label>Claridad antes: {before}/10 <input type="range" min="0" max="10" value={before} onChange={e=>setBefore(Number(e.target.value))}/></label><label>Claridad después: {after}/10 <input type="range" min="0" max="10" value={after} onChange={e=>setAfter(Number(e.target.value))}/></label><label>Observaciones <textarea value={notes} onChange={e=>setNotes(e.target.value)} rows={3}/></label><button className="fh-action fh-action--secondary" onClick={save}>Guardar registro local</button></>}<p role="status">{notice}</p>
 <Link href="/laboratorio-cimatico">Abrir laboratorio de cimática</Link><Link href="/marina-punto-cero/compositor">Abrir compositor de sonido</Link></div></div></section>
}

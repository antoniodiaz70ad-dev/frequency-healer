'use client';
import {useState,useRef,useEffect,useCallback,useSyncExternalStore} from 'react';
import Link from 'next/link';
import {getAudioEngine} from '@/lib/audioEngine';
import {acquirePlaybackSession} from '@/lib/marina/backgroundPlayback';
import {createCcsPlayback} from '@/lib/ccs/backgroundAudio';
import styles from '../pulso-de-luz/pulse.module.css';
import visualStyles from './ccs-visual.module.css';

// Keep SSR and hydration consistent while observing browser capabilities.
const subscribeVoice=(notify:()=>void)=>{
 if(!('speechSynthesis' in window))return ()=>{};
 window.speechSynthesis.addEventListener('voiceschanged',notify);
 return ()=>window.speechSynthesis.removeEventListener('voiceschanged',notify);
};
const hasVoice=()=> 'speechSynthesis' in window && typeof SpeechSynthesisUtterance!=='undefined';
const subscribeVisibility=(notify:()=>void)=>{
 document.addEventListener('visibilitychange',notify);
 return ()=>document.removeEventListener('visibilitychange',notify);
};
const isVisible=()=>!document.hidden;
const serverFalse=()=>false;
const banks=[[333,666,999],[432,648,864],[528,660,792]];
const bankAt=(seconds:number)=>seconds<540?0:seconds<1080?1:2;
function CreatorVisual({stage,mode,motion,running,color}:{stage:number;mode:string;motion:boolean;running:boolean;color?:string}){
 const m=stage+2,n=stage+4;
 const nodes=Array.from({length:41*41},(_,i)=>({x:i%41,y:Math.floor(i/41)})).filter(({x,y})=>Math.abs(Math.cos(m*Math.PI*x/40)*Math.cos(n*Math.PI*y/40)-Math.cos(n*Math.PI*x/40)*Math.cos(m*Math.PI*y/40))<.08);
 const label=stage===3?'Silencio':mode==='cymatic'?'Simulación de líneas nodales':stage===0?'Círculos concéntricos':stage===1?'Flor de la Vida':'Proyección toroidal';
 return <figure className={visualStyles.figure} style={color?{color}:undefined}><svg viewBox="0 0 320 320" role="img" aria-label={label} className={stage===3?visualStyles.quiet:visualStyles.art}><g fill="none" stroke="currentColor" strokeWidth="1" className={motion&&running&&stage!==3?visualStyles.rotate:undefined}>
 {stage===3?null:mode==='cymatic'?nodes.map(({x,y})=><circle key={x+','+y} cx={20+x*7} cy={20+y*7} r="1.2" fill="currentColor" stroke="none"/>):stage===0?[25,50,75,100,130].map(rad=><circle key={rad} cx="160" cy="160" r={rad}/>):stage===1?Array.from({length:25},(_,i)=>[Math.floor(i/5)-2,i%5-2]).filter(([q,r])=>Math.abs(q+r)<=2).map(([q,r])=><circle key={q+','+r} cx={160+43*(q+r/2)} cy={160+43*Math.sqrt(3)/2*r} r="43"/>):Array.from({length:12},(_,i)=><ellipse key={i} cx="160" cy="160" rx="125" ry="42" transform={'rotate('+i*15+' 160 160)'}/>)}
 </g>{stage!==3&&<circle cx="160" cy="160" r="5" fill="#fff4ca"/>}</svg><figcaption>{label}{mode==='cymatic'&&stage!==3?' · Modos '+m+' y '+n+' ilustrativos; no corresponden a Hz medidos.':''}</figcaption></figure>
}
const practices=[
 {name:'Punto Cero',minutes:12,tones:[432],steps:['Reconoce tu cuerpo y tu entorno. Respira naturalmente.','Observa tus pensamientos sin juzgarlos.','Identifica qué depende de ti.','Define tu intención y elige una acción.']},
 {name:'Creador Consciente',minutes:27,tones:[432,540,648],steps:['Reconoce tus valores.','Observa las condiciones presentes.','Define una intención concreta.','Imagina tres alternativas.','Reconoce tus emociones.','Elige una dirección.','Identifica recursos y restricciones.','Define tu siguiente acción.','Establece cómo verificar el resultado.']},
 {name:'Soberanía Onírica',minutes:15,tones:[432],steps:['Relaja el cuerpo.','Reconoce tu libertad sin necesidad de permanecer alerta.','Formula una intención sencilla.','Abandona el esfuerzo mental.','Permite el silencio y el descanso natural.']},
 {name:'Creador 33 · YO SOY',minutes:33,tones:[333,666,999],steps:['Presencia: reconoce tu cuerpo y tu entorno.','Identidad: recuerda tus valores.','Punto Cero: observa sin urgencia.','Conciencia: reconoce las condiciones presentes.','Imaginación: concibe tres posibilidades.','Intención: define una dirección.','Integración emocional: reconoce lo que sientes.','Voluntad: elige una trayectoria.','Creación: define una acción concreta.','Responsabilidad: considera las consecuencias y cómo verificar el resultado.','Silencio: integra la experiencia y descansa.']}
];
export default function YoSoy(){
 const [choice,setChoice]=useState(0),[elapsed,setElapsed]=useState(0),[running,setRunning]=useState(false),[audio,setAudio]=useState(false),[binaural,setBinaural]=useState(false),[visual,setVisual]=useState(true),[motion,setMotion]=useState(false),[visualMode,setVisualMode]=useState('geometry'),[volume,setVolume]=useState(.035),[notice,setNotice]=useState(''),[before,setBefore]=useState(5),[after,setAfter]=useState(5),[notes,setNotes]=useState(''),[customTones,setCustomTones]=useState([432,528,864]),[customMinutes,setCustomMinutes]=useState(21),[intention,setIntention]=useState(''),[color,setColor]=useState('#d4af37'),[shape,setShape]=useState(2),[voice,setVoice]=useState(false),[voiceVolume,setVoiceVolume]=useState(.6);
 const voiceAvailable=useSyncExternalStore(subscribeVoice,hasVoice,serverFalse);
 const visible=useSyncExternalStore(subscribeVisibility,isVisible,serverFalse);
 const custom=choice===4;
 const p=custom?{name:'Compositor Soberano',minutes:customMinutes,tones:customTones,steps:['Reconoce tu intención.','Observa sin forzar resultados.','Elige una acción verificable.']}:practices[choice],total=p.minutes*60;
 const phase=Math.min(p.steps.length-1,Math.floor(elapsed/(custom?total/3:180)));
 const deadline=useRef(0),release=useRef<null|(()=>void)>(null),generation=useRef(0),playback=useRef<ReturnType<typeof createCcsPlayback>|null>(null),volumeRef=useRef(.035);
 const silence=useCallback(()=>{generation.current++; playback.current?.stop();playback.current=null;if(release.current){release.current();release.current=null;}},[]);
 const pause=useCallback(()=>{silence();if(typeof window!=='undefined'&&'speechSynthesis' in window)window.speechSynthesis.cancel();setRunning(false);},[silence]);
 const spoken=useRef('');
 const phaseText=p.steps[phase];
 const silentPhase=elapsed>=total||((choice===2||choice===3)&&elapsed>=total-180);
 useEffect(()=>{
  if(!running||!voice||!voiceAvailable||!visible||silentPhase)return;
  const key=choice+':'+phase;
  if(spoken.current===key)return;
  const synth=window.speechSynthesis;
  const message=new SpeechSynthesisUtterance(phaseText);
  message.lang='es-MX';message.rate=.85;message.volume=voiceVolume;
  const voices=synth.getVoices();
  const selected=voices.find(v=>v.lang.toLowerCase()==='es-mx')??voices.find(v=>v.lang.toLowerCase().startsWith('es'));
  if(selected)message.voice=selected;
  let active=true;
  message.onend=()=>{if(active)spoken.current=key;};
  message.onerror=event=>{if(active&&event.error!=='canceled'&&event.error!=='interrupted')setNotice('La voz del dispositivo no pudo reproducir la instrucción. La guía escrita sigue disponible.');};
  try{synth.cancel();synth.speak(message);}catch{queueMicrotask(()=>{if(active)setNotice('La voz del dispositivo no está disponible. La guía escrita sigue visible.');});}
  return()=>{active=false;message.onend=null;message.onerror=null;synth.cancel();};
 },[running,voice,voiceAvailable,visible,silentPhase,choice,phase,phaseText,voiceVolume]);
 useEffect(()=>{window.addEventListener('pagehide',pause);return()=>{window.removeEventListener('pagehide',pause);silence();};},[pause,silence]);
 useEffect(()=>{if(!running)return;const tick=()=>{const remaining=Math.max(0,Math.ceil((deadline.current-Date.now())/1000));setElapsed(total-remaining);if(!remaining){pause();setNotice('Práctica completada.');}else if((choice===2||choice===3)&&remaining<=180&&release.current)silence();};const timer=window.setInterval(tick,250);document.addEventListener('visibilitychange',tick);return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick);};},[running,total,choice,pause,silence]);
 async function start(){
  if(running){pause();return;}
  const offset=elapsed>=total?0:elapsed;if(offset===0)spoken.current='';setElapsed(offset);deadline.current=Date.now()+(total-offset)*1000;setRunning(true);setNotice('');
  if(!audio||((choice===2||choice===3)&&offset>=total-180))return;
  const token=++generation.current;release.current=acquirePlaybackSession();
  try{
   getAudioEngine().stop();
   const segments=choice===3?[{from:0,to:540,tones:banks[0]},{from:540,to:1080,tones:banks[1]},{from:1080,to:1800,tones:banks[2]}]:[{from:0,to:choice===2?total-180:total,tones:p.tones,beat:binaural&&(choice===0||choice===2)?6:0}];
   playback.current=createCcsPlayback(segments,offset,volumeRef.current);await playback.current.ready;
   if(token!==generation.current)return;
  }catch{if(token===generation.current){silence();setNotice('No se pudo activar el audio. Puedes continuar en silencio o pausar y reintentar.');}}
 }
 function reset(){pause();spoken.current='';setElapsed(0);setNotice('');}
 function save(){try{const key='fh.ccs.records.v1';const records=JSON.parse(localStorage.getItem(key)??'[]');if(!Array.isArray(records))throw Error();localStorage.setItem(key,JSON.stringify([...records,{date:new Date().toISOString(),practice:p.name,elapsed,before,after,notes,...(custom?{intention,tones:customTones,minutes:customMinutes,color,shape,visualMode}:{})}].slice(-200)));setNotice('Registro guardado en este navegador.');}catch{setNotice('No se pudo guardar. Conserva tus notas por separado.');}}
 const remaining=total-elapsed;
 return <section className={styles.practice}><header><h1>YO SOY · CCS</h1><p>Creación Consciente Soberana. Elige una práctica, observa y registra tu experiencia.</p></header>
 <div className={styles.instrument}><div className={styles.controls}>
 <label>Práctica <select disabled={running} value={choice} onChange={e=>{reset();setChoice(Number(e.target.value));setBinaural(false);}}>{practices.map((item,i)=><option key={item.name} value={i}>{item.name} · {item.minutes} min</option>)}<option value={4}>Compositor Soberano</option></select></label>
 {custom&&<fieldset disabled={running}><legend>Diseña tu práctica</legend><label>Intención <textarea maxLength={500} value={intention} onChange={e=>{reset();setIntention(e.target.value);}}/></label>{customTones.map((hz,i)=><label key={i}>Capa {i+1}: {hz} Hz <input type="range" min="40" max="1200" step="1" value={hz} onChange={e=>{reset();setCustomTones(old=>old.map((v,j)=>j===i?Number(e.target.value):v));}}/></label>)}<label>Duración: {customMinutes} min <input type="range" min="3" max="40" value={customMinutes} onChange={e=>{reset();setCustomMinutes(Number(e.target.value));}}/></label><label>Color <select value={color} onChange={e=>setColor(e.target.value)}><option value="#d4af37">Dorado</option><option value="#818cf8">Violeta</option><option value="#34d399">Verde</option><option value="#60a5fa">Azul</option></select></label><label>Forma <select value={shape} onChange={e=>setShape(Number(e.target.value))}><option value={0}>Círculos</option><option value={1}>Flor de la Vida</option><option value={2}>Toroide</option></select></label></fieldset>}
 <p>{choice===3&&elapsed>=1800?'Silencio e integración':(choice===3?banks[bankAt(elapsed)]:p.tones).join(' · ')+' Hz'} {binaural&&(choice===0||choice===2)?' · binaural 6 Hz':''}</p>{choice===3&&<p>Identidad 0–9 min · Expansión 9–18 min · Creación 18–30 min · Silencio 30–33 min. Tres acordes sucesivos, nunca nueve tonos juntos.</p>}
 {voiceAvailable&&<><label><input type="checkbox" disabled={running} checked={voice} onChange={e=>setVoice(e.target.checked)}/> Guía hablada del dispositivo en español (requiere pantalla activa; no es Arthur)</label>{voice&&<label>Volumen de voz: {Math.round(voiceVolume*100)} % <input type="range" min="0" max="1" step=".05" value={voiceVolume} disabled={running} onChange={e=>setVoiceVolume(Number(e.target.value))}/></label>}</>}
 <label><input type="checkbox" disabled={running} checked={audio} onChange={e=>setAudio(e.target.checked)}/> Sonido opcional</label>
 {(choice===0||choice===2)&&<label><input type="checkbox" disabled={running} checked={binaural} onChange={e=>setBinaural(e.target.checked)}/> Binaural 6 Hz (auriculares estéreo)</label>}
 <label>Volumen <input type="range" min="0" max=".08" step=".005" value={volume} onChange={e=>{const v=Number(e.target.value);setVolume(v);volumeRef.current=v;playback.current?.setVolume(v);}}/></label>
 <label><input type="checkbox" checked={visual} onChange={e=>setVisual(e.target.checked)}/> Geometría contemplativa</label>
 {visual&&(choice===3||custom)&&<><label>Visualización <select value={visualMode} onChange={e=>setVisualMode(e.target.value)}><option value="geometry">Geometría viva</option><option value="cymatic">Cimática simulada</option></select></label><label><input type="checkbox" checked={motion} onChange={e=>setMotion(e.target.checked)}/> Movimiento suave opcional</label><CreatorVisual stage={custom?shape:elapsed>=1800?3:bankAt(elapsed)} color={custom?color:undefined} mode={visualMode} motion={motion} running={running}/></>}
 {visual&&choice!==3&&!custom&&<svg viewBox="0 0 320 320" role="img" aria-label={choice===0?'Círculos concéntricos':'Flor de la Vida'} style={{width:'100%',maxHeight:300,opacity:choice===2&&elapsed>=720?.3:1}}><g fill="none" stroke="#d4af37" strokeWidth="1">{choice===0?[25,50,75,100,130].map(r=><circle key={r} cx="160" cy="160" r={r}/>):Array.from({length:25},(_,i)=>[Math.floor(i/5)-2,i%5-2]).filter(([q,r])=>Math.abs(q+r)<=2).map(([q,r])=><circle key={q+','+r} cx={160+43*(q+r/2)} cy={160+43*Math.sqrt(3)/2*r} r="43"/>)}</g><circle cx="160" cy="160" r="5" fill="#fff4ca"/></svg>}
 <h2>{Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')}</h2><p aria-live="polite">{elapsed===total?'Integra tu experiencia.':p.steps[phase]}</p>
 <button type="button" className="fh-action fh-action--primary" onClick={()=>void start()}>{running?'Pausar':elapsed>0&&elapsed<total?'Continuar':'Comenzar práctica'}</button>
 <button type="button" className="fh-action fh-action--secondary" onClick={reset}>Detener y reiniciar</button>
 <p>Audio voluntario a volumen cómodo. Puedes bloquear la pantalla; la continuidad depende del navegador y del sistema operativo. Las frecuencias y figuras son acompañamientos contemplativos, no protección energética ni tratamiento.</p>
 <h2>Registro personal</h2><label>Claridad antes: {before}/10 <input type="range" min="0" max="10" value={before} onChange={e=>setBefore(Number(e.target.value))}/></label><label>Claridad después: {after}/10 <input type="range" min="0" max="10" value={after} onChange={e=>setAfter(Number(e.target.value))}/></label><label>Observaciones <textarea value={notes} onChange={e=>setNotes(e.target.value)} rows={3}/></label><button className="fh-action fh-action--secondary" onClick={save}>Guardar registro local</button><p role="status">{notice}</p>
 <Link href="/laboratorio-cimatico">Abrir laboratorio de cimática</Link><Link href="/marina-punto-cero/compositor">Abrir compositor de sonido</Link></div></div></section>
}

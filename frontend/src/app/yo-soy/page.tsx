'use client';
import {useState,useRef,useEffect,useCallback} from 'react';
import Link from 'next/link';
import {getAudioEngine} from '@/lib/audioEngine';
import {acquirePlaybackSession} from '@/lib/marina/backgroundPlayback';
import styles from '../pulso-de-luz/pulse.module.css';

const practices=[
 {name:'Punto Cero',minutes:12,tones:[432],steps:['Reconoce tu cuerpo y tu entorno. Respira naturalmente.','Observa tus pensamientos sin juzgarlos.','Identifica qué depende de ti.','Define tu intención y elige una acción.']},
 {name:'Creador Consciente',minutes:27,tones:[432,540,648],steps:['Reconoce tus valores.','Observa las condiciones presentes.','Define una intención concreta.','Imagina tres alternativas.','Reconoce tus emociones.','Elige una dirección.','Identifica recursos y restricciones.','Define tu siguiente acción.','Establece cómo verificar el resultado.']},
 {name:'Soberanía Onírica',minutes:15,tones:[432],steps:['Relaja el cuerpo.','Reconoce tu libertad sin necesidad de permanecer alerta.','Formula una intención sencilla.','Abandona el esfuerzo mental.','Permite el silencio y el descanso natural.']}
];
export default function YoSoy(){
 const [choice,setChoice]=useState(0),[elapsed,setElapsed]=useState(0),[running,setRunning]=useState(false),[audio,setAudio]=useState(false),[binaural,setBinaural]=useState(false),[visual,setVisual]=useState(true),[volume,setVolume]=useState(.035),[notice,setNotice]=useState(''),[before,setBefore]=useState(5),[after,setAfter]=useState(5),[notes,setNotes]=useState('');
 const p=practices[choice],total=p.minutes*60;
 const phase=Math.min(p.steps.length-1,Math.floor(elapsed/180));
 const deadline=useRef(0),release=useRef<null|(()=>void)>(null),generation=useRef(0);
 const silence=useCallback(()=>{generation.current++; if(release.current){getAudioEngine().stopWithFade(100);release.current();release.current=null;}},[]);
 const pause=useCallback(()=>{silence();setRunning(false);},[silence]);
 useEffect(()=>{const hidden=()=>{if(document.hidden)pause();};document.addEventListener('visibilitychange',hidden);window.addEventListener('pagehide',pause);return()=>{document.removeEventListener('visibilitychange',hidden);window.removeEventListener('pagehide',pause);silence();};},[pause,silence]);
 useEffect(()=>{if(!running)return;const timer=window.setInterval(()=>{const remaining=Math.max(0,Math.ceil((deadline.current-Date.now())/1000));setElapsed(total-remaining);if(!remaining){pause();setNotice('Práctica completada.');}else if(choice===2&&remaining<=180){silence();}},250);return()=>clearInterval(timer);},[running,total,choice,pause,silence]);
 async function start(){
  if(running){pause();return;}
  const offset=elapsed>=total?0:elapsed;setElapsed(offset);deadline.current=Date.now()+(total-offset)*1000;setRunning(true);setNotice('');
  if(!audio||(choice===2&&offset>=total-180))return;
  const token=++generation.current;const engine=getAudioEngine();release.current=acquirePlaybackSession();
  try{await engine.prepareForPlayback();if(token!==generation.current)return;engine.setOutputMode('speakers');
   if(p.tones.length===1)engine.play(432,'sine',volume,{enabled:binaural,differenceHz:6});
   else engine.playChord(p.tones.map(carrierHz=>({carrierHz,beatHz:0,gain:1/3,waveform:'sine' as const})),{masterVolume:volume});
  }catch{if(token===generation.current){silence();setNotice('No se pudo activar el audio. Puedes continuar en silencio o pausar y reintentar.');}}
 }
 function reset(){pause();setElapsed(0);setNotice('');}
 function save(){try{const key='fh.ccs.records.v1';const records=JSON.parse(localStorage.getItem(key)??'[]');if(!Array.isArray(records))throw Error();localStorage.setItem(key,JSON.stringify([...records,{date:new Date().toISOString(),practice:p.name,elapsed,before,after,notes}].slice(-200)));setNotice('Registro guardado en este navegador.');}catch{setNotice('No se pudo guardar. Conserva tus notas por separado.');}}
 const remaining=total-elapsed;
 return <section className={styles.practice}><header><h1>YO SOY · CCS</h1><p>Creación Consciente Soberana. Elige una práctica, observa y registra tu experiencia.</p></header>
 <div className={styles.instrument}><div className={styles.controls}>
 <label>Práctica <select disabled={running} value={choice} onChange={e=>{reset();setChoice(Number(e.target.value));setBinaural(false);}}>{practices.map((item,i)=><option key={item.name} value={i}>{item.name} · {item.minutes} min</option>)}</select></label>
 <p>{p.tones.join(' · ')} Hz {binaural&&choice!==1?' · binaural 6 Hz':''}</p>
 <label><input type="checkbox" disabled={running} checked={audio} onChange={e=>setAudio(e.target.checked)}/> Sonido opcional</label>
 {choice!==1&&<label><input type="checkbox" disabled={running} checked={binaural} onChange={e=>setBinaural(e.target.checked)}/> Binaural 6 Hz (auriculares estéreo)</label>}
 <label>Volumen <input type="range" min="0" max=".08" step=".005" value={volume} onChange={e=>{const v=Number(e.target.value);setVolume(v);if(release.current)getAudioEngine().setVolume(v);}}/></label>
 <label><input type="checkbox" checked={visual} onChange={e=>setVisual(e.target.checked)}/> Geometría contemplativa</label>
 {visual&&<svg viewBox="0 0 320 320" role="img" aria-label={choice===0?'Círculos concéntricos':'Flor de la Vida'} style={{width:'100%',maxHeight:300,opacity:choice===2&&elapsed>=720?.3:1}}><g fill="none" stroke="#d4af37" strokeWidth="1">{choice===0?[25,50,75,100,130].map(r=><circle key={r} cx="160" cy="160" r={r}/>):Array.from({length:25},(_,i)=>[Math.floor(i/5)-2,i%5-2]).filter(([q,r])=>Math.abs(q+r)<=2).map(([q,r])=><circle key={q+','+r} cx={160+43*(q+r/2)} cy={160+43*Math.sqrt(3)/2*r} r="43"/>)}</g><circle cx="160" cy="160" r="5" fill="#fff4ca"/></svg>}
 <h2>{Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')}</h2><p aria-live="polite">{elapsed===total?'Integra tu experiencia.':p.steps[phase]}</p>
 <button type="button" className="fh-action fh-action--primary" onClick={()=>void start()}>{running?'Pausar':elapsed>0&&elapsed<total?'Continuar':'Comenzar práctica'}</button>
 <button type="button" className="fh-action fh-action--secondary" onClick={reset}>Detener y reiniciar</button>
 <p>Audio voluntario a volumen cómodo. Las frecuencias y figuras son acompañamientos contemplativos, no protección energética ni tratamiento.</p>
 <h2>Registro personal</h2><label>Claridad antes: {before}/10 <input type="range" min="0" max="10" value={before} onChange={e=>setBefore(Number(e.target.value))}/></label><label>Claridad después: {after}/10 <input type="range" min="0" max="10" value={after} onChange={e=>setAfter(Number(e.target.value))}/></label><label>Observaciones <textarea value={notes} onChange={e=>setNotes(e.target.value)} rows={3}/></label><button className="fh-action fh-action--secondary" onClick={save}>Guardar registro local</button><p role="status">{notice}</p>
 <Link href="/laboratorio-cimatico">Abrir laboratorio de cimática</Link><Link href="/marina-punto-cero/compositor">Abrir compositor de sonido</Link></div></div></section>
}

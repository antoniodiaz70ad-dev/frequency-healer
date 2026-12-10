'use client';
import {useState,useRef,useEffect,useCallback} from 'react';
import {getAudioEngine} from '@/lib/audioEngine';
import {acquirePlaybackSession} from '@/lib/marina/backgroundPlayback';
import {createCcsPlayback} from '@/lib/ccs/backgroundAudio';
import styles from '../pulso-de-luz/pulse.module.css';
const center='Respira naturalmente. Reconoce tu cuerpo y el entorno.';
const sphere='Palmas paralelas, codos relajados. Imagina una esfera y acerca las manos unos dos centímetros; vuelve a separarlas. Observa sin forzar.';
const releaseText='Realiza movimientos suaves hacia abajo y hacia afuera. Si haces círculos, prueba el sentido antihorario como símbolo de liberación.';
const gather='Realiza movimientos suaves ascendentes y hacia el centro. Prueba círculos horarios como símbolo de concentración.';
const scan='Recorre con las manos, sin presionar, las zonas cómodamente accesibles. Observa calor, tensión o ausencia de sensaciones, sin diagnosticar.';
const torus='Imagina una circulación toroidal alrededor del cuerpo. Acompaña con movimientos cómodos y respiración natural.';
const close='Descansa las manos. Observa los cambios sin juzgar y define una acción concreta.';
type Phase={minutes:number;text:string;kind:string};
const phase=(minutes:number,text:string,kind:string):Phase=>({minutes,text,kind});
const practices=[
{name:'BE-01 · Esfera energética',phases:[phase(2,center,'center'),phase(3,sphere,'sphere'),phase(2,close,'center')]},
{name:'BE-02 · Polaridad y movimiento',phases:[phase(2,center,'center'),phase(3,releaseText,'release'),phase(3,gather,'gather'),phase(1,close,'center')]},
{name:'BE-03 · Escaneo corporal',phases:[phase(2,center,'center'),phase(3,sphere,'sphere'),phase(5,scan,'scan'),phase(2,close,'center')]},
{name:'BE-04 · Circulación toroidal',phases:[phase(3,center,'center'),phase(4,gather,'gather'),phase(6,torus,'torus'),phase(2,close,'center')]},
{name:'BE-05 · Equilibrio nocturno',phases:[phase(3,center,'center'),phase(4,releaseText,'release'),phase(3,'Deja descansar los brazos y permite el silencio.','center'),phase(2,'Suelta la intención y descansa.','center')]},
{name:'BE-06 · Creador 33',phases:[phase(2,center,'center'),phase(3,sphere,'sphere'),phase(3,releaseText,'release'),phase(3,gather,'gather'),phase(4,torus,'torus'),phase(3,close,'center')]}
];
const duration=(p:typeof practices[number])=>p.phases.reduce((s,x)=>s+x.minutes*60,0);
function Visual({kind}:{kind:string}){return <svg viewBox="0 0 240 180" role="img" aria-label={'Representación simbólica: '+kind} style={{width:'100%',maxHeight:220}}><g stroke="#d4af37" fill="none" strokeWidth="1.5">{kind==='torus'||kind==='sphere'?Array.from({length:12},(_,i)=><ellipse key={i} cx="120" cy="90" rx="72" ry={kind==='sphere'?45:24} transform={'rotate('+i*15+' 120 90)'}/>):<><circle cx="120" cy="90" r="52"/><circle cx="120" cy="90" r="35"/>{kind==='release'||kind==='gather'?<path d={kind==='gather'?'M120 145V35 M105 50L120 35L135 50':'M120 35V145 M105 130L120 145L135 130'}/>:kind==='scan'?<path d="M55 45H185 M55 90H185 M55 135H185"/>:null}</>}<circle cx="120" cy="90" r="4" fill="#fff4ca"/></g></svg>}
export default function Bioenergy(){
 const [choice,setChoice]=useState(0),[elapsed,setElapsed]=useState(0),[running,setRunning]=useState(false),[audio,setAudio]=useState(false),[beat,setBeat]=useState(false),[voice,setVoice]=useState(false),[volume,setVolume]=useState(.025),[before,setBefore]=useState(5),[after,setAfter]=useState(5),[notes,setNotes]=useState(''),[notice,setNotice]=useState('');
 const p=practices[choice],total=duration(p);let idx=0,limit=p.phases[0].minutes*60;while(idx<p.phases.length-1&&elapsed>=limit){idx++;limit+=p.phases[idx].minutes*60;}const current=p.phases[idx];
 const deadline=useRef(0),release=useRef<null|(()=>void)>(null),playback=useRef<ReturnType<typeof createCcsPlayback>|null>(null),generation=useRef(0);
 const stop=useCallback(()=>{generation.current++;playback.current?.stop();playback.current=null;release.current?.();release.current=null;if(typeof window!=='undefined'&&'speechSynthesis' in window)window.speechSynthesis.cancel();},[]);
 const pause=useCallback(()=>{stop();setRunning(false);},[stop]);
 useEffect(()=>{window.addEventListener('pagehide',pause);return()=>{window.removeEventListener('pagehide',pause);stop();};},[pause,stop]);
 useEffect(()=>{if(!running)return;const tick=()=>{const rem=Math.max(0,Math.ceil((deadline.current-Date.now())/1000));setElapsed(total-rem);if(!rem){pause();setNotice('Práctica completada.');}};const t=window.setInterval(tick,250);document.addEventListener('visibilitychange',tick);return()=>{clearInterval(t);document.removeEventListener('visibilitychange',tick);};},[running,total,pause]);
 useEffect(()=>{if(!running||!voice||!('speechSynthesis' in window))return;window.speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(current.text);utterance.lang='es-MX';utterance.rate=.85;window.speechSynthesis.speak(utterance);return()=>window.speechSynthesis.cancel();},[running,voice,current.text]);
 async function start(){if(running){pause();return;}const offset=elapsed>=total?0:elapsed;setElapsed(offset);deadline.current=Date.now()+(total-offset)*1000;setRunning(true);setNotice('');if(!audio)return;const token=++generation.current;try{release.current=acquirePlaybackSession();getAudioEngine().stop();playback.current=createCcsPlayback([{from:0,to:total,tones:[432],beat:beat?6:0}],offset,volume);await playback.current.ready;}catch{if(token===generation.current){stop();setNotice('Audio no disponible; puedes continuar en silencio.');}}}
 function reset(){pause();setElapsed(0);setNotice('');}
 function save(){try{const key='fh.bioenergy.records.v1';const records=JSON.parse(localStorage.getItem(key)??'[]');if(!Array.isArray(records))throw Error();localStorage.setItem(key,JSON.stringify([...records,{date:new Date().toISOString(),practice:p.name,elapsed,before,after,notes}].slice(-200)));setNotice('Registro guardado en este navegador.');}catch{setNotice('No se pudo guardar el registro.');}}
 const remaining=total-elapsed;
 return <section className={styles.practice}><header><h1>Bioenergy Lab · Creador 33</h1><p>Percepción, movimiento e intención desde la soberanía corporal.</p></header><div className={styles.instrument}><div className={styles.controls}>
 <p>Inspirado en Csongor Daniel, Bioenergy Healing, pp. 40–79. Adaptación contemplativa; no diagnostica ni trata enfermedades. No es necesario sentir nada especial. Detente si aparece dolor o mareo.</p>
 <label>Práctica <select disabled={running} value={choice} onChange={e=>{reset();setChoice(Number(e.target.value));}}>{practices.map((item,i)=><option key={item.name} value={i}>{item.name} · {duration(item)/60} min</option>)}</select></label>
 <label><input type="checkbox" checked={audio} disabled={running} onChange={e=>setAudio(e.target.checked)}/> Tono opcional 432 Hz</label>
 <label><input type="checkbox" checked={beat} disabled={running||!audio} onChange={e=>setBeat(e.target.checked)}/> Binaural 6 Hz (auriculares estéreo)</label>
 <label><input type="checkbox" checked={voice} disabled={running} onChange={e=>setVoice(e.target.checked)}/> Voz del dispositivo en español (si está disponible)</label>
 <label>Volumen <input type="range" min="0" max=".08" step=".005" value={volume} onChange={e=>{const v=Number(e.target.value);setVolume(v);playback.current?.setVolume(v);}}/></label>
 <Visual kind={current.kind}/><h2>{Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')}</h2><p aria-live="polite">{elapsed===total?'Integra tu experiencia.':current.text}</p>
 <button type="button" className="fh-action fh-action--primary" onClick={()=>void start()}>{running?'Pausar':elapsed>0&&elapsed<total?'Continuar':'Comenzar práctica'}</button>
 <button type="button" className="fh-action fh-action--secondary" onClick={reset}>Detener y reiniciar</button>
 <p>Sonido y geometría opcionales como acompañamiento; no se garantiza continuidad de audio con pantalla bloqueada.</p>
 <h2>Bitácora personal</h2><label>Calma antes: {before}/10 <input type="range" min="0" max="10" value={before} onChange={e=>setBefore(Number(e.target.value))}/></label><label>Calma después: {after}/10 <input type="range" min="0" max="10" value={after} onChange={e=>setAfter(Number(e.target.value))}/></label><label>Observaciones <textarea value={notes} onChange={e=>setNotes(e.target.value)}/></label><button type="button" className="fh-action fh-action--secondary" onClick={save}>Guardar registro local</button><p role="status">{notice}</p></div></div></section>;
}

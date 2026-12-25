'use client';
import { useState, useEffect, useMemo, useRef } from 'react';
import { FHSurface } from '@/components/ui/FHLayout';
import {
  ATLAS_VERSION, N, DEFAULT_CONFIG, atlasCandidates, createQualiaStepper, exportAtlasRecord, simulateQualia, validateAtlasBaseline,
  type AtlasAssessment, type AtlasBaseline, type AtlasCandidate, type AtlasCandidateId, type AtlasSelection, type QualiaConfig, type QualiaResult, type Ratings,
} from '@/lib/cymatics/qualia';
import styles from './qualia.module.css';

type AtlasSession={id:string;seed:number;baseline:AtlasBaseline;candidates:AtlasCandidate[]};
type Sheet=ReturnType<typeof exportAtlasRecord>;
const neutral=():Ratings=>({clarity:5,valence:0,activation:5});
const color=(phase:number)=>'hsl('+Math.round(phase*180/Math.PI)+' 42% 52%)';

export default function QualiaAtlas({onDirty}:{onDirty:(dirty:boolean)=>void}){
  const [source,setSource]=useState<'ahora'|'recuerdo'>('ahora');
  const [label,setLabel]=useState(''),[texture,setTexture]=useState(''),[ratings,setRatings]=useState(neutral);
  const [session,setSession]=useState<AtlasSession|null>(null);
  const [assessments,setAssessments]=useState<AtlasAssessment[]>([]);
  const [candidateId,setCandidateId]=useState<AtlasCandidateId>('A');
  const [config,setConfig]=useState<QualiaConfig>({...DEFAULT_CONFIG});
  const [similarity,setSimilarity]=useState(5),[notes,setNotes]=useState('');
  const [frame,setFrame]=useState<QualiaResult|null>(null),[running,setRunning]=useState(false),[speed,setSpeed]=useState(1);
  const [sheet,setSheet]=useState<Sheet|null>(null),[exported,setExported]=useState(false),[message,setMessage]=useState('');
  const engine=useRef<ReturnType<typeof createQualiaStepper>|null>(null);
  const staticResult=useMemo(()=>simulateQualia(config),[config]);
  const shown=frame??staticResult,refining=assessments.length===3;
  const limit=config.steps;
  useEffect(()=>{
    if(!running)return;
    const timer=window.setInterval(()=>{
      if(!engine.current)return;
      const next=engine.current.advance(2*speed);setFrame(next);
      if(next.config.steps>=limit)setRunning(false);
    },50);
    const hide=()=>{if(document.hidden)setRunning(false);};
    document.addEventListener('visibilitychange',hide);
    return()=>{window.clearInterval(timer);document.removeEventListener('visibilitychange',hide);};
  },[running,speed,limit]);
  function resetFrame(){setRunning(false);engine.current=null;setFrame(null);}
  function choose(candidate:AtlasCandidate,score=5){
    resetFrame();setCandidateId(candidate.id);setConfig({...candidate.config});setSimilarity(score);
  }
  function start(){
    if(!engine.current||!frame||frame.config.steps>=limit){engine.current=createQualiaStepper(config);setFrame(engine.current.snapshot());}
    setRunning(true);
  }
  function update(next:Partial<QualiaConfig>){resetFrame();setConfig({...config,...next});}
  function lock(){
    try{
      const baseline=validateAtlasBaseline({capturedAt:new Date().toISOString(),source,label,texture,ratings});
      const seed=1+crypto.getRandomValues(new Uint32Array(1))[0]%999999,candidates=atlasCandidates(seed);
      setSession({id:crypto.randomUUID(),seed,baseline,candidates});setAssessments([]);setNotes('');setSheet(null);setExported(false);
      choose(candidates[0]);setSpeed(1);setMessage('');onDirty(true);
    }catch(e){setMessage(e instanceof Error?e.message:'No se pudo registrar la descripción.');}
  }
  function rate(){
    if(!session||refining||assessments.some(a=>a.candidateId===candidateId))return;
    setRunning(false);
    const next=[...assessments,{candidateId,similarity,shownSteps:shown.config.steps,speed}];
    setAssessments(next);
    const pending=session.candidates.find(c=>!next.some(a=>a.candidateId===c.id));
    if(pending){choose(pending);return;}
    const best=[...next].sort((a,b)=>b.similarity-a.similarity)[0];
    choose(session.candidates.find(c=>c.id===best.candidateId)!,best.similarity);
    setMessage('Tres valoraciones listas. Puedes ajustar cualquier candidato o indicar que ninguno encaja.');
  }
  function finish(none=false){
    if(!session||!refining)return;
    setRunning(false);
    const selection:AtlasSelection=none?{candidateId:null,similarity:0,notes}:{candidateId,config,shownSteps:shown.config.steps,speed,similarity,notes};
    try{setSheet(exportAtlasRecord(session.id,session.seed,session.baseline,assessments,selection,new Date().toISOString()));setMessage('');}
    catch(e){setMessage(e instanceof Error?e.message:'No se pudo cerrar la ficha.');}
  }
  function download(){
    if(!sheet)return;
    const url=URL.createObjectURL(new Blob([JSON.stringify(sheet,null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='atenea-qualia-atlas-'+sheet.sessionId+'.json';a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
    setExported(true);onDirty(false);setMessage('Descarga solicitada. Confirma que se guardó antes de salir.');
  }
  function restart(){
    if(session&&!exported&&!window.confirm('¿Descartar esta ficha no exportada?'))return;
    resetFrame();setSession(null);setSheet(null);setAssessments([]);setSource('ahora');setLabel('');setTexture('');setRatings(neutral());
    setNotes('');setSimilarity(5);setExported(false);setMessage('');onDirty(false);
  }
  return <div className={styles.stack}>
    <FHSurface className={styles.panel}>
      <h2>Atlas personal de experiencias</h2>
      <p>Describe cómo se siente una experiencia antes de ver el modelo. Después compara tres patrones sin nombres psicológicos y ajusta el que más se parezca. No hay respuestas correctas.</p>
      <p className={styles.note}>Inspirado en la fenomenología dinámica parametrizada de QRI; simulación original, autoclasificación descriptiva y no diagnóstico. No requiere audio ni inducir estados intensos.</p>
      <div className={styles.atlasSteps} aria-label="Progreso del atlas">
        <span data-active={!session}>1 · Describir</span><span data-active={!!session&&!refining}>2 · Comparar</span><span data-active={refining&&!sheet}>3 · Ajustar</span><span data-active={!!sheet}>4 · Exportar</span>
      </div>
    </FHSurface>
    {!session?<FHSurface className={styles.panel}>
      <h3>Antes de observar un patrón</h3>
      <label>Experiencia<select aria-label="Experiencia" value={source} onChange={e=>setSource(e.currentTarget.value as 'ahora'|'recuerdo')}><option value="ahora">La estoy sintiendo ahora</option><option value="recuerdo">Recuerdo una experiencia</option></select></label>
      <label>Nombre personal (opcional)<input type="text" maxLength={120} value={label} onChange={e=>setLabel(e.currentTarget.value)} placeholder="Ej. concentración al escribir"/></label>
      <label>Textura de la experiencia<textarea aria-label="Textura de la experiencia" maxLength={2000} value={texture} onChange={e=>setTexture(e.currentTarget.value)} placeholder="¿Suave, tensa, uniforme, fragmentada, pulsante, localizada? Describe lo que percibes sin explicar su causa."/></label>
      <div className={styles.ratings}>
        <label>Claridad · {ratings.clarity}<input aria-label="Claridad del atlas" type="range" min={0} max={10} step={1} value={ratings.clarity} onChange={e=>setRatings({...ratings,clarity:Number(e.currentTarget.value)})}/></label>
        <label>Valencia · {ratings.valence}<input aria-label="Valencia del atlas" type="range" min={-5} max={5} step={1} value={ratings.valence} onChange={e=>setRatings({...ratings,valence:Number(e.currentTarget.value)})}/></label>
        <label>Activación · {ratings.activation}<input aria-label="Activación del atlas" type="range" min={0} max={10} step={1} value={ratings.activation} onChange={e=>setRatings({...ratings,activation:Number(e.currentTarget.value)})}/></label>
      </div>
      <button type="button" className={styles.primary} disabled={!texture.trim()} onClick={lock}>Fijar descripción y comparar</button>
    </FHSurface>:sheet?<FHSurface className={styles.panel}>
      <h3>Ficha del atlas lista</h3>
      <p><strong>{sheet.baseline.label||'Experiencia sin nombre'}</strong> · {sheet.baseline.source==='ahora'?'actual':'recordada'}</p>
      <p>{sheet.baseline.texture}</p>
      <div className={styles.table}><table><thead><tr><th>Patrón</th><th>Parecido / 10</th><th>Pasos vistos</th></tr></thead><tbody>{sheet.assessments.map(a=><tr key={a.candidateId}><td>{a.candidateId}</td><td>{a.similarity}</td><td>{a.shownSteps}</td></tr>)}</tbody></table></div>
      {sheet.match?<div className={styles.metric}><strong>Patrón elegido {sheet.match.candidateId}</strong><output>{sheet.match.similarity}/10</output><span>K {sheet.match.config.coupling.toFixed(1)} · dispersión {sheet.match.config.spread.toFixed(2)} · {sheet.match.config.topology==='local'?'vecindad':'global'} · paso {sheet.match.shownSteps}</span></div>:<p className={styles.alert}>Ningún patrón representa adecuadamente esta experiencia. Este resultado también cuenta.</p>}
      <p className={styles.note}>La similitud es tu valoración, no una medida de conciencia. El archivo recoge las tres valoraciones, parámetros exactos y la descripción previa.</p>
      <div className={styles.actions}><button type="button" className={styles.primary} onClick={download}>Exportar ficha del Atlas</button><button type="button" onClick={restart}>Nueva descripción</button></div>
    </FHSurface>:<>
      <FHSurface className={styles.panel}>
        <p className={styles.note}>Descripción fijada: {session.baseline.texture}</p>
        <h3>{refining?'Ajusta el patrón que más se parece':'Compara el patrón '+candidateId+' · '+(assessments.length+1)+' de 3'}</h3>
        <div className={styles.actions}>{session.candidates.map(c=><button key={c.id} type="button" aria-pressed={candidateId===c.id} onClick={()=>choose(c,assessments.find(a=>a.candidateId===c.id)?.similarity??5)}>Patrón {c.id}{assessments.some(a=>a.candidateId===c.id)?' ✓':''}</button>)}</div>
        <figure className={styles.figure+' '+styles.atlasFigure}><svg role="img" aria-label="Patrón de textura del Atlas" viewBox="0 0 144 144">
          {shown.phases.map((phase,i)=><rect key={i} x={i%N*12+1} y={Math.floor(i/N)*12+1} width="10" height="10" rx="1.4" fill={color(phase)}/>)}
        </svg><figcaption>Patrón {candidateId} · paso {shown.config.steps} de {limit}; color = fase simulada.</figcaption></figure>
        <div className={styles.actions}><button type="button" className={styles.primary} disabled={running||limit===0} onClick={start}>{frame&&frame.config.steps<limit?'Continuar textura':'Animar textura'}</button><button type="button" disabled={!running} onClick={()=>setRunning(false)}>Pausar textura</button><button type="button" disabled={!frame} onClick={resetFrame}>Vista fija</button></div>
        <label>Velocidad del atlas<select aria-label="Velocidad del atlas" value={speed} onChange={e=>setSpeed(Number(e.currentTarget.value))}><option value={.5}>0,5×</option><option value={1}>1×</option><option value={2}>2×</option></select></label>
        {refining&&<>
          <div className={styles.table}><table><thead><tr><th>Candidato inicial</th><th>Parecido / 10</th></tr></thead><tbody>{assessments.map(a=><tr key={a.candidateId}><td>{a.candidateId}</td><td>{a.similarity}</td></tr>)}</tbody></table></div>
          <label>Acoplamiento · {config.coupling.toFixed(1)}<input aria-label="Acoplamiento del atlas" type="range" min={-2} max={4} step={.1} value={config.coupling} onChange={e=>update({coupling:Number(e.currentTarget.value)})}/></label>
          <label>Dispersión · {config.spread.toFixed(2)}<input aria-label="Dispersión del atlas" type="range" min={0} max={2} step={.05} value={config.spread} onChange={e=>update({spread:Number(e.currentTarget.value)})}/></label>
          <label>Conectividad<select aria-label="Conectividad del atlas" value={config.topology} onChange={e=>update({topology:e.currentTarget.value as QualiaConfig['topology']})}><option value="global">Global</option><option value="local">Vecindad</option></select></label>
          <label>Pasos de integración · {config.steps}<input aria-label="Pasos del atlas" type="range" min={0} max={800} step={20} value={config.steps} onChange={e=>update({steps:Number(e.currentTarget.value)})}/></label>
        </>}
        <label>Parecido con tu experiencia · {similarity}/10<input aria-label="Parecido percibido" disabled={!refining&&assessments.some(a=>a.candidateId===candidateId)} type="range" min={0} max={10} step={1} value={similarity} onChange={e=>setSimilarity(Number(e.currentTarget.value))}/></label>
        <p className={styles.note}>0 = no se parece · 10 = se parece mucho. No confundas parecido con agrado: una textura desagradable también puede ser una buena representación.</p>
        {refining?<><label>Qué coincide o qué falta (opcional)<textarea maxLength={2000} value={notes} onChange={e=>setNotes(e.currentTarget.value)}/></label><div className={styles.actions}><button type="button" className={styles.primary} onClick={()=>finish(false)}>Registrar patrón ajustado</button><button type="button" onClick={()=>finish(true)}>Ninguno encaja</button></div></>:<button type="button" className={styles.primary} disabled={assessments.some(a=>a.candidateId===candidateId)} onClick={rate}>{assessments.some(a=>a.candidateId===candidateId)?'Parecido registrado':'Registrar parecido'}</button>}
      </FHSurface>
      <button type="button" onClick={restart}>Descartar y empezar otra descripción</button>
    </>}
    <p role="status">{message}</p>
    <FHSurface className={styles.panel}><h3>Método y límites</h3><p className={styles.note}>Versión {ATLAS_VERSION}. Registros solo en memoria; exporta la ficha para adjuntarla al diario existente de ATENEA. No se envía información a QRI, no se interpreta la causa de una experiencia y no se recomienda ninguna frecuencia como tratamiento.</p><p><a className={styles.toneLink} href="https://heart.qri.org/retreats/2026-tepoz/andres-gomez-emilsson/stimulus-grid-post.html" target="_blank" rel="noreferrer">QRI · catálogo de estímulos y fenomenología dinámica</a></p></FHSurface>
  </div>;
}

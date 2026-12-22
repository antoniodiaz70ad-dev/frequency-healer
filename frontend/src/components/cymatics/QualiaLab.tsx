'use client';
import { useState, useEffect, type ReactNode } from 'react';
import { FHPageHeader, FHPageShell, FHSurface } from '@/components/ui/FHLayout';
import {
  CONDITIONS, COUNT, DEFAULT_CONFIG, N, QUALIA_VERSION, comparisonPlan, exportQualiaSession,
  mathematicalSnapshot, simulateQualia, summarizeTrials, trialConfig, validateRatings,
  type QualiaConfig, type QualiaResult, type Ratings, type Trial, type TrialRecord,
} from '@/lib/cymatics/qualia';
import styles from './qualia.module.css';

const neutral=():Ratings=>({clarity:5,valence:0,activation:5});
const color=(a:number)=>'hsl('+Math.round(a*180/Math.PI)+' 48% 52%)';
const fmt=(n:number|null)=>n===null?'—':n.toFixed(2);
function PhaseView({result,metrics=true}:{result:QualiaResult;metrics?:boolean}){
  return <>
    {metrics&&<div className={styles.metrics}>
      <div className={styles.metric}><span>Orden global</span><output aria-label="Orden global">{result.order.toFixed(3)}</output><span>0 dispersión · 1 alineación</span></div>
      <div className={styles.metric}><span>Afinidad local</span><output aria-label="Afinidad local">{result.localAffinity.toFixed(3)}</output><span>0 oposición · 1 alineación</span></div>
    </div>}
    <div className={styles.visuals}>
      <figure className={styles.figure}><svg role="img" aria-label="Campo simulado de 144 fases" viewBox="0 0 144 144">
        {result.phases.map((phase,i)=><rect key={i} x={i%N*12+1} y={Math.floor(i/N)*12+1} width="10" height="10" rx="1" fill={color(phase)}/>)}
      </svg><figcaption>Campo de fase 12 × 12</figcaption></figure>
      <figure className={styles.figure}><svg role="img" aria-label="Círculo simulado de fases" viewBox="0 0 144 144">
        <circle cx="72" cy="72" r="58" fill="none" stroke="#60717b"/>
        <path d="M8 72h128M72 8v128" stroke="#35434c" strokeWidth=".6"/>
        {result.phases.map((p,i)=><circle key={i} cx={72+58*Math.cos(p)} cy={72+58*Math.sin(p)} r="1.6" fill={color(p)} opacity=".72"/>)}
        <line x1="72" y1="72" x2={72+58*result.meanX} y2={72+58*result.meanY} stroke="#f7e2b9" strokeWidth="2"/>
      </svg><figcaption>Distribución y vector medio</figcaption></figure>
    </div>
    <p className={styles.note}>Color = fase matemática, no longitud de onda óptica. La imagen es estática; no induce ni mide sincronía neuronal.</p>
  </>;
}
function RatingFields({value,onChange,label}:{value:Ratings;onChange:(v:Ratings)=>void;label:string}){
  return <fieldset className={styles.ratings}><legend>{label}</legend>
    <label>Claridad · {value.clarity}<input aria-label={label+' claridad'} type="range" min={0} max={10} step={1} value={value.clarity} onChange={e=>onChange({...value,clarity:Number(e.currentTarget.value)})}/></label>
    <label>Valencia · {value.valence}<input aria-label={label+' valencia'} type="range" min={-5} max={5} step={1} value={value.valence} onChange={e=>onChange({...value,valence:Number(e.currentTarget.value)})}/></label>
    <label>Activación · {value.activation}<input aria-label={label+' activación'} type="range" min={0} max={10} step={1} value={value.activation} onChange={e=>onChange({...value,activation:Number(e.currentTarget.value)})}/></label>
  </fieldset>;
}
type Session={id:string;seed:number;plan:Trial[]};
type ActiveTrial={trial:Trial;startedAt:string;startMs:number;before:Ratings;expectation:string;intention:string;result:QualiaResult|null; observedUntil?:string; elapsedMs?:number};
function downloadJSON(value:unknown,id:string){
  const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='atenea-qualia-'+id+'.json';a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export default function QualiaLab({navigation}:{navigation:ReactNode}){
  const [mode,setMode]=useState<'explore'|'compare'>('explore');
  const [config,setConfig]=useState<QualiaConfig>({...DEFAULT_CONFIG});
  const [result,setResult]=useState(()=>simulateQualia(DEFAULT_CONFIG));
  const [session,setSession]=useState<Session|null>(null);
  const [records,setRecords]=useState<TrialRecord[]>([]);
  const [active,setActive]=useState<ActiveTrial|null>(null);
  const [before,setBefore]=useState(neutral),[after,setAfter]=useState(neutral);
  const [expectation,setExpectation]=useState(''),[intention,setIntention]=useState('');
  const [observation,setObservation]=useState(''),[interpretation,setInterpretation]=useState(''),[action,setAction]=useState(''),[outcome,setOutcome]=useState('');
  const [message,setMessage]=useState(''),[exportRequested,setExportRequested]=useState(false),[revealed,setRevealed]=useState(false);
  const stale=JSON.stringify(config)!==JSON.stringify(result.config);
  const complete=!!session&&records.length===session.plan.length;
  const dirty=!!active||records.length>0&&!exportRequested;
  useEffect(()=>{
    if(!dirty)return;
    const handler=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};
    window.addEventListener('beforeunload',handler);return()=>window.removeEventListener('beforeunload',handler);
  },[dirty]);
  function preset(coupling:number,topology:QualiaConfig['topology']){
    const next={...DEFAULT_CONFIG,seed:config.seed,coupling,topology};
    try{const computed=simulateQualia(next);setConfig(next);setResult(computed);setMessage('Patrón calculado.');}catch(e){setMessage((e as Error).message);}
  }
  function calculate(){try{setResult(simulateQualia(config));setMessage('Patrón calculado.');}catch(e){setMessage((e as Error).message);}}
  function begin(){
    if(dirty&&!window.confirm('¿Descartar la comparación no exportada?'))return;
    const bytes=crypto.getRandomValues(new Uint32Array(1)),seed=1+bytes[0]%999999;
    setSession({id:crypto.randomUUID(),seed,plan:comparisonPlan(seed)});setRecords([]);setActive(null);setRevealed(false);setExportRequested(false);
    setBefore(neutral());setAfter(neutral());setExpectation('');setIntention('');setObservation('');setInterpretation('');setAction('');setOutcome('');setMessage('');
  }
  function startTrial(){
    if(!session||complete||active||revealed)return;
    const trial=session.plan[records.length],c=trialConfig(trial);
    setActive({trial,startedAt:new Date().toISOString(),startMs:performance.now(),before:validateRatings(before),expectation,intention,result:c?simulateQualia(c):null});
    setAfter({...before});setObservation('');setInterpretation('');setAction('');setOutcome('');setExportRequested(false);setMessage('');
  }
  function endExposure(){
    if(!active||active.observedUntil)return;
    setActive({...active,observedUntil:new Date().toISOString(),elapsedMs:Math.max(0,Math.round(performance.now()-active.startMs))});
  }
  function finishTrial(){
    if(!active||!active.observedUntil||active.elapsedMs===undefined)return;
    const record:TrialRecord={trial:active.trial,startedAt:active.startedAt,endedAt:active.observedUntil,elapsedMs:active.elapsedMs,before:active.before,after:validateRatings(after),expectation:active.expectation,intention:active.intention,observation,interpretation,action,outcome,result:mathematicalSnapshot(active.result)};
    setRecords(prev=>[...prev,record]);setActive(null);setBefore(neutral());setExpectation('');setIntention('');setMessage('Observación registrada en esta sesión.');setExportRequested(false);
  }
  function exportSession(){
    if(!session||!records.length||active||!revealed)return;
    try{downloadJSON(exportQualiaSession(session.id,session.seed,records,new Date().toISOString()),session.id);setExportRequested(true);setMessage('Se solicitó la descarga. Comprueba que el archivo se guardó; no se envió a ATENEA.');}
    catch(e){setMessage((e as Error).message);}
  }
  const protectNavigation=dirty&&Boolean(navigation);
  function goMode(next:'explore'|'compare'){setMode(next);setMessage('');}
  return <FHPageShell width="wide" className={styles.lab}>
    <FHPageHeader eyebrow="EXPERIMENTO · QUALIA" title="Qualia Lab" description="Investiga cómo el acoplamiento organiza fases y compara tus observaciones. Sin audio, destellos ni afirmaciones clínicas."/>
    {protectNavigation?<div className={styles.alert}>Conserva la comparación en curso en esta área. Exporta antes de cambiar de laboratorio; no hay guardado automático.</div>:navigation}
    <div className={styles.actions}><button type="button" aria-pressed={mode==='explore'} disabled={!!active} onClick={()=>goMode('explore')}>Explorar osciladores</button><button type="button" aria-pressed={mode==='compare'} onClick={()=>goMode('compare')}>Comparar condiciones</button></div>
    {mode==='explore'?<div className={styles.grid}>
      <FHSurface className={styles.panel}><h2>Parámetros del modelo</h2><p className={styles.note}>{COUNT} osciladores de Kuramoto · unidades simuladas.</p>
        <div className={styles.actions}><button type="button" onClick={()=>preset(0,'global')}>Independientes</button><button type="button" onClick={()=>preset(2,'local')}>Vecindad</button><button type="button" onClick={()=>preset(3,'global')}>Acoplados</button></div>
        <label>Conectividad<select value={config.topology} onChange={e=>setConfig({...config,topology:e.currentTarget.value as QualiaConfig['topology']})}><option value="global">Global · todos con todos</option><option value="local">Local · cuatro vecinos periódicos</option></select></label>
        <label>Acoplamiento K · {config.coupling.toFixed(1)}<input aria-label="Acoplamiento K" type="range" min={-2} max={4} step={.1} value={config.coupling} onChange={e=>setConfig({...config,coupling:Number(e.currentTarget.value)})}/></label>
        <label>Dispersión de frecuencias · {config.spread.toFixed(2)}<input aria-label="Dispersión de frecuencias" type="range" min={0} max={2} step={.05} value={config.spread} onChange={e=>setConfig({...config,spread:Number(e.currentTarget.value)})}/></label>
        <label>Semilla reproducible<input type="number" min={1} max={999999} step={1} value={config.seed} onChange={e=>setConfig({...config,seed:Number(e.currentTarget.value)})}/></label>
        <label>Pasos de integración · {config.steps}<input aria-label="Pasos de integración" type="range" min={0} max={800} step={20} value={config.steps} onChange={e=>setConfig({...config,steps:Number(e.currentTarget.value)})}/></label>
        <div className={styles.actions}><button type="button" className={styles.primary} onClick={calculate}>Calcular patrón</button><button type="button" onClick={()=>{setConfig({...DEFAULT_CONFIG});setResult(simulateQualia(DEFAULT_CONFIG));setMessage('Restaurado.');}}>Restaurar</button></div>
        <p role="status">{stale?'Parámetros pendientes: la imagen corresponde al último cálculo.':message}</p>
      </FHSurface>
      <FHSurface className={styles.panel}><h2>Geometría emergente</h2><PhaseView result={result}/><p className={styles.note}>El orden global representa la longitud del vector medio de las fases; la afinidad local resume la similitud entre vecinos. Son métricas del modelo, no puntuaciones personales.</p></FHSurface>
    </div>:<div className={styles.stack}>
      <FHSurface className={styles.panel}><h2>Comparación personal</h2><p>Seis observaciones: dos bloques con reposo, patrón independiente y patrón acoplado en orden aleatorio. Registra antes de ver y mantiene una exposición de aproximadamente 60 segundos. Los nombres se ocultan hasta revisar y exportar, pero las imágenes son distinguibles: no es un ensayo ciego.</p>
        {!session?<button type="button" className={styles.primary} onClick={begin}>Preparar comparación</button>:<>
        <p><strong>{records.length} de {session.plan.length} observaciones registradas</strong></p>
        {!complete&&!revealed&&!active&&<>
          <h3>Antes de observar · {records.length+1} de 6</h3><RatingFields label="Antes" value={before} onChange={setBefore}/>
          <label>Predicción previa<textarea maxLength={1000} value={expectation} onChange={e=>setExpectation(e.currentTarget.value)}/></label>
          <label>Intención y resultado observable<textarea maxLength={1000} value={intention} onChange={e=>setIntention(e.currentTarget.value)}/></label>
          <button type="button" className={styles.primary} onClick={startTrial}>Mostrar condición</button>
        </>}
        {active&&<>
          <h3>Observación {records.length+1} de 6</h3><p>Observa a tu ritmo durante aproximadamente un minuto. Puedes terminar antes; se registrará el tiempo transcurrido.</p>
          {!active.observedUntil?<>{active.result?<PhaseView result={active.result} metrics={false}/>:<div className={styles.rest}>Reposo sin patrón. Mira otro punto cómodo de la habitación.</div>}<div className={styles.actions}><button type="button" className={styles.primary} onClick={endExposure}>Finalizar exposición</button><button type="button" onClick={()=>{setActive(null);setMessage('Observación descartada.');}}>Descartar observación</button></div></>:<>
          <p>Exposición finalizada · {Math.round((active.elapsedMs??0)/1000)} s. Anota lo observado.</p><RatingFields label="Después" value={after} onChange={setAfter}/>
          <div className={styles.fields}>
            <label>Observación sensorial<textarea maxLength={2000} value={observation} onChange={e=>setObservation(e.currentTarget.value)}/></label>
            <label>Interpretación o hipótesis<textarea maxLength={2000} value={interpretation} onChange={e=>setInterpretation(e.currentTarget.value)}/></label>
            <label>Acción realizada o prevista<textarea maxLength={1000} value={action} onChange={e=>setAction(e.currentTarget.value)}/></label>
            <label>Resultado verificable o pendiente<textarea maxLength={2000} value={outcome} onChange={e=>setOutcome(e.currentTarget.value)}/></label>
          </div>
          <div className={styles.actions}><button type="button" className={styles.primary} onClick={finishTrial}>Registrar observación</button><button type="button" onClick={()=>{setActive(null);setMessage('Observación descartada.');}}>Descartar observación</button></div></>}
        </>}
        {!active&&records.length>0&&<div className={styles.actions}><button type="button" onClick={()=>{if(complete||window.confirm('Revelar las condiciones cierra la comparación actual. ¿Continuar?'))setRevealed(true);}} disabled={revealed}>Revelar y revisar</button><button type="button" disabled={!revealed} onClick={exportSession}>Exportar ficha JSON</button></div>}
        {revealed&&<><h3>Resumen descriptivo</h3><div className={styles.table}><table><thead><tr><th>Condición</th><th>n</th><th>Δ claridad</th><th>Δ valencia</th><th>Segundos medios</th></tr></thead><tbody>{summarizeTrials(records).map(r=><tr key={r.condition}><td>{CONDITIONS[r.condition]}</td><td>{r.n}</td><td>{fmt(r.meanClarityChange)}</td><td>{fmt(r.meanValenceChange)}</td><td>{fmt(r.meanDurationMs===null?null:r.meanDurationMs/1000)}</td></tr>)}</tbody></table></div><p className={styles.note}>Un patrón que coincida con mayor claridad no demuestra causalidad. Considera expectativas, cansancio, duración y orden.</p></>}
        {!active&&<button type="button" onClick={begin}>Nueva comparación</button>}
        <p className={styles.note}>Registros temporales; descarga la ficha antes de salir. No se guarda otra bitácora permanente. Puedes adjuntar el JSON a tu diario existente.</p>
        <p role="status">{message}</p>
        </>}
      </FHSurface>
    </div>}
    <FHSurface className={styles.panel}><h2>Marco de investigación y límites</h2><p>Modelo original de fase basado en la idea de osciladores acoplados. La sincronización visual no equivale a sincronización cerebral; no convierte Hz acústicos en color ni prueba influencia de la intención sobre objetos externos.</p>
      <details className={styles.sources}><summary>Fuentes y siguientes experimentos</summary><ul><li><a href="https://qri.org/blog/coupling-kernels-consciousness" target="_blank" rel="noreferrer">QRI: mecanismos de acoplamiento (hipótesis)</a></li><li><a href="https://heart.qri.org/retreats/2026-tepoz/andres-gomez-emilsson/retreat-report.html" target="_blank" rel="noreferrer">QRI: informe exploratorio Tepoztlán 2026</a></li><li><a href="https://doi.org/10.1038/s41586-023-06098-1" target="_blank" rel="noreferrer">Pang et al. (2023): geometría y actividad cerebral</a></li></ul><p>Versión del motor: {QUALIA_VERSION}. Sin conexión a servicios externos salvo enlaces voluntarios. Sin audio ni animación automática.</p></details>
    </FHSurface>
  </FHPageShell>;
}

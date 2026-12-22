'use client';
import { useState, useEffect, useRef, useCallback, type ReactNode } from 'react';
import { FHPageHeader, FHPageShell, FHSurface } from '@/components/ui/FHLayout';
import {
  CONDITIONS, COUNT, DEFAULT_CONFIG, N, QUALIA_VERSION, comparisonPlan, createQualiaStepper, exportQualiaSession,
  mathematicalSnapshot, qualiaDiagnosticWav, simulateQualia, summarizeTrials, trialConfig, validateRatings,
  type QualiaConfig, type QualiaResult, type Ratings, type Trial, type TrialRecord,
} from '@/lib/cymatics/qualia';
import styles from './qualia.module.css';
import QualiaAtlas from './QualiaAtlas';

const neutral=():Ratings=>({clarity:5,valence:0,activation:5});
const color=(a:number)=>'hsl('+Math.round(a*180/Math.PI)+' 48% 52%)';
const fmt=(n:number|null)=>n===null?'—':n.toFixed(2);
function PhaseView({result,metrics=true,moving=false}:{result:QualiaResult;metrics?:boolean;moving?:boolean}){
  return <>
    {metrics&&<div className={styles.metrics}>
      <div className={styles.metric}><span>Orden global</span><output aria-label="Orden global" aria-live="off">{result.order.toFixed(3)}</output><span>0 dispersión · 1 alineación</span></div>
      <div className={styles.metric}><span>Afinidad local</span><output aria-label="Afinidad local" aria-live="off">{result.localAffinity.toFixed(3)}</output><span>0 oposición · 1 alineación</span></div>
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
    <p className={styles.note}>Color = fase matemática, no longitud de onda óptica. {moving?'Evolución simulada de las fases.':'Imagen estática.'} No mide sincronía neuronal.</p>
  </>;
}

type ToneGraph={context:AudioContext;oscillator:OscillatorNode;gain:GainNode};
function disposeTone(graph:ToneGraph|null){
  if(!graph)return;
  try{graph.oscillator.stop();}catch{/* May already have ended. */}
  graph.oscillator.disconnect();graph.gain.disconnect();
  if(graph.context.state!=='closed')void graph.context.close().catch(()=>undefined);
}
function TonePanel({order}:{order:number}){
  const [frequency,setFrequency]=useState(528),[level,setLevel]=useState(8);
  const [mapping,setMapping]=useState<'fixed'|'order'>('fixed');
  const [state,setState]=useState<'off'|'starting'|'on'|'native'>('off'),[error,setError]=useState('');
  const graph=useRef<ToneGraph|null>(null),native=useRef<HTMLAudioElement|null>(null),nativeUrl=useRef<string|null>(null),nativePlayer=useRef<HTMLAudioElement|null>(null);
  const gainValue=level/100*(mapping==='order'?.2+.8*order:1);
  const releaseNative=useCallback(()=>{
    const player=nativePlayer.current,url=nativeUrl.current;nativeUrl.current=null;nativePlayer.current=null;
    if(player&&url){player.pause();player.removeAttribute('src');player.load();}
    if(url)URL.revokeObjectURL(url);
  },[]);
  const stop=useCallback(()=>{
    const current=graph.current;graph.current=null;disposeTone(current);releaseNative();setState('off');
  },[releaseNative]);
  useEffect(()=>{
    const hide=()=>{if(document.hidden)stop();};
    document.addEventListener('visibilitychange',hide);
    window.addEventListener('pagehide',stop);
    return()=>{document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',stop);const current=graph.current;graph.current=null;disposeTone(current);releaseNative();};
  },[stop,releaseNative]);
  useEffect(()=>{
    const current=graph.current;
    if(!current||state!=='on')return;
    current.oscillator.frequency.setTargetAtTime(frequency,current.context.currentTime,.04);
    current.gain.gain.setTargetAtTime(gainValue,current.context.currentTime,.05);
  },[frequency,gainValue,state]);
  async function start(){
    if(graph.current||nativeUrl.current)return;
    setError('');setState('starting');
    let context:AudioContext|undefined,attempt:ToneGraph|undefined;
    try{
      const AudioCtor=window.AudioContext??(window as Window&{webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
      if(!AudioCtor)throw new Error('Audio no disponible en este navegador.');
      context=new AudioCtor();
      const oscillator=context.createOscillator(),gain=context.createGain();
      oscillator.type='sine';oscillator.frequency.setValueAtTime(frequency,context.currentTime);
      gain.gain.setValueAtTime(0,context.currentTime);
      oscillator.connect(gain);gain.connect(context.destination);
      const current={context,oscillator,gain};attempt=current;graph.current=current;
      oscillator.onended=()=>{if(graph.current===current)stop();};
      // Unlock and schedule within the trusted tap, including older Safari.
      oscillator.start();oscillator.stop(context.currentTime+60);
      let timeout:number|undefined;
      try{
        await Promise.race([context.resume(),new Promise<never>((_,reject)=>{timeout=window.setTimeout(()=>reject(new Error('El navegador no activó el audio. Prueba el altavoz alternativo.')),4000);})]);
      }finally{if(timeout!==undefined)window.clearTimeout(timeout);}
      if(graph.current!==current)return;
      if(context.state!=='running')throw new Error('El audio no se pudo activar. Prueba el altavoz alternativo.');
      gain.gain.setTargetAtTime(gainValue,context.currentTime,.05);
      context.onstatechange=()=>{if(graph.current===current&&context?.state!=='running'){stop();setError('El dispositivo interrumpió el audio. Vuelve a reproducirlo o prueba el WAV.');}};
      setState('on');
    }catch(e){
      if(attempt&&graph.current!==attempt)return;
      const current=graph.current;
      if(current?.context===context){graph.current=null;disposeTone(current);}
      else if(context&&context.state!=='closed')void context.close().catch(()=>undefined);
      setState('off');setError(e instanceof Error?e.message:'No se pudo iniciar el sonido.');
    }
  }
  async function startNative(){
    const player=native.current;if(!player||graph.current||nativeUrl.current)return;
    setError('');setState('starting');
    let url:string|undefined;
    try{
      url=URL.createObjectURL(new Blob([qualiaDiagnosticWav(frequency)],{type:'audio/wav'}));
      nativeUrl.current=url;nativePlayer.current=player;player.src=url;player.muted=false;
      let timeout:number|undefined;
      try{
        await Promise.race([player.play(),new Promise<never>((_,reject)=>{timeout=window.setTimeout(()=>reject(new Error('La reproducción WAV no se activó. Abre el enlace en Safari.')),5000);})]);
      }finally{if(timeout!==undefined)window.clearTimeout(timeout);}
      if(nativeUrl.current===url)setState('native');
    }catch(e){
      if(url&&nativeUrl.current!==url)return;
      releaseNative();setState('off');setError(e instanceof Error?e.message:'No se pudo reproducir la prueba WAV.');
    }
  }
  const path=Array.from({length:181},(_,i)=> {
    const y=50-38*(gainValue/.2)*Math.sin(2*Math.PI*frequency*(i/180)*.01);
    return (i===0?'M':'L')+(8+i*1.6).toFixed(1)+' '+y.toFixed(2);
  }).join(' ');
  return <section id="qualia-tone" className={styles.tone}>
    <h3>Onda y sonido</h3>
    <p className={styles.note}>Tono sinusoidal generado localmente; cambia los Hz y observa la onda de 10 ms. El modo orden convierte la métrica simulada en volumen, no en una frecuencia cerebral.</p>
    <figure className={styles.figure}><svg role="img" aria-label="Forma de onda sonora calculada" viewBox="0 0 304 100">
      <path d="M8 50H296 M8 12V88 M152 12V88 M296 12V88" stroke="#35434c" strokeDasharray="3 5" fill="none"/>
      <path d={path} stroke="#8be4d7" strokeWidth="2" fill="none"/>
      <text x="8" y="96" fontSize="9" fill="#a1b2be">0 ms</text><text x="269" y="96" fontSize="9" fill="#a1b2be">10 ms</text>
    </svg><figcaption>Señal teórica · {frequency} Hz · no es medición de micrófono.</figcaption></figure>
    <div className={styles.actions}>{[220,432,528,639,852].map(hz=><button type="button" key={hz} aria-pressed={frequency===hz} onClick={()=>setFrequency(hz)}>{hz} Hz</button>)}</div>
    <label>Frecuencia audible · {frequency} Hz<input aria-label="Frecuencia audible" type="range" min={110} max={1000} step={1} value={frequency} onChange={e=>setFrequency(Number(e.currentTarget.value))}/></label>
    <label>Volumen digital · {level}%<input aria-label="Volumen digital" type="range" min={0} max={20} step={1} value={level} onChange={e=>setLevel(Number(e.currentTarget.value))}/></label>
    <label>Sonificación<select aria-label="Sonificación" value={mapping} onChange={e=>setMapping(e.currentTarget.value as 'fixed'|'order')}><option value="fixed">Tono fijo</option><option value="order">Orden global → volumen</option></select></label>
    <div className={styles.actions}><button type="button" className={styles.primary} disabled={state!=='off'} onClick={start}>Reproducir sonido</button><button type="button" disabled={state==='off'} onClick={stop}>Detener sonido</button></div>
    <audio ref={native} preload="none" aria-label="Prueba WAV de altavoz" data-testid="qualia-native-audio" onEnded={()=>{if(nativeUrl.current)stop();}} onError={()=>{if(nativeUrl.current){stop();setError('No se pudo reproducir el WAV en este navegador.');}}}/>
    <button type="button" disabled={state!=='off'} onClick={startNative}>Probar altavoz (WAV · 3 s)</button>
    <p role="status">{error|| (state==='on'?'Motor de audio activo · máximo 60 s':state==='native'?'Reproduciendo WAV de prueba · 3 s':state==='starting'?'Activando sonido…':'Sonido apagado')}</p>
    <p className={styles.note}>Si el motor está activo pero no lo escuchas, detén el sonido y prueba el WAV. Usa el volumen multimedia del dispositivo, revisa la salida Bluetooth y prueba en Safari si estás en la vista interna de otra app. La reproducción WAV no utiliza la sonificación del orden.</p>
    <p className={styles.note}>Empieza con el volumen bajo de tu dispositivo. El nivel digital no mide decibelios. El sonido se detiene al salir o poner la página en segundo plano.</p>
  </section>;
}
function PhaseExplorer({result}:{result:QualiaResult}){
  const [frame,setFrame]=useState<QualiaResult|null>(null);
  const [running,setRunning]=useState(false),[speed,setSpeed]=useState(1);
  const stepper=useRef<ReturnType<typeof createQualiaStepper>|null>(null);
  const display=frame??result,limit=result.config.steps;
  useEffect(()=>{
    if(!running)return;
    const timer=window.setInterval(()=>{
      const current=stepper.current;if(!current)return;
      const next=current.advance(2*speed);
      setFrame(next);
      if(next.config.steps>=limit)setRunning(false);
    },50);
    const hide=()=>{if(document.hidden)setRunning(false);};
    document.addEventListener('visibilitychange',hide);
    return()=>{window.clearInterval(timer);document.removeEventListener('visibilitychange',hide);};
  },[running,speed,limit]);
  function play(){
    if(!stepper.current||!frame||frame.config.steps>=limit){
      stepper.current=createQualiaStepper(result.config);setFrame(stepper.current.snapshot());
    }
    setRunning(true);
  }
  function reset(){setRunning(false);stepper.current=null;setFrame(null);}
  const projected=display.phases.slice(0,N).map((p,i)=>(i===0?'M':'L')+(8+i*288/(N-1)).toFixed(2)+' '+(50-36*Math.sin(p)).toFixed(2)).join(' ');
  return <>
    <h2>Geometría emergente en movimiento</h2><a className={styles.toneLink} href="#qualia-tone">Ir a onda y sonido ↓</a>
    <div className={styles.actions}>
      <button type="button" className={styles.primary} disabled={running||limit===0} onClick={play}>{frame&&frame.config.steps<limit?'Continuar movimiento':'Animar desde el inicio'}</button>
      <button type="button" disabled={!running} onClick={()=>setRunning(false)}>Pausar movimiento</button>
      <button type="button" disabled={!frame} onClick={reset}>Ver resultado fijo</button>
    </div>
    <label>Velocidad del modelo<select aria-label="Velocidad del modelo" value={speed} onChange={e=>setSpeed(Number(e.currentTarget.value))}><option value={.5}>0,5×</option><option value={1}>1×</option><option value={2}>2×</option></select></label>
    <div className={styles.progress}><progress aria-label="Avance de simulación" max={Math.max(1,limit)} value={display.config.steps}/><span data-testid="qualia-step">{display.config.steps} / {limit} pasos</span></div>
    <PhaseView result={display} moving={!!frame}/>
    <figure className={styles.figure}><svg role="img" aria-label="Proyección espacial de fase" viewBox="0 0 304 100">
      <path d="M8 50H296" stroke="#35434c" strokeDasharray="3 5"/>
      <path d={projected} stroke="#f7d5a0" strokeWidth="2.5" fill="none" strokeLinejoin="round"/>
      {display.phases.slice(0,N).map((p,i)=><circle key={i} cx={8+i*288/(N-1)} cy={50-36*Math.sin(p)} r="3" fill={color(p)}/>)}
    </svg><figcaption>Proyección senoidal de las 12 fases de la primera fila. Eje horizontal: posición, no tiempo ni Hz.</figcaption></figure>
    <p className={styles.note}>Cada paso integra el mismo modelo de Kuramoto; el orden global y la afinidad local se recalculan. El movimiento requiere pulsar Animar y termina al alcanzar los pasos elegidos.</p>
    <TonePanel order={display.order}/>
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
  const [mode,setMode]=useState<'explore'|'compare'|'atlas'>('explore');
  const [atlasDirty,setAtlasDirty]=useState(false);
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
  const comparisonDirty=!!active||records.length>0&&!exportRequested;
  const dirty=comparisonDirty||atlasDirty;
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
    if(comparisonDirty&&!window.confirm('¿Descartar la comparación no exportada?'))return;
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
  function goMode(next:'explore'|'compare'|'atlas'){if(atlasDirty&&next!=='atlas'||comparisonDirty&&next==='atlas')return;setMode(next);setMessage('');}
  return <FHPageShell width="wide" className={styles.lab}>
    <FHPageHeader eyebrow="EXPERIMENTO · QUALIA" title="Qualia Lab" description="Explora fases en movimiento y ondas audibles; compara tus observaciones en un modo independiente."/>
    {protectNavigation?<div className={styles.alert}>Conserva la ficha en curso en esta área. Exporta o descarta antes de cambiar de laboratorio; no hay guardado automático.</div>:navigation}
    <div className={styles.actions}><button type="button" aria-pressed={mode==='explore'} disabled={!!active||atlasDirty} onClick={()=>goMode('explore')}>Explorar osciladores</button><button type="button" aria-pressed={mode==='compare'} disabled={atlasDirty} onClick={()=>goMode('compare')}>Comparar condiciones</button><button type="button" aria-pressed={mode==='atlas'} disabled={comparisonDirty} onClick={()=>goMode('atlas')}>Atlas personal</button></div>
    {mode==='atlas'?<QualiaAtlas onDirty={setAtlasDirty}/>:mode==='explore'?<><div className={styles.actions}><button type="button" onClick={()=>preset(0,'global')}>Independientes</button><button type="button" onClick={()=>preset(2,'local')}>Vecindad</button><button type="button" onClick={()=>preset(3,'global')}>Acoplados</button></div><div className={styles.grid}>
      <FHSurface className={styles.panel}><h2>Parámetros del modelo</h2><p className={styles.note}>{COUNT} osciladores de Kuramoto · unidades simuladas.</p>
        
        <label>Conectividad<select value={config.topology} onChange={e=>setConfig({...config,topology:e.currentTarget.value as QualiaConfig['topology']})}><option value="global">Global · todos con todos</option><option value="local">Local · cuatro vecinos periódicos</option></select></label>
        <label>Acoplamiento K · {config.coupling.toFixed(1)}<input aria-label="Acoplamiento K" type="range" min={-2} max={4} step={.1} value={config.coupling} onChange={e=>setConfig({...config,coupling:Number(e.currentTarget.value)})}/></label>
        <label>Dispersión de frecuencias · {config.spread.toFixed(2)}<input aria-label="Dispersión de frecuencias" type="range" min={0} max={2} step={.05} value={config.spread} onChange={e=>setConfig({...config,spread:Number(e.currentTarget.value)})}/></label>
        <label>Semilla reproducible<input type="number" min={1} max={999999} step={1} value={config.seed} onChange={e=>setConfig({...config,seed:Number(e.currentTarget.value)})}/></label>
        <label>Pasos de integración · {config.steps}<input aria-label="Pasos de integración" type="range" min={0} max={800} step={20} value={config.steps} onChange={e=>setConfig({...config,steps:Number(e.currentTarget.value)})}/></label>
        <div className={styles.actions}><button type="button" className={styles.primary} onClick={calculate}>Calcular patrón</button><button type="button" onClick={()=>{setConfig({...DEFAULT_CONFIG});setResult(simulateQualia(DEFAULT_CONFIG));setMessage('Restaurado.');}}>Restaurar</button></div>
        <p role="status">{stale?'Parámetros pendientes: la imagen corresponde al último cálculo.':message}</p>
      </FHSurface>
      <FHSurface className={styles.panel+' '+styles.visualPanel}><PhaseExplorer key={JSON.stringify(result.config)} result={result}/></FHSurface>
    </div></>:<div className={styles.stack}>
      <FHSurface className={styles.panel}><h2>Comparación personal</h2><p>Sin movimiento ni sonido. Seis observaciones: dos bloques con reposo, patrón independiente y patrón acoplado en orden aleatorio. Registra antes de ver y mantiene una exposición de aproximadamente 60 segundos. Los nombres se ocultan hasta revisar y exportar, pero las imágenes son distinguibles: no es un ensayo ciego.</p>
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
      <details className={styles.sources}><summary>Fuentes y siguientes experimentos</summary><ul><li><a href="https://qri.org/blog/coupling-kernels-consciousness" target="_blank" rel="noreferrer">QRI: mecanismos de acoplamiento (hipótesis)</a></li><li><a href="https://heart.qri.org/retreats/2026-tepoz/andres-gomez-emilsson/retreat-report.html" target="_blank" rel="noreferrer">QRI: informe exploratorio Tepoztlán 2026</a></li><li><a href="https://doi.org/10.1038/s41586-023-06098-1" target="_blank" rel="noreferrer">Pang et al. (2023): geometría y actividad cerebral</a></li></ul><p>Versión del motor: {QUALIA_VERSION}. Sin conexión a servicios externos salvo enlaces voluntarios. Movimiento opcional en exploración y atlas; audio solo en exploración. Comparación estática y silenciosa.</p></details>
    </FHSurface>
  </FHPageShell>;
}

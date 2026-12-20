'use client';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { FHPageHeader, FHPageShell, FHSurface } from '@/components/ui/FHLayout';
import {createInverseModel,INVERSE_HZ,INVERSE_PLATE,INVERSE_SOURCES,INVERSE_VERSION,octaveColor,type Diagonal} from '@/lib/cymatics/inverse';
import {DrawingLayer,Tone} from './DrawingLayer';
import {drawingMetric,fitDrawing,sampleDrawing,template,templates,type Drawing} from '@/lib/cymatics/inverse';
import styles from './geometry.module.css';

const PALETTES={azul:'#345b92',turquesa:'#249b95',verde:'#58925e',dorado:'#c39951',violeta:'#815ba8',rojo:'#b65753'} as const;
const FREQUENCIES=[33,66,99,333,432,528,639,666,852,963,999,1998];
const format=(r:number)=>r<1e-6?'≈ 0':r.toFixed(5);
type View='sand'|'waves'|'map';
type ComplexField=ReturnType<ReturnType<typeof createInverseModel>['complexField']>;
const motionQuery='(prefers-reduced-motion: reduce)';
function subscribeMotion(callback:()=>void){const m=window.matchMedia(motionQuery);m.addEventListener('change',callback);return ()=>m.removeEventListener('change',callback);}
const getMotion=()=>window.matchMedia(motionQuery).matches;
const serverMotion=()=>true;
function rgb(css:string){return css.startsWith('#')?[1,3,5].map(i=>parseInt(css.slice(i,i+2),16)):(css.match(/\d+/g)||['119','119','119']).map(Number);}
function Field({field,size,target,label,color,view='map',playing=false,restart=0}:{field:ComplexField;size:number;target:Diagonal|null;label:string;color:string;view?:View;playing?:boolean;restart?:number}){
  const ref=useRef<HTMLCanvasElement>(null);
  const saved=useRef<{field:ComplexField;restart:number;particles:{x:number;y:number}[];elapsed:number}|null>(null);
  useEffect(()=>{
    const canvas=ref.current,ctx=canvas?.getContext('2d');if(!canvas||!ctx)return;
    const w=canvas.width,small=document.createElement('canvas');small.width=small.height=size;
    const sc=small.getContext('2d');if(!sc)return;
    const img=sc.createImageData(size,size),tint=rgb(color),{real,imag,amplitudes}=field;
    let seed=12345;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    const particles=saved.current?.field===field&&saved.current.restart===restart?saved.current.particles:Array.from({length:680},()=>({x:random()*(size-3)+1,y:random()*(size-3)+1}));
    const clamp=(n:number)=>Math.max(0,Math.min(size-1,n));
    const sample=(x:number,y:number)=>amplitudes[Math.round(clamp(y))*size+Math.round(clamp(x))];
    let frame=0,last=-Infinity,elapsed=saved.current?.field===field&&saved.current.restart===restart?saved.current.elapsed:0,raf=0;
    function draw(){
      const c=Math.cos(elapsed*2*Math.PI*.32),s=Math.sin(elapsed*2*Math.PI*.32);
      for(let i=0;i<amplitudes.length;i++){
        const mag=Math.min(1,amplitudes[i]),u=real[i]*c-imag[i]*s;
        // Signed displacement is shown in slow motion; the static map uses phasor magnitude.
        const v=view==='map'?Math.sqrt(mag):view==='waves'?Math.max(0,Math.min(1,.28+.56*mag+.21*u)):Math.max(0,Math.min(1,.13+.62*mag+.12*u));
        for(let k=0;k<3;k++)img.data[i*4+k]=Math.round(12+(36+.64*tint[k])*v+65*v*v);
        img.data[i*4+3]=255;
      }
      sc!.putImageData(img,0,0);ctx!.drawImage(small,0,0,w,w);
      if(view==='sand'){
        for(const p of particles){
          if(playing&&frame>0){
            // Illustrative grains drift toward local minima of time-averaged amplitude.
            const dx=sample(p.x-1,p.y)-sample(p.x+1,p.y),dy=sample(p.x,p.y-1)-sample(p.x,p.y+1);
            const wander=.22*Math.exp(-elapsed/3);
            p.x=clamp(p.x+Math.max(-.6,Math.min(.6,dx*8))+(random()-.5)*wander);
            p.y=clamp(p.y+Math.max(-.6,Math.min(.6,dy*8))+(random()-.5)*wander);
          }
          ctx!.fillStyle='rgba(255,247,210,.85)';ctx!.fillRect(p.x*w/size,p.y*w/size,1.5,1.5);
        }
      }
      if(target){ctx!.strokeStyle='rgba(255,255,255,.58)';ctx!.setLineDash([5,5]);ctx!.lineWidth=1;ctx!.beginPath();ctx!.moveTo(0,target==='descending'?0:w);ctx!.lineTo(w,target==='descending'?w:0);ctx!.stroke();ctx!.setLineDash([]);}
      for(const [x,y] of INVERSE_SOURCES){ctx!.beginPath();ctx!.fillStyle='#fff';ctx!.arc(x*w,y*w,3.5,0,Math.PI*2);ctx!.fill();ctx!.strokeStyle='#101418';ctx!.stroke();}
      frame++;
    }
    draw();
    function tick(now:number){if(now-last>=40){elapsed+=last===-Infinity?0:Math.min(.08,(now-last)/1000);last=now;draw();}raf=requestAnimationFrame(tick);}
    if(playing&&view!=='map')raf=requestAnimationFrame(tick);
    return ()=>{cancelAnimationFrame(raf);saved.current={field,restart,particles,elapsed};};
  },[field,size,target,color,view,playing,restart]);
  return <canvas ref={ref} width={324} height={324} role="img" aria-label={label} style={{width:'100%',maxWidth:360,aspectRatio:'1',height:'auto',borderRadius:8,display:'block',margin:'auto'}}/>;
}
export default function InverseCymaticsLab({navigation}:{navigation:ReactNode}){
  const [hz,setHz]=useState(INVERSE_HZ),[amplitude,setAmplitude]=useState(1);
  const [view,setView]=useState<View>('sand'),[playing,setPlaying]=useState(true),[restart,setRestart]=useState(0);
  const reducedMotion=useSyncExternalStore(subscribeMotion,getMotion,serverMotion);
  const [motionOverride,setMotionOverride]=useState(false);
  const active=playing&&(!reducedMotion||motionOverride)&&view!=='map';
  const model=useMemo(()=>createInverseModel(hz,amplitude),[hz,amplitude]);
  const [target,setTarget]=useState<Diagonal>('ascending'),[phase,setPhase]=useState(90),[message,setMessage]=useState('');
  const [colorHz,setColorHz]=useState<number|null>(null),[colorMode,setColorMode]=useState<'octave'|'personal'|'neutral'>('octave'),[palette,setPalette]=useState<keyof typeof PALETTES>('turquesa');
  const [intention,setIntention]=useState(''),[action,setAction]=useState(''),[observation,setObservation]=useState(''),[interpretation,setInterpretation]=useState('');
  const refField=useMemo(()=>model.complexField(90),[model]),field=useMemo(()=>model.complexField(phase),[model,phase]);
  const [drawing,setDrawing]=useState(false),[editing,setEditing]=useState(false),[guide,setGuide]=useState(true);
  const [paths,setPaths]=useState<Drawing>([]);
  const samples=useMemo(()=>sampleDrawing(paths),[paths]);
  const metric=useMemo(()=>drawing&&samples.length?drawingMetric(samples,hz):null,[drawing,samples,hz]);
  const evaluate=(angle:number)=>drawing?metric?.(amplitude,angle)??null:model.residual(target,angle);
  const refResidual=evaluate(90),residual=evaluate(phase),mapping=octaveColor(colorHz??hz);
  function calculate(){
    if(!drawing){
      const best=model.optimize(target);setPhase(best.degrees);setMessage('Mejor fase del barrido: '+best.degrees+'°.');return;
    }
    if(!samples.length)return;
    const best=fitDrawing(samples,hz,amplitude,phase);
    setHz(best.hz);setPhase(best.degrees);setAmplitude(best.amplitude);setEditing(false);setGuide(false);
    setMessage('Ajuste calculado · residuo '+format(best.residual)+'. Muestra el trazo para comparar.');
  }
  const key='fh.inverse.contour.v1';
  function saveShape(){
    try{
      if(localStorage.getItem(key)&&!window.confirm('¿Reemplazar la figura guardada en este navegador?'))return;
      const snapshot=JSON.stringify({paths,hz,phase,amplitude,view,colorMode,palette,colorHz});
      if(snapshot.length>2000000){setMessage('El dibujo es demasiado grande para guardar. Exporta la ficha JSON.');return;}
      localStorage.setItem(key,snapshot);
      setMessage('Figura y ajustes guardados en este navegador.');
    }catch{setMessage('No se pudo guardar. Revisa el espacio y los permisos del navegador.');}
  }
  function restoreShape(){
    try{
      const raw=localStorage.getItem(key);
      if(!raw){setMessage('Todavía no hay una figura guardada en este navegador.');return;}
      if(raw.length>2000000)throw Error();
      const r=JSON.parse(raw);
      if(!Array.isArray(r.paths)||!r.paths.every(Array.isArray)||!sampleDrawing(r.paths).length||
        !Number.isFinite(r.hz)||r.hz<40||r.hz>500||!Number.isInteger(r.phase)||r.phase<0||r.phase>360||
        !Number.isFinite(r.amplitude)||r.amplitude<0||r.amplitude>2||
        !['sand','waves','map'].includes(r.view)||!['octave','personal','neutral'].includes(r.colorMode)||
        typeof r.palette!=='string'||!Object.hasOwn(PALETTES,r.palette)||(r.colorHz!==null&&!FREQUENCIES.includes(r.colorHz)))throw Error();
      if(paths.length&&!window.confirm('¿Reemplazar el trazo actual con la copia guardada?'))return;
      setPaths(r.paths);setHz(r.hz);setPhase(r.phase);setAmplitude(r.amplitude);setView(r.view);setColorMode(r.colorMode);
      setPalette(r.palette);setColorHz(r.colorHz);setEditing(false);setGuide(true);setMessage('Figura y ajustes recuperados.');
    }catch{setMessage('No se pudo leer la copia. Conservamos el trazo actual.');}
  }
  const color=colorMode==='octave'?mapping.css:colorMode==='personal'?PALETTES[palette]:'#777777';
  function exportRecord(){
    const record={version:INVERSE_VERSION,createdAt:new Date().toISOString(),simulated:true,model:INVERSE_PLATE,sources:INVERSE_SOURCES,frequencyHz:hz,relativeAmplitude:amplitude,view,target:drawing?'drawing':target,strokes:drawing?paths:undefined,phaseDegrees:phase,referenceResidual:refResidual,residual,color:{mode:colorMode,referenceHz:colorHz??hz,octaveMapping:colorMode==='octave'?mapping:null,palette:colorMode==='personal'?palette:null,displayCSS:color},intention,action,observation,interpretation};
    const url=URL.createObjectURL(new Blob([JSON.stringify(record,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='frequency-healer-cimatica-inversa.json';a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <FHPageShell width="wide" className={styles.lab}>
    <FHPageHeader eyebrow="SIMULACIÓN · DISEÑO INVERSO" title="Diseña el patrón" description="Explora cómo se organizan las ondas, los nodos y los granos al modificar la excitación. Sin audio automático."/>
    {navigation}
    <FHSurface className={styles.visual}>
      <div className={styles.heading}><h2>Patrón en vivo</h2>
        <button type="button" className={styles.drawAction} aria-pressed={drawing} onClick={()=>{
          setDrawing(!drawing);setEditing(!drawing);setGuide(true);setMessage('');
        }}>{drawing?'Volver a diagonales':'Dibujar mi figura'}</button>
      </div>
      {drawing&&<div className={styles.shapeTools}>
        {editing&&<>
          <select aria-label="Añadir figura" value="" onChange={e=>{
            if(!e.target.value)return;
            const lines=template(e.target.value);setPaths([...paths,...lines]);setMessage('');
          }}><option value="">Añadir figura…</option>{templates.map(name=><option key={name}>{name}</option>)}</select>
          <button type="button" disabled={!paths.length} onClick={()=>{setPaths(paths.slice(0,-1));setMessage('');}}>Deshacer</button>
          <button type="button" disabled={!paths.length} onClick={()=>{setPaths([]);setMessage('');}}>Limpiar trazo</button>
          <small>Dibuja con el dedo o elige una figura. Puedes combinar varios trazos.</small>
        </>}
        {!editing&&<>
          <button type="button" onClick={()=>{setEditing(true);setGuide(true);setMessage('');}}>Editar figura</button>
          <button type="button" aria-pressed={guide} onClick={()=>setGuide(!guide)}>{guide?'Ocultar trazo':'Mostrar trazo'}</button>
        </>}
      </div>}
      <div style={{display:'flex',flexWrap:'wrap',gap:8,alignItems:'center',justifyContent:'space-between'}}><h3>Candidato · {phase}°</h3><output>{hz.toFixed(2)} Hz</output></div>
      <div className={styles.drawingStage}>
      <Field field={field} size={model.size} target={drawing?null:target} label="Patrón cimático interactivo" color={color} view={view} playing={active&&!editing} restart={restart}/>
      {drawing&&guide&&<DrawingLayer editing={editing} paths={paths} onStroke={line=>{setPaths([...paths,line]);setMessage('');}}/>}
      </div>
      {drawing&&<>
        <button type="button" className={styles.fitAction} disabled={!samples.length} onClick={calculate}>Calcular para mi figura</button>
        <p className={styles.note}>Dos fuentes virtuales pueden aproximar parte del contorno. El trazo blanco es la guía.</p>
      </>}
      <div role="status" className={styles.feedback}>{message}</div>
      <div className={styles.shapeTools}><Tone hz={hz} key={hz}/>
        {drawing&&<><button type="button" onClick={saveShape} disabled={!samples.length}>Guardar figura</button>
          <button type="button" onClick={restoreShape}>Recuperar figura</button></>}
      </div>
      <small>Volumen bajo. La fase y la amplitud solo modifican la simulación.</small>
      {drawing&&<details><summary>Copia en este navegador</summary>
        <p>Se guarda una figura con sus ajustes, sin las notas de la ficha.</p>
        <button type="button" onClick={()=>{
          if(!window.confirm('¿Eliminar la copia guardada en este navegador?'))return;
          try{localStorage.removeItem(key);setMessage('Copia eliminada.');}catch{setMessage('No se pudo eliminar la copia.');}
        }}>Eliminar copia</button></details>}
      <label>Frecuencia de excitación: {hz.toFixed(2)} Hz<input aria-label="Frecuencia de excitación" type="range" min={40} max={500} step={.01} value={hz} onChange={e=>{setHz(Number(e.currentTarget.value));setMessage('Frecuencia actualizada.');}}/></label>
      <label>Fase relativa: {phase}°<input aria-label="Fase relativa" type="range" min={0} max={360} step={1} value={phase} onChange={e=>{setPhase(Number(e.currentTarget.value));setMessage('Ajuste manual.');}}/></label>
      <label>Amplitud de la segunda fuente: {amplitude.toFixed(2)}×<input aria-label="Amplitud de la segunda fuente" type="range" min={0} max={2} step={.05} value={amplitude} onChange={e=>setAmplitude(Number(e.currentTarget.value))}/></label>
      <div className={styles.fields}>
        <label>Visualización<select value={view} onChange={e=>setView(e.currentTarget.value as View)}><option value="sand">Ondas y granos</option><option value="waves">Ondas en movimiento</option><option value="map">Mapa de amplitud estático</option></select></label>
        <label>Modo de color<select aria-label="Modo de color" value={colorMode} onChange={e=>setColorMode(e.currentTarget.value as typeof colorMode)}><option value="octave">Correspondencia por octavas</option><option value="personal">Color personal</option><option value="neutral">Gris neutro</option></select></label>
        <label>Frecuencia de referencia<select value={colorHz??'excitation'} onChange={e=>setColorHz(e.currentTarget.value==='excitation'?null:Number(e.currentTarget.value))}><option value="excitation">Seguir excitación · {hz.toFixed(2)} Hz</option>{FREQUENCIES.map(h=> <option key={h} value={h}>{h} Hz</option>)}</select></label>
        {colorMode==='personal'&&<label>Paleta<select value={palette} onChange={e=>setPalette(e.currentTarget.value as typeof palette)}>{Object.keys(PALETTES).map(p=><option key={p} value={p}>{p}</option>)}</select></label>}
      </div>
      <div className={styles.fields}><button type="button" disabled={view==='map'} onClick={()=>{if(active)setPlaying(false);else{setPlaying(true);setMotionOverride(true);}}}>{active?'Pausar animación':'Animar patrón'}</button><button type="button" onClick={()=>setRestart(n=>n+1)}>Reiniciar granos</button></div>
      <button type="button" onClick={()=>{setHz(INVERSE_HZ);setAmplitude(1);setPhase(90);setRestart(n=>n+1);setMessage('Excitación original restaurada.');}}>Restaurar excitación original</button>
      {!drawing&&<label>Diagonal de mínima amplitud<select value={target} onChange={e=>{setTarget(e.currentTarget.value as Diagonal);setMessage('Objetivo actualizado.');}}><option value="ascending">Ascendente ↗ · x+y=1</option><option value="descending">Descendente ↘ · x=y</option></select></label>}
      {!drawing&&<div className={styles.fields}><button type="button" onClick={calculate}>Calcular fase óptima</button>
      <button type="button" onClick={()=>{setPhase(90);setMessage('Referencia restaurada.');}}>Restablecer 90°</button></div>}
      <div className={styles.fields}><div><p>Residuo candidato</p><output>{residual===null?'—':format(residual)}</output></div><div><p>Residuo referencia · 90°</p><output>{refResidual===null?'—':format(refResidual)}</output></div></div>
      <p className={styles.note}>Cámara lenta (0.32 ciclos visuales/s). Los granos ilustran la tendencia hacia mínimos de amplitud, no una simulación física de arena. Línea blanca: objetivo; puntos: fuentes virtuales. Residuo = RMS sobre el objetivo / RMS global; menor es mejor.</p>
      <details><summary>Comparar con referencia · 90°</summary><Field field={refField} size={model.size} target={drawing?null:target} label="Magnitud modelada en fase de referencia" color={color}/><p>Mapa estático de magnitud, escala común para ambas fases a la misma excitación.</p></details>
      <details><summary>Modelo y límites</summary><p>Placa cuadrada ideal simplemente apoyada, aluminio, 32 cm de lado, 1 mm de espesor, 25 modos, amortiguamiento 0.012. En diagonales se exploran las fases de 0 a 359°. Para figuras se prueban frecuencias de 40 a 500 Hz, amplitudes y fases, con refinamiento local. Un residuo bajo no descarta líneas adicionales. La excitación modifica la respuesta compleja de la placa. La amplitud se normaliza por excitación; no compara desplazamientos absolutos entre frecuencias. No es una medición física. El teléfono no produce este campo mecánico.</p></details>
    </FHSurface>
    <FHSurface className={styles.practice}>
      <h2>Laboratorio de color</h2><p>El color se aplica al patrón en vivo, sin alterar el cálculo de la fase, frecuencia ni residuo.</p>
      <div role="img" aria-label="Muestra cromática estática" style={{height:80,background:color,borderRadius:10,border:'1px solid var(--fh-border)'}}/>
      <output>{colorMode==='octave'?mapping.nm.toFixed(1)+' nm · RGB aproximado':colorMode==='personal'?palette:'Gris neutro'}</output>
      {colorMode==='octave'&&<p>{mapping.hz.toFixed(2)} Hz × 2^{mapping.octaves} = {(mapping.opticalHz/1e12).toFixed(2)} THz, correspondencia matemática, no conversión de sonido en luz.</p>}
      <p className={styles.note}>Sin destellos. La elección personal no implica efectos universales de un color.</p>
    </FHSurface>
    <FHSurface className={styles.journal}>
      <h2>Intención, acción y evidencia</h2><p>Usa la bitácora existente para comparar prácticas. Este formulario exporta una ficha local independiente; no sincroniza ni transmite datos.</p>
      <div className={styles.fields}>
        <label>Intención y resultado observable<textarea value={intention} onChange={e=>setIntention(e.currentTarget.value)}/></label>
        <label>Próxima acción<textarea value={action} onChange={e=>setAction(e.currentTarget.value)}/></label>
        <label>Observación real, incluida percepción de color<textarea value={observation} onChange={e=>setObservation(e.currentTarget.value)}/></label>
        <label>Interpretación o hipótesis<textarea value={interpretation} onChange={e=>setInterpretation(e.currentTarget.value)}/></label>
      </div><button type="button" onClick={exportRecord}>Exportar ficha JSON</button>
    </FHSurface>
  </FHPageShell>;
}

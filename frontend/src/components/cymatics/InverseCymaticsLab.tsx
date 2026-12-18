'use client';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { FHPageHeader, FHPageShell, FHSurface } from '@/components/ui/FHLayout';
import {createInverseModel,INVERSE_HZ,INVERSE_PLATE,INVERSE_SOURCES,INVERSE_VERSION,octaveColor,type Diagonal} from '@/lib/cymatics/inverse';
import styles from './geometry.module.css';

const PALETTES={azul:'#345b92',turquesa:'#249b95',verde:'#58925e',dorado:'#c39951',violeta:'#815ba8',rojo:'#b65753'} as const;
const FREQUENCIES=[33,66,99,333,432,528,639,666,852,963,999,1998];
const format=(r:number)=>r<1e-6?'≈ 0':r.toFixed(5);
function Field({field,size,target,label}:{field:Float32Array;size:number;target:Diagonal;label:string}){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const canvas=ref.current,ctx=canvas?.getContext('2d');if(!canvas||!ctx)return;
    const w=canvas.width,img=ctx.createImageData(w,w);
    for(let y=0;y<w;y++)for(let x=0;x<w;x++){
      const v=Math.min(1,field[Math.floor(y*size/w)*size+Math.floor(x*size/w)]);
      const a=v<.5?[16,23,29]:[48,110,135],b=v<.5?[48,110,135]:[255,209,138],t=v<.5?v*2:(v-.5)*2,i=(y*w+x)*4;
      for(let k=0;k<3;k++)img.data[i+k]=Math.round(a[k]+(b[k]-a[k])*t);img.data[i+3]=255;
    }
    ctx.putImageData(img,0,0);ctx.strokeStyle='#fff';ctx.setLineDash([5,4]);ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(0,target==='descending'?0:w);ctx.lineTo(w,target==='descending'?w:0);ctx.stroke();ctx.setLineDash([]);
    for(const [x,y] of INVERSE_SOURCES){ctx.beginPath();ctx.fillStyle='#fff';ctx.arc(x*w,y*w,3.5,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#101418';ctx.stroke();}
  },[field,size,target]);
  return <canvas ref={ref} width={243} height={243} role="img" aria-label={label} style={{width:'100%',maxWidth:360,aspectRatio:'1',height:'auto',borderRadius:8,display:'block',margin:'auto'}}/>;
}
export default function InverseCymaticsLab({navigation}:{navigation:ReactNode}){
  const model=useMemo(()=>createInverseModel(),[]);
  const [target,setTarget]=useState<Diagonal>('ascending'),[phase,setPhase]=useState(90),[message,setMessage]=useState('');
  const [colorHz,setColorHz]=useState(INVERSE_HZ),[colorMode,setColorMode]=useState<'octave'|'personal'|'neutral'>('octave'),[palette,setPalette]=useState<keyof typeof PALETTES>('turquesa');
  const [intention,setIntention]=useState(''),[action,setAction]=useState(''),[observation,setObservation]=useState(''),[interpretation,setInterpretation]=useState('');
  const refField=useMemo(()=>model.field(90),[model]),field=useMemo(()=>model.field(phase),[model,phase]);
  const refResidual=model.residual(target,90),residual=model.residual(target,phase),mapping=octaveColor(colorHz);
  const color=colorMode==='octave'?mapping.css:colorMode==='personal'?PALETTES[palette]:'#777777';
  function exportRecord(){
    const record={version:INVERSE_VERSION,createdAt:new Date().toISOString(),simulated:true,model:INVERSE_PLATE,sources:INVERSE_SOURCES,frequencyHz:INVERSE_HZ,target,phaseDegrees:phase,referenceResidual:refResidual,residual,color:{mode:colorMode,referenceHz:colorHz,octaveMapping:colorMode==='octave'?mapping:null,palette:colorMode==='personal'?palette:null,displayCSS:color},intention,action,observation,interpretation};
    const url=URL.createObjectURL(new Blob([JSON.stringify(record,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='frequency-healer-cimatica-inversa.json';a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <FHPageShell width="wide" className={styles.lab}>
    <FHPageHeader eyebrow="SIMULACIÓN · DISEÑO INVERSO" title="Diseña el patrón" description="Elige una diagonal objetivo, calcula la fase y compara la respuesta del modelo. Sin audio automático."/>
    {navigation}
    <FHSurface className={styles.visual}>
      <h2>Geometría objetivo</h2>
      <div className={styles.fields}>
        <label>Diagonal de mínima amplitud<select value={target} onChange={e=>{setTarget(e.currentTarget.value as Diagonal);setMessage('Objetivo actualizado.');}}><option value="ascending">Ascendente ↗ · x+y=1</option><option value="descending">Descendente ↘ · x=y</option></select></label>
        <div><p>Frecuencia fija · dos fuentes</p><output>{INVERSE_HZ.toFixed(2)} Hz</output></div>
      </div>
      <label>Fase relativa: {phase}°<input type="range" min={0} max={360} step={1} value={phase} onChange={e=>{setPhase(Number(e.currentTarget.value));setMessage('Ajuste manual.');}}/></label>
      <div className={styles.fields}><button type="button" onClick={()=>{const best=model.optimize(target);setPhase(best.degrees);setMessage('Mejor fase del barrido: '+best.degrees+'°.');}}>Calcular fase óptima</button><button type="button" onClick={()=>{setPhase(90);setMessage('Referencia restaurada.');}}>Restablecer 90°</button></div><p role="status">{message}</p>
      <div className={styles.fields}>
        <div><h3>Referencia · 90°</h3><Field field={refField} size={model.size} target={target} label="Magnitud modelada en fase de referencia"/><output>{format(refResidual)}</output></div>
        <div><h3>Candidato · {phase}°</h3><Field field={field} size={model.size} target={target} label="Magnitud modelada en fase seleccionada"/><output>{format(residual)}</output></div>
      </div>
      <div aria-hidden="true" style={{height:8,borderRadius:4,background:'linear-gradient(90deg,#10171d,#306e87,#ffd18a)'}}/>
      <p className={styles.note}>Escala común: oscuro = menor magnitud, dorado = mayor magnitud. Línea blanca: objetivo; puntos: fuentes virtuales. Residuo = RMS sobre la diagonal / RMS global; menor es mejor. No es un porcentaje.</p>
      <details><summary>Modelo y límites</summary><p>Placa cuadrada ideal simplemente apoyada, aluminio, 32 cm de lado, 1 mm de espesor, 25 modos, amortiguamiento 0.012. Búsqueda de 0 a 359° en pasos de 1°. No es una medición física. El teléfono no produce este campo mecánico.</p></details>
    </FHSurface>
    <FHSurface className={styles.practice}>
      <h2>Laboratorio de color</h2><p>El color perceptual es independiente del cálculo de la placa. No cambia su fase, frecuencia ni residuo.</p>
      <div className={styles.fields}>
        <label>Frecuencia de referencia<select value={colorHz} onChange={e=>setColorHz(Number(e.currentTarget.value))}><option value={INVERSE_HZ}>Placa · {INVERSE_HZ.toFixed(2)} Hz</option>{FREQUENCIES.map(h=> <option key={h} value={h}>{h} Hz</option>)}</select></label>
        <label>Modo<select aria-label="Modo de color" value={colorMode} onChange={e=>setColorMode(e.currentTarget.value as typeof colorMode)}><option value="octave">Correspondencia por octavas</option><option value="personal">Color personal</option><option value="neutral">Gris neutro</option></select></label>
        {colorMode==='personal'&&<label>Paleta<select value={palette} onChange={e=>setPalette(e.currentTarget.value as typeof palette)}>{Object.keys(PALETTES).map(p=><option key={p} value={p}>{p}</option>)}</select></label>}
      </div>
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

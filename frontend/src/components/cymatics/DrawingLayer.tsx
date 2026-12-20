import {useCallback,useEffect,useRef,useState,type PointerEvent} from 'react';
import type {Drawing,Point} from '@/lib/cymatics/inverse';

export function DrawingLayer({paths,onStroke,editing}:{paths:Drawing;onStroke:(line:Point[])=>void;editing:boolean}){
  const ref=useRef<HTMLCanvasElement>(null);
  const pen=useRef<{pointer:number;line:Point[]}|null>(null);
  const render=useCallback((canvas:HTMLCanvasElement,lines:Drawing)=>{
    const ctx=canvas.getContext('2d');if(!ctx)return;
    const w=canvas.width;
    ctx.clearRect(0,0,w,w);
    ctx.lineWidth=4;ctx.lineCap='round';ctx.lineJoin='round';
    ctx.shadowColor='#04101e';ctx.shadowBlur=5;ctx.strokeStyle='white';
    ctx.setLineDash(editing?[]:[10,8]);
    for(const line of lines){
      ctx.beginPath();
      line.forEach(([x,y],i)=>i?ctx.lineTo(w*x,w*y):ctx.moveTo(w*x,w*y));
      ctx.stroke();
    }
  },[editing]);
  useEffect(()=>{
    pen.current=null;
    if(ref.current)render(ref.current,paths);
  },[paths,render]);
  function move(e:PointerEvent<HTMLCanvasElement>){
    const current=pen.current;
    if(!current||current.pointer!==e.pointerId)return;
    const b=e.currentTarget.getBoundingClientRect(),bound=(v:number)=>Math.min(.98,Math.max(.02,v));
    const x=bound((e.clientX-b.left)/b.width),y=bound((e.clientY-b.top)/b.height),last=current.line.at(-1);
    if(!last||Math.hypot(x-last[0],y-last[1])>.004){
      current.line.push([x,y]);render(e.currentTarget,[...paths,current.line]);
    }
  }
  function cancel(e:PointerEvent<HTMLCanvasElement>){
    if(pen.current?.pointer!==e.pointerId)return;
    pen.current=null;render(e.currentTarget,paths);
  }
  return <canvas ref={ref} aria-label="Trazo de la figura" width={648} height={648}
    style={{position:'absolute',inset:0,width:'100%',height:'100%',touchAction:editing?'none':'auto',pointerEvents:editing?'auto':'none',cursor:'crosshair',borderRadius:8,background:editing?'rgba(5,14,30,.72)':'transparent'}}
    onPointerDown={e=>{
      if(!editing||!e.isPrimary||e.button!==0||pen.current)return;
      e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);
      pen.current={pointer:e.pointerId,line:[]};move(e);
    }} onPointerMove={move} onPointerCancel={cancel} onLostPointerCapture={cancel}
    onPointerUp={e=>{
      if(pen.current?.pointer!==e.pointerId)return;
      move(e);const line=pen.current.line;pen.current=null;
      if(line.length>1)onStroke(line);
    }}/>;
}

export function Tone({hz}:{hz:number}){
  const audio=useRef<AudioContext|null>(null);
  const [active,setActive]=useState(false),[error,setError]=useState(false);
  function stop(){
    const c=audio.current;audio.current=null;void c?.close().catch(()=>{});setActive(false);
  }
  useEffect(()=>{
    const hide=()=>{if(document.hidden)stop();};
    document.addEventListener('visibilitychange',hide);
    return ()=>{document.removeEventListener('visibilitychange',hide);const c=audio.current;audio.current=null;void c?.close().catch(()=>{});};
  },[]);
  async function play(){
    if(audio.current){stop();return;}
    setError(false);
    const old=audio.current;
    try{
      const ctx=new AudioContext();audio.current=ctx;setActive(true);
      await ctx.resume();if(ctx!==audio.current)return;
      const sine=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime;
      sine.frequency.value=hz;sine.connect(gain);gain.connect(ctx.destination);
      gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(.025,now+.15);
      gain.gain.setValueAtTime(.025,now+4.8);gain.gain.linearRampToValueAtTime(0,now+5);
      sine.onended=()=>{if(audio.current===ctx)stop();};
      sine.start(now);sine.stop(now+5);
    }catch{if(audio.current!==old)stop();setError(true);}
  }
  return <><button type="button" onClick={play}>{active?'Detener tono':'Escuchar tono · 5 s'}</button>
    {error&&<span role="alert">No se pudo iniciar el audio.</span>}</>;
}

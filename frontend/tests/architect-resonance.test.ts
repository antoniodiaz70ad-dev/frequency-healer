import assert from 'node:assert/strict';
import test from 'node:test';
import { renderWave, phases, seconds, rate } from '../src/app/emocion/architect-audio';

test('optional geometric bed stays in the same 720s WAV, preserving original and all guide cues', async()=>{
  const clip=Float32Array.from({length:rate},(_,i)=>.2*Math.sin(2*Math.PI*480*i/rate));
  const speech=Array.from({length:7},()=>clip);
  const original=await renderWave(speech).arrayBuffer(),geometric=await renderWave(speech,'geometric').arrayBuffer();
  const a=new Int16Array(original,44),b=new Int16Array(geometric,44);
  assert.equal(a.length,seconds*rate);
  assert.equal(b.length,a.length);
  const start=phases[2].at*rate,end=phases[3].at*rate;
  assert.equal(Buffer.compare(Buffer.from(original,0,44+start*2),Buffer.from(geometric,0,44+start*2)),0);
  assert.equal(Buffer.compare(Buffer.from(original,44+end*2),Buffer.from(geometric,44+end*2)),0);
  function amplitude(data:Int16Array,hz:number){
    let re=0,im=0;
    for(let i=0;i<rate;i++){
      const sample=data[300*rate+i],angle=2*Math.PI*hz*i/rate;
      re+=sample*Math.cos(angle);im+=sample*Math.sin(angle);
    }
    return 2*Math.hypot(re,im)/rate;
  }
  assert.ok(amplitude(b,432)>50&&amplitude(b,648)>15);
  assert.ok(amplitude(b,432)>amplitude(a,432)+50);
  assert.ok(amplitude(b,220)<amplitude(a,220));
  for(const at of phases.map(p=>p.at)){
    const i=(at+1.25)*rate;
    assert.ok(Math.abs(a[i]-b[i])<1000);
  }
});

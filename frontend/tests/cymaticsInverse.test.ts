import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createInverseModel,INVERSE_HZ,octaveColor} from '../src/lib/cymatics/inverse';
test('two independent virtual sources select distinct diagonal minima at fixed frequency',()=>{
  const m=createInverseModel();
  assert.ok(Math.abs(INVERSE_HZ-118.571071)<1e-6);
  assert.equal(m.optimize('ascending').degrees,0);
  assert.ok(Math.abs(m.optimize('ascending').residual-.0373787819)<1e-8);
  assert.equal(m.optimize('descending').degrees,180);
  assert.ok(m.residual('descending',180)<1e-10);
  assert.ok(m.residual('ascending',90)>1);
  assert.equal(m.field(90).length,81*81);
  assert.ok(m.field(180).every(x=>Number.isFinite(x)&&x>=0&&x<=1));
  assert.throws(()=>m.field(NaN));
});
test('octave families preserve wavelength and reject invalid inputs',()=>{
  for(const h of [33,66,528])assert.equal(octaveColor(h).nm.toFixed(1),'516.4');
  assert.equal(octaveColor(432).nm.toFixed(1),'631.2');
  assert.equal(octaveColor(639).nm.toFixed(1),'426.7');
  assert.throws(()=>octaveColor(0));assert.throws(()=>octaveColor(Infinity));
});
test('complex displacement and frequency/amplitude changes affect the field',()=>{
  const m=createInverseModel(),complex=m.complexField(90),mag=m.field(90);
  assert.ok(complex.amplitudes.every((v,i)=>Math.abs(v-mag[i])<1e-6));
  assert.ok(complex.real.some(x=>Math.abs(x)>.001));
  assert.ok(complex.imag.some(x=>Math.abs(x)>.001));
  const moved=createInverseModel(240,1).field(90);
  assert.ok(moved.some((v,i)=>Math.abs(v-mag[i])>.1));
  const single=createInverseModel(INVERSE_HZ,0);
  assert.deepEqual(single.field(0),single.field(180));
  assert.throws(()=>createInverseModel(0));
  assert.throws(()=>createInverseModel(118,-1));
});

import {sampleDrawing,template,templates,drawingMetric,fitDrawing} from '../src/lib/cymatics/inverse';
test('Contours keep disconnected strokes separate and reject invalid positions',()=>{
  assert.deepEqual(sampleDrawing([[[.2,.2]]]),[]);
  assert.throws(()=>sampleDrawing([[[0,1],[2,0]]]));
  const pts=sampleDrawing([[[.2,.1],[.2,.3]],[[.8,.6],[.8,.8]]]);
  assert.ok(pts.every(([x])=>x===.2||x===.8));
});
test('Drawing RMS equals the simulated field ratio on a grid diagonal',()=>{
  const points=sampleDrawing([[[0,0],[1,1]]]);
  const score=fitDrawing(points,INVERSE_HZ,1,90);
  assert.ok(score.residual<1e-6);
  const cells=Array.from({length:81},(_,i):[number,number]=>[(i+.5)/81,(i+.5)/81]);
  const field=createInverseModel(200,1.3).field(73);
  const expected=Math.sqrt(cells.reduce((s,_,i)=>s+field[82*i]**2,0)*81/field.reduce((s,v)=>s+v*v,0));
  assert.ok(Math.abs(drawingMetric(cells,200)(1.3,73)-expected)<1e-6);
});
test('All templates retain or improve the current fit and stay within the control ranges',()=>{
  const results=new Set();
  for(const name of templates){
    const pts=sampleDrawing(template(name)),best=fitDrawing(pts,216.16,.85,61);
    assert.ok(best.residual<=drawingMetric(pts,216.16)(.85,61));
    assert.ok(best.hz>=40&&best.hz<=500&&best.degrees>=0&&best.degrees<=360&&best.amplitude>=0&&best.amplitude<=2);
    results.add(best.hz);
  }
  assert.ok(results.size>1);
});

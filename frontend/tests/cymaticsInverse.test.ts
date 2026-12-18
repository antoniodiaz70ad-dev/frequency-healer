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

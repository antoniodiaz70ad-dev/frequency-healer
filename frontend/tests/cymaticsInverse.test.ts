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

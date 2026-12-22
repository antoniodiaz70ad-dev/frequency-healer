import {test} from 'node:test';
import assert from 'node:assert/strict';
import {COUNT,DEFAULT_CONFIG,createQualiaStepper,qualiaDiagnosticWav,simulateQualia,validateConfig,comparisonPlan,trialConfig,mathematicalSnapshot,validateRatings,summarizeTrials,exportQualiaSession,type TrialRecord} from '../src/lib/cymatics/qualia';

test('deterministic 144-phase model; positive global coupling increases order for test seed',()=>{
  const base=simulateQualia(DEFAULT_CONFIG),coupled=simulateQualia({...DEFAULT_CONFIG,coupling:3});
  assert.equal(base.phases.length,COUNT);
  assert.deepEqual(coupled,simulateQualia({...DEFAULT_CONFIG,coupling:3}));
  assert.ok(base.order<.1);
  assert.ok(coupled.order>.98);
  assert.ok(coupled.localAffinity>.98);
});
test('local, repulsive and zero-step calculations remain finite and bounded',()=>{
  for(const topology of ['local','global'] as const)for(const coupling of [-2,0,4]){
    const v=simulateQualia({...DEFAULT_CONFIG,coupling,topology,steps:800,spread:2});
    assert.ok(v.phases.every(p=>Number.isFinite(p)&&p>=0&&p<Math.PI*2));
    assert.ok(v.order>=0&&v.order<=1&&v.localAffinity>=0&&v.localAffinity<=1);
  }
  const initial=simulateQualia({...DEFAULT_CONFIG,steps:0});
  assert.deepEqual(initial.phases,simulateQualia({...DEFAULT_CONFIG,steps:0,coupling:4}).phases);
  for(const c of [{seed:0},{seed:NaN},{coupling:Infinity},{spread:-1},{steps:801},{steps:1.2}])assert.throws(()=>validateConfig({...DEFAULT_CONFIG,...c}));
});
test('balanced reproducible two-block design with matched stimulus seeds',()=>{
  const plan=comparisonPlan(123);
  assert.deepEqual(plan,comparisonPlan(123));
  assert.equal(plan.length,6);
  for(let i=0;i<6;i+=3){const block=plan.slice(i,i+3);assert.equal(new Set(block.map(x=>x.condition)).size,3);assert.equal(new Set(block.map(x=>x.seed)).size,1);}
  assert.equal(trialConfig(plan.find(t=>t.condition==='rest')!),null);
  assert.throws(()=>comparisonPlan(0));
});
test('export preserves conditions, timings, raw notes, partial indicators and descriptive averages',()=>{
  const seed=123,trial=comparisonPlan(seed)[0],c=trialConfig(trial),now='2026-12-22T10:00:00.000Z';
  const row:TrialRecord={trial,startedAt:now,endedAt:'2026-12-22T10:01:00.000Z',elapsedMs:60000,before:{clarity:4,valence:0,activation:5},after:{clarity:7,valence:1,activation:4},expectation:'predicción',intention:'intención',observation:'observado',interpretation:'hipótesis',action:'acción',outcome:'pendiente',result:mathematicalSnapshot(c?simulateQualia(c):null)};
  const exported=exportQualiaSession('test-only',seed,[row],now);
  assert.equal(exported.complete,false);assert.equal(exported.records[0].observation,'observado');
  assert.equal(exported.summary.find(r=>r.condition===trial.condition)?.meanClarityChange,3);
  assert.equal(exported.summary.filter(r=>r.n===0).length,2);
  assert.equal(summarizeTrials([]).every(r=>r.meanClarityChange===null),true);
  assert.throws(()=>exportQualiaSession('x',seed,[{...row,trial:comparisonPlan(seed)[1]}],now));
  assert.throws(()=>validateRatings({clarity:11,valence:0,activation:0}));
});

test('incremental motion reproduces exact static calculation for global/local and stops at target',()=>{
  for(const topology of ['local','global'] as const)for(const coupling of [-2,0,3]){
    const cfg={...DEFAULT_CONFIG,topology,coupling,steps:103};const integrator=createQualiaStepper(cfg);
    const initial=integrator.snapshot();assert.equal(initial.config.steps,0);
    const intermediate=integrator.advance(5);assert.equal(intermediate.config.steps,5);
    assert.deepEqual(intermediate,simulateQualia({...cfg,steps:5}));
    assert.deepEqual(integrator.advance(98),simulateQualia(cfg));
    assert.deepEqual(integrator.advance(2),simulateQualia(cfg));
    assert.deepEqual(initial,simulateQualia({...cfg,steps:0}));
    assert.throws(()=>integrator.advance(-1));
  }
});

test('WAV diagnostic is valid 44.1 kHz signed PCM, non-silent and limited, with clean edges',()=>{
  const v=new DataView(qualiaDiagnosticWav(528));
  const text=(offset:number,n:number)=>String.fromCharCode(...Array.from({length:n},(_,i)=>v.getUint8(offset+i)));
  assert.equal(text(0,4),'RIFF');assert.equal(text(8,4),'WAVE');assert.equal(text(36,4),'data');
  assert.equal(v.getUint16(22,true),1);assert.equal(v.getUint32(24,true),44100);assert.equal(v.getUint16(34,true),16);
  assert.equal(v.getUint32(40,true),3*44100*2);assert.equal(v.byteLength,44+v.getUint32(40,true));
  let peak=0,crossings=0,previous=0;for(let i=0;i<44100*3;i++){const sample=v.getInt16(44+2*i,true);peak=Math.max(peak,Math.abs(sample));if(i>=44100&&i<88200&&previous<=0&&sample>0)crossings++;previous=sample;}
  assert.ok(peak>3900&&peak<=3933);assert.ok(Math.abs(crossings-528)<=1);assert.equal(v.getInt16(44,true),0);assert.equal(v.getInt16(v.byteLength-2,true),0);
  assert.throws(()=>qualiaDiagnosticWav(5000));
});

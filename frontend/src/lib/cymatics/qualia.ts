// Independent educational phase-oscillator model, not a brain measurement.
export const QUALIA_VERSION = 'qualia-kuramoto-v1' as const;
export const N = 12;
export const COUNT = N * N;
export const DT = .025;
const TAU = 2 * Math.PI;
export type Topology = 'global' | 'local';
export type QualiaConfig = { seed: number; coupling: number; spread: number; steps: number; topology: Topology };
export type QualiaResult = { config: QualiaConfig; phases: number[]; order: number; localAffinity: number; meanX: number; meanY: number };
export type Condition = 'rest' | 'independent' | 'coupled';
export type Ratings = { clarity: number; valence: number; activation: number };
export type Trial = { id: string; condition: Condition; seed: number };
export type TrialRecord = { trial: Trial; startedAt: string; endedAt: string; elapsedMs: number; before: Ratings; after: Ratings; expectation: string; intention: string; observation: string; interpretation: string; action: string; outcome: string; result: Omit<QualiaResult, 'phases'> | null };
export const DEFAULT_CONFIG: QualiaConfig = { seed: 33, coupling: 0, spread: .7, steps: 500, topology: 'global' };
export const CONDITIONS: Record<Condition,string> = { rest: 'Reposo sin patrón', independent: 'Osciladores independientes', coupled: 'Osciladores acoplados' };
const neighbors = Array.from({ length: COUNT }, (_, i) => {
  const x = i % N, y = Math.floor(i / N);
  return [y*N+(x+1)%N, y*N+(x+N-1)%N, ((y+1)%N)*N+x, ((y+N-1)%N)*N+x];
});
function random(seed:number) {
  let s=seed>>>0;
  return () => { s=(Math.imul(s,1664525)+1013904223)>>>0; return s/4294967296; };
}
const finite=(n:number,a:number,b:number)=>Number.isFinite(n)&&n>=a&&n<=b;
const wrap=(a:number)=>((a%TAU)+TAU)%TAU;
export function validateConfig(c:QualiaConfig):QualiaConfig {
  if(!Number.isSafeInteger(c.seed)||!finite(c.seed,1,999999)||!finite(c.coupling,-2,4)||!finite(c.spread,0,2)||!Number.isInteger(c.steps)||!finite(c.steps,0,800)||!['global','local'].includes(c.topology))throw new Error('Parámetros de oscilación fuera de rango.');
  return {...c};
}
function mean(phases:readonly number[]) {
  let x=0,y=0;
  for(const phase of phases){x+=Math.cos(phase);y+=Math.sin(phase);}
  return {x:x/COUNT,y:y/COUNT};
}
// Incremental integration shares the exact arithmetic of the static comparison.
export function createQualiaStepper(config:QualiaConfig) {
  const c=validateConfig(config),rand=random(c.seed);
  let phases=Array.from({length:COUNT},()=>rand()*TAU),completed=0;
  const frequencies=Array.from({length:COUNT},()=>(rand()-.5)*2*c.spread);
  function snapshot():QualiaResult {
    const m=mean(phases);
    let local=0;
    for(let i=0;i<COUNT;i++)for(const j of neighbors[i])local+=(1+Math.cos(phases[j]-phases[i]))/2;
    return {config:{...c,steps:completed},phases:[...phases],order:Math.min(1,Math.hypot(m.x,m.y)),localAffinity:Math.min(1,Math.max(0,local/(COUNT*4))),meanX:m.x,meanY:m.y};
  }
  return {
    snapshot,
    advance(steps:number):QualiaResult {
      if(!Number.isSafeInteger(steps)||steps<0||steps>800)throw new Error('Avance fuera de rango.');
      const target=Math.min(c.steps,completed+steps);
      for(;completed<target;completed++){
        const m=mean(phases);
        phases=phases.map((a,i)=>{
          const interaction=c.topology==='global'?m.y*Math.cos(a)-m.x*Math.sin(a):neighbors[i].reduce((s,j)=>s+Math.sin(phases[j]-a),0)/4;
          return wrap(a+DT*(frequencies[i]+c.coupling*interaction));
        });
      }
      return snapshot();
    },
  };
}
export function simulateQualia(config:QualiaConfig):QualiaResult {
  return createQualiaStepper(config).advance(config.steps);
}
export function comparisonPlan(seed:number):Trial[]{
  if(!Number.isSafeInteger(seed)||!finite(seed,1,999999))throw new Error('Semilla de comparación inválida.');
  const rand=random(seed),plan:Trial[]=[];
  // Two blocks: each condition once, randomized order, same pattern seed within a block.
  for(let block=0;block<2;block++){
    const conditions:Condition[]=['rest','independent','coupled'];
    const blockSeed=1+Math.floor(rand()*999999);
    for(let i=conditions.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[conditions[i],conditions[j]]=[conditions[j],conditions[i]];}
    for(const condition of conditions)plan.push({id:'Q'+(plan.length+1),condition,seed:blockSeed});
  }
  return plan;
}
export function trialConfig(t:Trial):QualiaConfig|null{
  if(t.condition==='rest')return null;
  return {...DEFAULT_CONFIG,seed:t.seed,coupling:t.condition==='coupled'?3:0};
}
export function summarizeTrials(records:readonly TrialRecord[]){
  return (Object.keys(CONDITIONS) as Condition[]).map(condition=>{
    const rows=records.filter(r=>r.trial.condition===condition),average=(fn:(r:TrialRecord)=>number)=>rows.length?rows.reduce((s,r)=>s+fn(r),0)/rows.length:null;
    return {condition,n:rows.length,meanClarityChange:average(r=>r.after.clarity-r.before.clarity),meanValenceChange:average(r=>r.after.valence-r.before.valence),meanDurationMs:average(r=>r.elapsedMs)};
  });
}
export function validateRatings(r:Ratings):Ratings{
  if(!finite(r.clarity,0,10)||!finite(r.activation,0,10)||!finite(r.valence,-5,5)||!Object.values(r).every(Number.isInteger))throw new Error('Escalas fuera de rango.');
  return {...r};
}
export function mathematicalSnapshot(result:QualiaResult|null):TrialRecord['result']{
  if(!result)return null;
  return {config:{...result.config},order:result.order,localAffinity:result.localAffinity,meanX:result.meanX,meanY:result.meanY};
}
export function exportQualiaSession(id:string,seed:number,records:readonly TrialRecord[],createdAt:string){
  const plan=comparisonPlan(seed);
  if(!id||records.length>plan.length||records.some((r,i)=>r.trial.id!==plan[i].id||r.trial.condition!==plan[i].condition||r.trial.seed!==plan[i].seed))throw new Error('Secuencia de comparación inválida.');
  if(!Number.isFinite(Date.parse(createdAt)))throw new Error('Fecha inválida.');
  for(const r of records){validateRatings(r.before);validateRatings(r.after);if(!Number.isFinite(r.elapsedMs)||r.elapsedMs<0||Date.parse(r.endedAt)<Date.parse(r.startedAt))throw new Error('Duración inválida.');}
  return {schemaVersion:1,recordType:'qualia-comparison',modelVersion:QUALIA_VERSION,simulated:true,sessionId:id,exportedAt:createdAt,seed,plannedConditions:plan.length,complete:records.length===plan.length,targetExposureSeconds:60,labelsConcealedUntilReview:true,limitations:['No es un ensayo ciego: los patrones y el reposo son distinguibles.','Autoinforme exploratorio; no mide el cerebro ni demuestra cambios externos.','Duración observada, no controlada automáticamente.'],records:[...records],summary:summarizeTrials(records)};
}

// Three-second PCM reference tone for a native media-element playback check.
// The amplitude is a digital signal fraction, not a calibrated sound pressure.
export function qualiaDiagnosticWav(frequency=528):ArrayBuffer {
  if(!Number.isFinite(frequency)||frequency<110||frequency>1000)throw new Error('Frecuencia de prueba fuera de rango.');
  const sampleRate=44100,count=sampleRate*3,bytes=count*2,buffer=new ArrayBuffer(44+bytes),v=new DataView(buffer);
  const label=(offset:number,str:string)=>{for(let i=0;i<str.length;i++)v.setUint8(offset+i,str.charCodeAt(i));};
  label(0,'RIFF');v.setUint32(4,36+bytes,true);label(8,'WAVE');label(12,'fmt ');v.setUint32(16,16,true);
  v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sampleRate,true);v.setUint32(28,sampleRate*2,true);
  v.setUint16(32,2,true);v.setUint16(34,16,true);label(36,'data');v.setUint32(40,bytes,true);
  for(let i=0;i<count;i++){
    const envelope=Math.min(1,i/(sampleRate*.05),(count-1-i)/(sampleRate*.05));
    v.setInt16(44+2*i,Math.round(32767*.12*envelope*Math.sin(2*Math.PI*frequency*i/sampleRate)),true);
  }
  return buffer;
}

// Exploratory personal texture matching: a description precedes any visual model.
// Reuses the static Qualia engine; the atlas is not a classifier of mental states.
export const ATLAS_VERSION='qualia-atlas-v1' as const;
export type AtlasCandidateId='A'|'B'|'C';
export type AtlasCandidate={id:AtlasCandidateId;config:QualiaConfig};
export type AtlasBaseline={capturedAt:string;source:'ahora'|'recuerdo';label:string;texture:string;ratings:Ratings};
export type AtlasAssessment={candidateId:AtlasCandidateId;similarity:number;shownSteps:number;speed:number};
export type AtlasSelection={candidateId:AtlasCandidateId;config:QualiaConfig;shownSteps:number;speed:number;similarity:number;notes:string}|{candidateId:null;similarity:0;notes:string};
export function atlasCandidates(seed:number):AtlasCandidate[]{
  if(!Number.isSafeInteger(seed)||!finite(seed,1,999999))throw new Error('Semilla de atlas inválida.');
  const rand=random(seed),patternSeed=1+Math.floor(rand()*999999);
  const configs:QualiaConfig[]=[
    {...DEFAULT_CONFIG,seed:patternSeed,coupling:0,topology:'global'},
    {...DEFAULT_CONFIG,seed:patternSeed,coupling:2,topology:'local'},
    {...DEFAULT_CONFIG,seed:patternSeed,coupling:3,topology:'global'},
  ];
  for(let i=configs.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[configs[i],configs[j]]=[configs[j],configs[i]];}
  return configs.map((config,i)=>({id:(['A','B','C'] as const)[i],config}));
}
export function validateAtlasBaseline(b:AtlasBaseline):AtlasBaseline{
  if(!['ahora','recuerdo'].includes(b.source)||!Number.isFinite(Date.parse(b.capturedAt))||
    b.label.length>120||!b.texture.trim()||b.texture.length>2000)throw new Error('Describe la experiencia antes de ver los patrones.');
  return {...b,texture:b.texture.trim(),label:b.label.trim(),ratings:validateRatings(b.ratings)};
}
export function exportAtlasRecord(sessionId:string,seed:number,baseline:AtlasBaseline,assessments:readonly AtlasAssessment[],selection:AtlasSelection,exportedAt:string){
  const candidates=atlasCandidates(seed),before=validateAtlasBaseline(baseline);
  if(!sessionId||!Number.isFinite(Date.parse(exportedAt))||Date.parse(exportedAt)<Date.parse(before.capturedAt)||
    !Number.isInteger(selection.similarity)||!finite(selection.similarity,0,10)||selection.notes.length>2000)throw new Error('Ficha del atlas inválida.');
  if(assessments.length!==3||new Set(assessments.map(a=>a.candidateId)).size!==3)throw new Error('Valora los tres candidatos antes de cerrar la ficha.');
  const ratings=assessments.map(a=>{
    const candidate=candidates.find(x=>x.id===a.candidateId);
    if(!candidate||!Number.isInteger(a.similarity)||!finite(a.similarity,0,10)||!Number.isInteger(a.shownSteps)||
      !finite(a.shownSteps,0,candidate.config.steps)||![.5,1,2].includes(a.speed))throw new Error('Valoración de candidato inválida.');
    return {...a,mathematicalSnapshot:mathematicalSnapshot(simulateQualia({...candidate.config,steps:a.shownSteps}))};
  });
  let matched=null;
  if(selection.candidateId!==null){
    const candidate=candidates.find(x=>x.id===selection.candidateId),cfg=validateConfig(selection.config);
    if(!candidate||cfg.seed!==candidate.config.seed||!Number.isInteger(selection.shownSteps)||
      !finite(selection.shownSteps,0,cfg.steps)||![.5,1,2].includes(selection.speed))throw new Error('Configuración de patrón inválida.');
    const result=simulateQualia({...cfg,steps:selection.shownSteps});
    matched={candidateId:selection.candidateId,config:cfg,shownSteps:selection.shownSteps,speed:selection.speed,similarity:selection.similarity,
      mathematicalSnapshot:mathematicalSnapshot(result)};
  }else if(selection.similarity!==0)throw new Error('Sin coincidencia debe registrarse como cero.');
  return {schemaVersion:1,recordType:'qualia-atlas',atlasVersion:ATLAS_VERSION,modelVersion:QUALIA_VERSION,sessionId,seed,exportedAt,
    baseline:before,candidates,assessments:ratings,match:matched,notes:selection.notes,limitations:['Autoinforme descriptivo, no diagnóstico ni clasificación de estados mentales.',
      'Candidatos sin etiquetas psicológicas; las imágenes y ajustes son visibles. No es un ensayo ciego.',
      'La coincidencia subjetiva no prueba la dinámica neuronal ni causalidad. Sin registro permanente automático.']};
}

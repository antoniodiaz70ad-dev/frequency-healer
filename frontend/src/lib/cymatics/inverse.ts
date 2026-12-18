// Fixed educational model, identical physical assumptions to the two-source prototype.
export const INVERSE_VERSION='cymatics-inverse-v3';
export const INVERSE_PLATE={sideM:.32,thicknessM:.001,youngModulusPa:69e9,poissonRatio:.33,densityKgM3:2700,damping:.012,modeCutoff:5,gridSize:81} as const;
export const INVERSE_SOURCES=[[.5,.25],[.25,.5]] as const;
export type Diagonal='ascending'|'descending';
type Basis=readonly [number,number,number,number];
type Energy=readonly [number,number,number];
const {sideM:L,thicknessM:h,youngModulusPa:E,poissonRatio:nu,densityKgM3:rho,damping:zeta,gridSize:N}=INVERSE_PLATE;
const D=E*h**3/(12*(1-nu**2)),M=rho*h*L*L/4;
const frequency=(m:number,n:number)=>Math.PI/2*Math.sqrt(D/(rho*h))*((m/L)**2+(n/L)**2);
export const INVERSE_HZ=frequency(1,2);
const shape=(m:number,n:number,x:number,y:number)=>Math.sin(m*Math.PI*x)*Math.sin(n*Math.PI*y);
function buildBasis(hz:number,amplitude:number){
const omega=2*Math.PI*hz;
const modes=Array.from({length:25},(_,i)=>{
  const m=Math.floor(i/5)+1,n=i%5+1,w=2*Math.PI*frequency(m,n);
  const a=w*w-omega*omega,b=2*zeta*w*omega,den=M*(a*a+b*b);
  return {m,n,re:a/den,im:-b/den,c:INVERSE_SOURCES.map(([x,y])=>shape(m,n,x,y))};
});
return function basis(x:number,y:number):Basis{
  let ar=0,ai=0,br=0,bi=0;
  for(const q of modes){const t=shape(q.m,q.n,x,y);ar+=t*q.re*q.c[0];ai+=t*q.im*q.c[0];br+=t*q.re*q.c[1];bi+=t*q.im*q.c[1];}
  return [ar,ai,br*amplitude,bi*amplitude];
};}

const magnitude=([a,b,c,d]:Basis,p:number)=>Math.hypot(a+c*Math.cos(p)-d*Math.sin(p),b+c*Math.sin(p)+d*Math.cos(p));
function energy(arr:readonly Basis[]):Energy{
  let a=0,b=0,c=0;for(const [r,i,s,j] of arr){a+=r*r+i*i+s*s+j*j;b+=2*(r*s+i*j);c+=2*(i*s-r*j);}return [a/arr.length,b/arr.length,c/arr.length];
}
const energyAt=([a,b,c]:Energy,p:number)=>Math.max(0,a+b*Math.cos(p)+c*Math.sin(p));
export function createInverseModel(hz=INVERSE_HZ,amplitude=1){
  if(!Number.isFinite(hz)||hz<40||hz>500||!Number.isFinite(amplitude)||amplitude<0||amplitude>2)throw new Error('Excitación inválida');
  const basis=buildBasis(hz,amplitude);
  const grid=Array.from({length:N*N},(_,i)=>basis((i%N+.5)/N,(Math.floor(i/N)+.5)/N));
  const diagonals={ascending:Array.from({length:199},(_,i)=>basis((i+1)/200,1-(i+1)/200)),descending:Array.from({length:199},(_,i)=>basis((i+1)/200,(i+1)/200))};
  const global=energy(grid),local={ascending:energy(diagonals.ascending),descending:energy(diagonals.descending)};
  const scale=Math.max(...grid.map(([a,b,c,d])=>Math.hypot(a,b)+Math.hypot(c,d)));
  const phase=(degrees:number)=>{if(!Number.isFinite(degrees)||degrees<0||degrees>360)throw new Error('Fase inválida');return degrees*Math.PI/180;};
  function residual(target:Diagonal,degrees:number){
    if(target!=='ascending'&&target!=='descending')throw new Error('Objetivo inválido');
    const p=phase(degrees),den=energyAt(global,p),num=energyAt(local[target],p);
    return num<den*1e-12?Math.sqrt(diagonals[target].reduce((s,b)=>s+magnitude(b,p)**2,0)/199/den):Math.sqrt(num/den);
  }
  function optimize(target:Diagonal){let best={degrees:0,residual:Infinity};for(let d=0;d<360;d++){const r=residual(target,d);if(r<best.residual)best={degrees:d,residual:r};}return best;}
  function field(degrees:number){const p=phase(degrees);return Float32Array.from(grid,b=>magnitude(b,p)/scale);}
  function complexField(degrees:number){
    const p=phase(degrees),c=Math.cos(p),s=Math.sin(p),real=new Float32Array(grid.length),imag=new Float32Array(grid.length),amplitudes=new Float32Array(grid.length);
    grid.forEach(([a,b,d,e],i)=>{real[i]=(a+d*c-e*s)/scale;imag[i]=(b+d*s+e*c)/scale;amplitudes[i]=Math.hypot(real[i],imag[i]);});
    return {real,imag,amplitudes};
  }
  return {residual,optimize,field,complexField,size:N};
}
export function octaveColor(hz:number){
  if(!Number.isFinite(hz)||hz<.1||hz>2000)throw new Error('Frecuencia fuera de rango');
  let octaves=0,opticalHz=hz;
  while(299792458/opticalHz*1e9>=760){opticalHz*=2;octaves++;}
  const nm=299792458/opticalHz*1e9;
  // Approximate illustrative sRGB, not a calibrated monochromatic emission.
  let r=0,g=0,b=0;
  if(nm<440){r=(440-nm)/60;b=1;}else if(nm<490){g=(nm-440)/50;b=1;}else if(nm<510){g=1;b=(510-nm)/20;}else if(nm<580){r=(nm-510)/70;g=1;}else if(nm<645){r=1;g=(645-nm)/65;}else r=1;
  const factor=nm<420?.35+.65*(nm-380)/40:nm>700?.35+.65*(760-nm)/60:1;
  const css='rgb('+[r,g,b].map(v=>Math.round(255*Math.pow(Math.max(0,v*factor),.8))).join(',')+')';
  return {hz,octaves,opticalHz,nm,css};
}

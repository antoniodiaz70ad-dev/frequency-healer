export const paletteNames = { original: 'Original', amber: 'Ámbar', blue: 'Azul', red: 'Rojo', teal: 'Azul verdoso', gray: 'Gris', green:'Verde', gold:'Dorado', pink:'Rosa', indigo:'Índigo', violet:'Violeta' } as const;
export type CymaticsPalette = keyof typeof paletteNames;
export const palettes = {
  green: {field:'#63d88a',positive:'#baf4b9',negative:'#388451',node:'#baf4b9',grainDark:'#388451',grainLight:'#63d88a'},
  gold: {field:'#ffd357',positive:'#ffe794',negative:'#b68628',node:'#ffe794',grainDark:'#b68628',grainLight:'#ffd357'},
  pink: {field:'#ff9bc4',positive:'#ffd2e3',negative:'#ba638b',node:'#ffd2e3',grainDark:'#ba638b',grainLight:'#ff9bc4'},
  indigo: {field:'#9099ff',positive:'#c3c8ff',negative:'#5c60b9',node:'#c3c8ff',grainDark:'#5c60b9',grainLight:'#9099ff'},
  violet: {field:'#c79cff',positive:'#e5c3ff',negative:'#8859ba',node:'#e5c3ff',grainDark:'#8859ba',grainLight:'#c79cff'},
  original: {field:'#ab76e8',positive:'#32d8dc',negative:'#a45ee5',node:'#79f4dc',grainDark:'#bfae8a',grainLight:'#e9dcc0'},
  amber: {field:'#ffc36a',positive:'#ffe895',negative:'#c37744',node:'#ffe0a4',grainDark:'#c28638',grainLight:'#ffe0a2'},
  blue: {field:'#83caff',positive:'#a1eaff',negative:'#8d83dc',node:'#c5e6ff',grainDark:'#629fd0',grainLight:'#c6e9ff'},
  teal: {field:'#76d7c6',positive:'#b5f7e4',negative:'#328f99',node:'#b9f0de',grainDark:'#469d97',grainLight:'#adecde'},
  red: {field:'#f57470',positive:'#ffb5aa',negative:'#a84162',node:'#ffd1c5',grainDark:'#b74b50',grainLight:'#ffada0'},
  gray: {field:'#d5d5d5',positive:'#efefef',negative:'#262626',node:'#efefef',grainDark:'#999999',grainLight:'#e8e8e8'},
};
export function rgbChannels(hex:string) { return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)); }
function ramp(from:string,to:string) {
  const a=rgbChannels(from), b=rgbChannels(to);
  return Array.from({length:256},(_,i)=>'rgb('+a.map((v,k)=>Math.round(v+(b[k]-v)*i/255)).join(' ')+')');
}
export function canvasColors(key:CymaticsPalette) {
  const p=palettes[key], zero=key==='gray'?'#828282':'#12131b';
  const field=ramp(key==='gray'?'#101010':'#0a0e16',p.field),positive=ramp(zero,p.positive),negative=ramp(zero,p.negative),grains=ramp(p.grainDark,p.grainLight);
  const index=(v:number)=>Math.round(255*Math.min(1,Math.abs(v)));
  return { field:(t:number)=>field[index(t)],phase:(v:number)=>(v>=0?positive:negative)[index(v)],grain:(t:number)=>grains[index(t)],node:p.node };
}

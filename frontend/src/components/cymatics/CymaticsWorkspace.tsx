'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import CymaticsLab from './CymaticsLab';
import GeometryIntentionLab from './GeometryIntentionLab';
import InverseCymaticsLab from './InverseCymaticsLab';
import styles from './geometry.module.css';

export default function CymaticsWorkspace() {
  const search=useSearchParams(),router=useRouter(),raw=search.get('area'),area=raw==='geometria'||raw==='inverso'?raw:'placas';
  const choose=(next:'placas'|'geometria'|'inverso')=>{const params=new URLSearchParams(search.toString());if(next==='placas')params.delete('area');else params.set('area',next);router.replace(`/laboratorio-cimatico${params.size?`?${params}`:''}`,{scroll:false});};
  const navigation=<nav className={styles.navigation} style={{flexWrap:'nowrap',gap:'.3rem',marginBottom:'.35rem'}} aria-label="Áreas del laboratorio"><button type="button" style={{flex:'1 1 0',minWidth:0,padding:'.2rem .15rem',fontSize:'.75rem',lineHeight:1.15}} aria-pressed={area==='placas'} onClick={()=>choose('placas')}>Placas y membranas</button><button type="button" style={{flex:'1 1 0',minWidth:0,padding:'.2rem .15rem',fontSize:'.75rem',lineHeight:1.15}} aria-pressed={area==='geometria'} onClick={()=>choose('geometria')}>Geometría e intención</button><button type="button" style={{flex:'1 1 0',minWidth:0,padding:'.2rem .15rem',fontSize:'.75rem',lineHeight:1.15}} aria-pressed={area==='inverso'} onClick={()=>choose('inverso')}>Diseño inverso y color</button></nav>;
  return area==='geometria'?<GeometryIntentionLab navigation={navigation}/>:area==='inverso'?<InverseCymaticsLab navigation={navigation}/>:<CymaticsLab navigation={navigation}/>;
}

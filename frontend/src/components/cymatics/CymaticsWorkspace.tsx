'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import CymaticsLab from './CymaticsLab';
import GeometryIntentionLab from './GeometryIntentionLab';
import InverseCymaticsLab from './InverseCymaticsLab';
import QualiaLab from './QualiaLab';
import styles from './geometry.module.css';
import qualia from './qualia.module.css';

const areas=[{id:'placas',label:'Placas y membranas'},{id:'geometria',label:'Geometría e intención'},{id:'inverso',label:'Diseño inverso y color'},{id:'qualia',label:'Qualia Lab'}] as const;
type Area=typeof areas[number]['id'];
export default function CymaticsWorkspace(){
  const search=useSearchParams(),router=useRouter(),raw=search.get('area'),area:Area=raw==='geometria'||raw==='inverso'||raw==='qualia'?raw:'placas';
  const choose=(next:Area)=>{const params=new URLSearchParams(search.toString());if(next==='placas')params.delete('area');else params.set('area',next);router.replace('/laboratorio-cimatico'+(params.size?'?'+params:''),{scroll:false});};
  const navigation=<nav className={styles.navigation+' '+qualia.tabs} aria-label="Áreas del laboratorio">{areas.map(item=><button key={item.id} type="button" aria-pressed={area===item.id} onClick={()=>choose(item.id)}>{item.label}</button>)}</nav>;
  return area==='qualia'?<QualiaLab navigation={navigation}/>:area==='geometria'?<GeometryIntentionLab navigation={navigation}/>:area==='inverso'?<InverseCymaticsLab navigation={navigation}/>:<CymaticsLab navigation={navigation}/>;
}

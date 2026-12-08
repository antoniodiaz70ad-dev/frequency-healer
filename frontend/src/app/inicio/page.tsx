import Link from "next/link";
import { FavoriteList } from "@/components/navigation/Favorites";
import QuickPractice from "@/components/practice/QuickPractice";
import styles from "./experience.module.css";

const choices = [
 {title:"Concentrarme o calmarme", description:"Elige un sonido, ajusta la duración y escucha una muestra.", href:"#practica-rapida", mark:"01"},
 {title:"Meditar con geometría", description:"Explora tu intención en tres etapas con Pulso de luz.", href:"/pulso-de-luz", mark:"02"},
 {title:"Seguir una guía", description:"Explora Marina, respiración y otras prácticas a tu ritmo.", href:"/practicar", mark:"03"},
 {title:"Investigar y crear", description:"Compara frecuencias, formas y composiciones sonoras.", href:"/experimentar", mark:"04"},
] as const;

export default function HomePage(){
 return <div className={styles.home}>
  <header className={styles.hero}><p className={styles.eyebrow}>Tu espacio de exploración</p>
   <h1>¿Qué deseas explorar hoy?</h1>
   <p>Elige una intención. No necesitas conocer frecuencias ni configurar un instrumento para empezar.</p>
  </header>
  <nav aria-label="Elegir una experiencia" className={styles.choices}>
   {choices.map(c=><Link key={c.href} href={c.href} className={styles.choice}><span aria-hidden="true" className={styles.mark}>{c.mark}</span><span><strong>{c.title}</strong><span className={styles.description}>{c.description}</span></span><span aria-hidden="true">→</span></Link>)}
  </nav>
  <section id="practica-rapida" className={styles.quick} aria-label="Comenzar una práctica"><QuickPractice/></section>
  <section className={styles.library} aria-label="Continuar explorando"><h2>Tu conocimiento y experiencia</h2><div className={styles.links}><Link href="/estudiar">Abrir biblioteca →</Link><Link href="/mis-registros">Ver mis registros →</Link><Link href="/ajustes">Datos y ajustes →</Link></div><FavoriteList/></section>
 </div>;
}

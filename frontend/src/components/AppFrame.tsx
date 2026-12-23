"use client";
import { usePathname } from "next/navigation";
import Link from "next/link";
import Navigation from "./Navigation";
import { navigationGroup, primaryNavigation } from "@/lib/navigation";
export default function AppFrame({ children }: { children: React.ReactNode }) {
 const pathname=usePathname();
 const guide=pathname==="/yo-soy"?null:<Link href="/yo-soy" style={{display:"block",width:"fit-content",margin:"12px auto",padding:"11px 18px",borderRadius:28,border:"1px solid #8f764c",background:"#111828",color:"#f7d999",fontSize:15}}>♫ Isabella C · YO SOY</Link>;
 if(pathname==="/"||pathname==="/landing")return <main>{guide}{children}</main>;
 const parent=primaryNavigation.find(n=>n.href===navigationGroup(pathname));
 const hub=primaryNavigation.some(n=>n.href===pathname)||pathname==="/ajustes";
 return <div className="rl-frame"><a href="#contenido" className="rl-skip">Ir al contenido</a><Navigation/>
 <main id="contenido" className={`rl-main ${hub?"rl-main--hub":"rl-main--module"}`}>
 {!hub&&parent&&<div className="rl-module-location"><Link href={parent.href}>Volver a {parent.label.toLocaleLowerCase("es")}</Link></div>}
 {guide}{children}</main></div>;
}

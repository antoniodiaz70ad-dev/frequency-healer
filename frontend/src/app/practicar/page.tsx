import CollectionPage from "@/components/navigation/CollectionPage";
import QuickPractice from "@/components/practice/QuickPractice";
import Link from "next/link";
export default function Page(){return <CollectionPage group="practicar" title="Practicar" description="Elige, escucha una muestra y practica a tu ritmo."><Link className="fh-action fh-action--secondary" href="/bioenergy-lab">Bioenergy Lab · Creador 33</Link><QuickPractice/></CollectionPage>;}

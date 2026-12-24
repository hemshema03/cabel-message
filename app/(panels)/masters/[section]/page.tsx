import {Suspense} from 'react';
import {notFound} from 'next/navigation';
import Workspace from '@/src/components/layout/Workspace';
const sections=['monthly-plans','add-on-channels','collection-agents','streets','whatsapp-templates'];
async function MastersSection({params}:{params:Promise<{section:string}>}){
 const {section}=await params;
 if(!sections.includes(section))notFound();
 return <Workspace panelOverride="masters" masterSection={section}/>;
}
export default function MastersSectionPage({params}:{params:Promise<{section:string}>}){
 return <Suspense fallback={<p>Loading...</p>}><MastersSection params={params}/></Suspense>;
}

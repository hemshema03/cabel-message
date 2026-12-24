import {Suspense} from 'react';
import Workspace from '@/src/components/layout/Workspace';
import {notFound} from 'next/navigation';
async function PanelContent({params}:{params:Promise<{panel:string}>}){
 const {panel}=await params;
 if(panel==='unpaid')notFound();
 return <Workspace/>;
}
export default function PanelPage({params}:{params:Promise<{panel:string}>}){
 return <Suspense fallback={<p>Loading...</p>}><PanelContent params={params}/></Suspense>;
}

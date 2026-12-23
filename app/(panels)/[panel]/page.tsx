import Workspace from '@/src/components/layout/Workspace';
import {notFound} from 'next/navigation';

export default async function PanelPage({params}:{params:Promise<{panel:string}>}){
 const {panel}=await params;
 if(panel==='unpaid')notFound();
 return <Workspace/>;
}

import {Suspense} from 'react';
import Workspace from '@/src/components/layout/Workspace';
async function CampaignContent({params}:{params:Promise<{campaignId:string}>}){
 const {campaignId}=await params;
 return <Workspace campaignId={campaignId}/>;
}
export default function CampaignPage({params}:{params:Promise<{campaignId:string}>}){
 return <Suspense fallback={<p>Loading...</p>}><CampaignContent params={params}/></Suspense>;
}

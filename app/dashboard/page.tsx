import {Suspense} from 'react';
import {connection} from 'next/server';
import {redirect} from 'next/navigation';
import {authorized} from '@/lib/db';
import Workspace from '@/src/components/layout/Workspace';
import QueueContinuation from '@/src/components/layout/QueueContinuation';

async function AuthorizedDashboard(){
 await connection();
 try{await authorized();}catch{redirect('/login');}
 const now=new Date().toISOString();
 return <><QueueContinuation/><Workspace panelOverride="dashboard" dashboardNow={now}/></>;
}
export default function DashboardPage(){
 return <Suspense fallback={<p>Loading...</p>}><AuthorizedDashboard/></Suspense>;
}

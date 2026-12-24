import {Suspense} from 'react';
import {connection} from 'next/server';
import {authorized} from '@/lib/db';
import {redirect} from 'next/navigation';
import QueueContinuation from '@/src/components/layout/QueueContinuation';

async function AuthorizedContent({children}:{children:React.ReactNode}){
 await connection();
 try{await authorized();}catch{redirect('/login');}
 return <><QueueContinuation/>{children}</>;
}
export default function Layout({children}:{children:React.ReactNode}){
 return <Suspense fallback={<p>Loading...</p>}><AuthorizedContent>{children}</AuthorizedContent></Suspense>;
}

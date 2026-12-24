"use client";
import Link from 'next/link';
import {useState} from 'react';
import {useFetchCustomers} from '@/src/queries/customerQueries';
import ConnectIcon from './ConnectIcon';
export default function HeaderSearch(){
 const [search,setSearch]=useState('');
 const term=search.trim().toLowerCase();
 const query=useFetchCustomers(term.length>0,30000);
 const matches=term ? (query.data?.accounts??[]).filter(row=>[row.name,row.phone,row.customer_code,row.profile?.mobile].some(value=>value?.toLowerCase().includes(term))).slice(0,8) : [];
 return <div className="connect-search"><ConnectIcon name="search"/><input aria-label="Search customers by name, mobile or ID" placeholder="Search by name, mobile or ID" value={search} onChange={e=>setSearch(e.target.value)} onKeyDown={e=>{if(e.key==='Escape')setSearch('')}}/>{term && <div className="connect-search-results">{query.isPending?<p>Searching customers…</p>:query.isError?<p>Unable to load customers.</p>:matches.length?matches.map(row=><Link href={`/accounts?search=${encodeURIComponent(row.customer_code)}`} key={row.id} onClick={()=>setSearch('')}><strong>{row.name}</strong><span>{row.customer_code} · {row.phone}</span></Link>):<p>No matching customers.</p>}</div>}</div>;
}

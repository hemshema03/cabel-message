"use client";
import Button from '@/src/components/common/Button';
import ConnectIcon from '@/src/components/layout/ConnectIcon';
import Link from 'next/link';
import {useFetchCustomers} from '@/src/queries/customerQueries';
import './dashboard.css';
const currency = new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2});
const monthParts = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit'});
function monthOf(date:Date){const parts=monthParts.formatToParts(date);return `${parts.find(p=>p.type==='year')?.value}-${parts.find(p=>p.type==='month')?.value}`;}
export default function Dashboard({initialNow}:{initialNow:string}){
 const query=useFetchCustomers();
 const accounts=query.data?.accounts??[];
 const unpaid=accounts.filter(row=>Number(row.balance)>0);
 const currentMonth=monthOf(new Date(initialNow));
 const newCustomers=accounts.filter(row=>row.created_at&&monthOf(new Date(row.created_at))===currentMonth);
 const agents=new Map<string,typeof accounts>();
 for(const master of query.data?.masters??[]){
  if(master.kind==='agent'&&master.name.trim())agents.set(master.name.trim(),[]);
 }
 for(const account of accounts){
  const agent=account.profile?.agent?.trim();
  if(!agent)continue;
  const group=agents.get(agent)??[];
  group.push(account);
  agents.set(agent,group);
 }
 const agentGroups=[...agents.entries()].sort(([a],[b])=>a.localeCompare(b));
 const cards=[
  {title:'Active customers',value:accounts.filter(row=>row.is_active).length.toLocaleString('en-IN'),icon:'users' as const,color:'blue'},
  {title:'Unpaid customers',value:unpaid.length.toLocaleString('en-IN'),icon:'clock' as const,color:'orange'},
  {title:'Amount due',value:currency.format(accounts.reduce((sum,row)=>sum+Number(row.balance),0)),icon:'wallet' as const,color:'red'},
  {title:'New customers',value:newCustomers.length.toLocaleString('en-IN'),icon:'userPlus' as const,color:'blue',note:'This month · India time'},
  {title:'Installation amount',value:currency.format(newCustomers.reduce((sum,row)=>sum+Number(row.profile?.installation_amount||0),0)),icon:'rupee' as const,color:'green',note:'New customers this month'},
 ];
 return <div className="dashboard-design">
  <div className="dashboard-heading"><div><h1>Dashboard</h1><p>{new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Kolkata'}).format(new Date(initialNow))}</p></div><div className="dashboard-actions"><Link className="dashboard-button dashboard-button-primary" href="/accounts?filter=unpaid"><ConnectIcon name="plus"/>Record payment</Link><Link className="dashboard-button" href="/accounts?action=add"><ConnectIcon name="userPlus"/>Add customer</Link><details className="dashboard-more"><summary className="dashboard-button dashboard-button-plain">More<ConnectIcon name="chevron"/></summary><div><Link href="/accounts">Customer list</Link><Link href="/history">Message history</Link><Link href="/masters">Masters</Link></div></details></div></div>
  {query.isPending?<p role="status">Loading dashboard…</p>:query.isError?<div className="dashboard-panel" role="alert"><p>{query.error.message}</p><Button className="dashboard-button" onClick={()=>query.refetch()}>Try again</Button></div>:<>
   <section aria-label="Current account summary" className="dashboard-cards">{cards.map(card=><div className="dashboard-card" key={card.title}><div><h2>{card.title}</h2><ConnectIcon name={card.icon} className={`dashboard-${card.color}`}/></div><strong className={card.color==='red'||card.color==='green'?`dashboard-${card.color}`:''}>{card.value}</strong>{card.note&&<span className="dashboard-unavailable">{card.note}</span>}</div>)}</section>
   <section className="dashboard-panel area-overview" aria-labelledby="agent-overview-title">
    <div className="agent-overview-heading"><div><h2 id="agent-overview-title">Collection agent overview</h2>
    <p className="area-overview-intro">Select an agent to view their unpaid customers.</p></div><span className="agent-overview-count">{agentGroups.length.toLocaleString('en-IN')} agents</span></div>
    <div className="agent-table-wrap"><table className="agent-table"><thead><tr><th>Collection agent</th><th>Unpaid customers</th><th>Outstanding balance</th></tr></thead><tbody>
     {agentGroups.map(([agent,customers])=>{
      const owing=customers.filter(customer=>Number(customer.balance)>0);
      const outstanding=owing.reduce((sum,customer)=>sum+Number(customer.balance),0);
      const href=`/accounts?filter=unpaid&agent=${encodeURIComponent(agent)}`;
      return <tr key={agent}><td><Link href={href} className="agent-name-link"><span className="agent-avatar" aria-hidden="true">{Array.from(agent).slice(0,2).join('').toLocaleUpperCase()}</span><span>{agent}</span></Link></td><td><Link href={href} aria-label={`${owing.length} unpaid customers for ${agent}`}><span className="agent-unpaid-count">{owing.length.toLocaleString('en-IN')}</span></Link></td><td><Link href={href} className="agent-balance" aria-label={`${currency.format(outstanding)} outstanding for ${agent}`}>{currency.format(outstanding)}</Link></td></tr>;
     })}
    </tbody></table></div>
    {!agentGroups.length&&<p className="area-empty">No collection agents or customers available yet.</p>}
   </section>
  </>}
 </div>;
}

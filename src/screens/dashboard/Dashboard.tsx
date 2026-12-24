"use client";
import Button from '@/src/components/common/Button';
import Input from '@/src/components/common/Input';
import ConnectIcon from '@/src/components/layout/ConnectIcon';
import Link from 'next/link';
import {useState} from 'react';
import {useFetchCustomers} from '@/src/queries/customerQueries';
import './dashboard.css';
const currency = new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2});
const monthParts = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit'});
function monthOf(date:Date){const parts=monthParts.formatToParts(date);return `${parts.find(p=>p.type==='year')?.value}-${parts.find(p=>p.type==='month')?.value}`;}
export default function Dashboard({initialNow}:{initialNow:string}){
 const [month,setMonth]=useState(()=>monthOf(new Date(initialNow)));
 const [tab,setTab]=useState<'recent'|'monthly'>('recent');
 const query=useFetchCustomers();
 const accounts=query.data?.accounts??[];
 const added=accounts.filter(row=>row.created_at&&monthOf(new Date(row.created_at))===month).sort((a,b)=>(b.created_at??'').localeCompare(a.created_at??''));
 const unpaid=accounts.filter(row=>Number(row.balance)>0);
 const cards=[
  {title:'Total customers',value:accounts.length.toLocaleString('en-IN'),icon:'users' as const,color:'blue'},
  {title:'Unpaid customers',value:unpaid.length.toLocaleString('en-IN'),icon:'clock' as const,color:'orange'},
  {title:'Amount due',value:currency.format(accounts.reduce((sum,row)=>sum+Number(row.balance),0)),icon:'wallet' as const,color:'red'},
  {title:'Collected today',value:'—',icon:'rupee' as const,color:'green'},
 ];
 return <div className="dashboard-design">
  <div className="dashboard-heading"><div><h1>Dashboard</h1><p>{new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Kolkata'}).format(new Date(initialNow))}</p></div><div className="dashboard-actions"><Link className="dashboard-button dashboard-button-primary" href="/accounts?filter=unpaid"><ConnectIcon name="plus"/>Record payment</Link><Link className="dashboard-button" href="/accounts?action=add"><ConnectIcon name="userPlus"/>Add customer</Link><details className="dashboard-more"><summary className="dashboard-button dashboard-button-plain">More<ConnectIcon name="chevron"/></summary><div><Link href="/accounts">Customer list</Link><Link href="/history">Message history</Link><Link href="/masters">Masters</Link></div></details></div></div>
  {query.isPending?<p role="status">Loading dashboard…</p>:query.isError?<div className="dashboard-panel" role="alert"><p>{query.error.message}</p><Button className="dashboard-button" onClick={()=>query.refetch()}>Try again</Button></div>:<>
   <section aria-label="Current account summary" className="dashboard-cards">{cards.map(card=><div className="dashboard-card" key={card.title}><div><h2>{card.title}</h2><ConnectIcon name={card.icon} className={`dashboard-${card.color}`}/></div><strong className={card.color==='red'||card.color==='green'?`dashboard-${card.color}`:''}>{card.value}</strong>{card.title==='Collected today'&&<span className="dashboard-unavailable">Payment totals unavailable</span>}</div>)}</section>
   <section className="dashboard-panel"><div className="dashboard-tabs"><div className="dashboard-tab-list" role="tablist" aria-label="Dashboard summary"><Button role="tab" aria-selected={tab==='recent'} className={tab==='recent'?'active':''} onClick={()=>setTab('recent')}>Recent payments</Button><Button role="tab" aria-selected={tab==='monthly'} className={tab==='monthly'?'active':''} onClick={()=>setTab('monthly')}>Monthly summary</Button></div><span className="dashboard-view-all" title="Payment history is not available">View all <ConnectIcon name="arrow"/></span></div>
   {tab==='recent'?<div className="dashboard-table-wrap"><table className="dashboard-table"><thead><tr><th>Customer</th><th>Time</th><th>Method</th><th>Amount</th></tr></thead><tbody><tr><td colSpan={4} className="dashboard-empty">Payment history is not available in the current system.</td></tr></tbody></table></div>:<div className="dashboard-monthly"><p>Monthly payment history is not available in the current system.</p><div className="dashboard-monthly-heading"><div><h2>New customers</h2><p>Customers created in the selected month (India time).</p></div><label className="sv-label">Month<Input className="sv-field" type="month" value={month} onChange={e=>setMonth(e.target.value)}/></label></div><div className="dashboard-monthly-stats"><p><strong>{added.length}</strong> customers added</p><p><strong>{currency.format(added.reduce((sum,row)=>sum+Number(row.profile?.installation_amount||0),0))}</strong> installation amount</p></div>{added.length?<div className="dashboard-table-wrap"><table className="dashboard-table"><thead><tr><th>Customer ID</th><th>Name</th><th>Area</th><th>Created</th><th>Current outstanding</th></tr></thead><tbody>{added.map(row=><tr key={row.id}><td>{row.customer_code}</td><td>{row.name}</td><td>{row.area||'—'}</td><td>{new Date(row.created_at!).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata'})}</td><td>{currency.format(Number(row.balance))}</td></tr>)}</tbody></table></div>:<p>No customers were added in this month.</p>}</div>}
   </section>
  </>}
 </div>;
}

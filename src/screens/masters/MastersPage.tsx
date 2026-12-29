'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import toast from 'react-hot-toast';
import Button from '@/src/components/common/Button';
import Input from '@/src/components/common/Input';
import Dropdown from '@/src/components/common/Dropdown';
import ConnectIcon from '@/src/components/layout/ConnectIcon';
import {HistoryIcon} from '@/src/screens/history/components/HistoryUI';
import {useFetchCustomers,useSaveCustomerAccounts} from '@/src/queries/customerQueries';
import type {Master,Street} from '@/lib/customer-profiles';
import MastersDrawer from './MastersDrawer';
import TemplateMaster from './TemplateMaster';
const sections={
 'monthly-plans':{title:'Monthly plans',singular:'plan',kind:'plan',icon:'package'},
 'add-on-channels':{title:'Add-on channels',singular:'channel',kind:'channel',icon:'tv'},
 'collection-agents':{title:'Collection agents',singular:'agent',kind:'agent',icon:'user'},
 'streets':{title:'Streets',singular:'street',kind:'street',icon:'pin'},
} as const;
type Section=keyof typeof sections;
const money=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'});
type Draft={original?:string;id?:string;name:string;amount:string;area:string;city:string};
const empty:Draft={name:'',amount:'',area:'',city:''};
function DeleteDialog({name,onCancel,onConfirm,busy,error}:{name:string;onCancel:()=>void;onConfirm:()=>void;busy:boolean;error:string}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const dialog=ref.current;if(dialog&&!dialog.open)dialog.showModal();return()=>{if(dialog?.open)dialog.close()};},[]);
 return <dialog ref={ref} className="masters-confirm" onCancel={e=>{e.preventDefault();if(!busy)onCancel()}} aria-labelledby="delete-master-title"><h2 id="delete-master-title">Delete {name}?</h2><p>Items assigned to customers cannot be deleted. This action cannot be undone.</p>{error&&<p role="alert" className="masters-error">{error}</p>}<div className="masters-form-footer" style={{padding:'18px 0 0',border:0}}><Button type="button" className="history-button" disabled={busy} onClick={onCancel}>Cancel</Button><Button type="button" className="history-button masters-delete" disabled={busy} loading={busy} onClick={onConfirm}>Delete</Button></div></dialog>;
}
export default function MastersPage({section}:{section:string}){
 if(section==='whatsapp-templates')return <TemplateMaster/>;
 if(!(section in sections))return null;
 return <RecordsPage config={sections[section as Section]}/>;
}
function RecordsPage({config}:{config:(typeof sections)[Section]}){
 const query=useFetchCustomers();const save=useSaveCustomerAccounts();const cache=useQueryClient();
 const [search,setSearch]=useState('');const [area,setArea]=useState('');const [city,setCity]=useState('');const [page,setPage]=useState(0);
 const [draft,setDraft]=useState<Draft|null>(null);const [initial,setInitial]=useState('');const [error,setError]=useState('');const [deleting,setDeleting]=useState<{name:string;id?:string}|null>(null);
 const isStreet=config.kind==='street';const priced=config.kind==='plan'||config.kind==='channel';
 const items=isStreet?(query.data?.streets??[]):(query.data?.masters??[]).filter(item=>item.kind===config.kind);
 const filtered=items.filter(item=>item.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())&&(!isStreet||(('area'in item)&&(!area||item.area===area)&&(!city||item.city===city))));
 const last=Math.max(0,Math.ceil(filtered.length/25)-1),current=Math.min(page,last);
 const areas=[...new Set((query.data?.streets??[]).map(item=>item.area).filter(Boolean))].sort();const cities=[...new Set((query.data?.streets??[]).map(item=>item.city).filter(Boolean))].sort();
 function open(item?:Master|Street){const value=item?{...empty,original:item.name,name:item.name,...('id' in item?{id:item.id,area:item.area,city:item.city}:{amount:String(item.amount)})}:{...empty};setDraft(value);setInitial(JSON.stringify(value));setError('');}
 async function run(payload:unknown,onSuccess:()=>void){setError('');try{const result=await save.mutateAsync(payload);onSuccess();toast.success(result.message);await cache.invalidateQueries({predicate:q=>['customer-accounts','unpaid-accounts','collection-agents','campaign-details'].includes(String(q.queryKey[0]))});}catch(e){setError(e instanceof Error?e.message:'Unable to save.');}}
 function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();if(!draft||save.isPending)return;const name=draft.name.trim();if(!name){setError(`Enter a ${config.singular} name.`);return;}let payload:unknown;
  if(isStreet)payload={action:draft.id?'edit-street':'street',id:draft.id,name,area:draft.area.trim(),city:draft.city.trim()};
  else if(draft.original&&config.kind==='agent')payload={action:'rename-agent',oldName:draft.original,newName:name};
  else if(draft.original)payload={action:'edit-priced-master',kind:config.kind,oldName:draft.original,name,amount:Number(draft.amount)};
  else payload={action:'master',kind:config.kind,name,amount:priced?Number(draft.amount):0};
  void run(payload,()=>setDraft(null));
 }
 const dirty=!!draft&&JSON.stringify(draft)!==initial;
 function close(){if(!dirty||window.confirm('Discard your unsaved changes?')){setDraft(null);setError('');}}
 return <div className="history-ui masters-page"><div className="masters-header"><div><div className="masters-breadcrumb">Masters &rsaquo; {config.title}</div><div className="masters-header-title"><ConnectIcon name={config.icon}/><h1>{config.title}</h1></div></div><Button className="history-button history-button-solid" disabled={query.isPending||!!query.error||(isStreet&&query.data?.streetsAvailable===false)} onClick={()=>open()}><ConnectIcon name="plus"/>Add {config.singular}</Button></div>
 <section className="history-card"><div className="history-card-pad"><div className="masters-toolbar"><div className="history-search"><HistoryIcon name="search"/><Input className="history-field" aria-label={`Search ${config.singular} name`} placeholder={`Search ${config.singular} name`} value={search} onChange={e=>{setSearch(e.target.value);setPage(0)}}/></div>{isStreet&&<><Dropdown className="history-field" aria-label="Filter by area" value={area} onChange={e=>{setArea(e.target.value);setPage(0)}}><option value="">All areas</option>{areas.map(v=><option key={v}>{v}</option>)}</Dropdown><Dropdown className="history-field" aria-label="Filter by city" value={city} onChange={e=>{setCity(e.target.value);setPage(0)}}><option value="">All cities</option>{cities.map(v=><option key={v}>{v}</option>)}</Dropdown><Button className="history-button" onClick={()=>{setSearch('');setArea('');setCity('');setPage(0)}}><HistoryIcon name="reset"/>Clear filters</Button></>}<span className="masters-count">{filtered.length} {filtered.length===1?'record':'records'}</span></div></div>
 {query.isPending?<p className="masters-empty" role="status">Loading {config.title.toLowerCase()}...</p>:query.error?<div className="masters-empty" role="alert">{query.error.message} <Button className="history-button" onClick={()=>query.refetch()}>Retry</Button></div>:isStreet&&!query.data?.streetsAvailable?<p className="masters-empty" role="status">Street setup is pending for this database.</p>:<><div className="history-table-wrap"><table className="history-table masters-table"><thead><tr><th>{isStreet?'Street':`${config.singular} name`}</th>{isStreet?<><th>Area</th><th>City</th></>:priced&&<th className="amount">Monthly amount</th>}<th>Actions</th></tr></thead><tbody>{filtered.slice(current*25,current*25+25).map(item=><tr key={'id'in item?item.id:item.name}><td><div className="masters-name">{config.kind==='agent'?<span className="masters-avatar">{Array.from(item.name.trim()).slice(0,2).join('').toLocaleUpperCase()}</span>:<ConnectIcon name={config.icon}/>}<span>{item.name}</span></div></td>{isStreet&&'area'in item?<><td>{item.area}</td><td>{item.city}</td></>:priced&&'amount'in item?<td className="amount">{money.format(item.amount)}</td>:null}<td><div className="masters-actions"><Button type="button" className="history-button history-button-primary" onClick={()=>open(item)}><ConnectIcon name="pencil"/>Edit</Button>{(priced||isStreet)&&<Button type="button" className="history-button history-button-icon" aria-label={`Delete ${item.name}`} title="Delete" onClick={()=>{setError('');setDeleting({name:item.name,id:'id' in item?item.id:undefined})}}><HistoryIcon name="trash"/></Button>}</div></td></tr>)}</tbody></table></div>{!filtered.length&&<p className="masters-empty">{items.length?'No records match your filters.':`No ${config.title.toLowerCase()} yet.`}</p>}<div className="history-pagination"><span className="history-muted">{filtered.length} records</span><div className="flex items-center gap-3"><Button className="history-button" disabled={!current} onClick={()=>setPage(current-1)}><HistoryIcon name="chevronLeft"/>Previous</Button><span>Page {current+1} of {last+1}</span><Button className="history-button" disabled={current>=last} onClick={()=>setPage(current+1)}>Next<HistoryIcon name="chevronRight"/></Button></div></div></>}
 {priced&&<div className="masters-note"><HistoryIcon name="info"/><p>{config.kind==='plan'?'Changing a plan amount applies to future selections. Existing customer rents stay unchanged.':"Changing a channel amount updates assigned customers' future charges."}</p></div>}</section>
 {draft&&<MastersDrawer title={`${draft.original?'Edit':'Add'} ${config.singular}`} dirty={dirty} onClose={()=>{setDraft(null);setError('')}}><form className="masters-form" onSubmit={submit}><div className="masters-form-body"><label className="masters-form-label">{isStreet?'Street':config.singular[0].toUpperCase()+config.singular.slice(1)} name<Input className="history-field" autoFocus required maxLength={isStreet?1000:200} value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/></label>{priced&&<label className="masters-form-label">Monthly amount (INR)<Input className="history-field" type="number" required min="0" max="9999999999" step="0.01" value={draft.amount} onChange={e=>setDraft({...draft,amount:e.target.value})}/></label>}{isStreet&&<><label className="masters-form-label">Area<Input className="history-field" required maxLength={1000} value={draft.area} onChange={e=>setDraft({...draft,area:e.target.value})}/></label><label className="masters-form-label">City<Input className="history-field" required maxLength={1000} value={draft.city} onChange={e=>setDraft({...draft,city:e.target.value})}/></label></>}{error&&<p role="alert" className="masters-error">{error}</p>}</div><div className="masters-form-footer"><Button type="button" className="history-button" disabled={save.isPending} onClick={close}>Cancel</Button><Button className="history-button history-button-solid" disabled={save.isPending} loading={save.isPending}>{draft.original?'Update':'Save'} {config.singular}</Button></div></form></MastersDrawer>}
 {deleting&&<DeleteDialog name={deleting.name} busy={save.isPending} error={error} onCancel={()=>{setDeleting(null);setError('')}} onConfirm={()=>void run(isStreet?{action:'delete-street',id:deleting.id}:{action:'delete-priced-master',kind:config.kind,oldName:deleting.name},()=>setDeleting(null))}/>}
 </div>;
}

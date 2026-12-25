'use client';
import Button from '@/src/components/common/Button';
import Dropdown from '@/src/components/common/Dropdown';
import Input from '@/src/components/common/Input';
import ConnectIcon from '@/src/components/layout/ConnectIcon';
import {HistoryIcon} from '@/src/screens/history/components/HistoryUI';
import {useState,type FormEvent} from 'react';
import toast from 'react-hot-toast';
import {useFetchTemplateMaster,useSaveTemplateMaster} from '@/src/queries/settingsQueries';
import {templateSettingsSchema,type CatalogTemplate} from '@/lib/template-master';
import MastersDrawer from './MastersDrawer';
const fields=[{value:'paid_amount',label:'Amount received (receipt)'},{value:'name',label:'Customer name'},{value:'customer_code',label:'Customer ID / STB number'},{value:'phone',label:'Customer mobile number'},{value:'area',label:'Customer area'},{value:'amount',label:'Outstanding amount'},{value:'gpay',label:'GPay number (Settings)'},{value:'link',label:'Payment link (Settings)'}] as const;
const examples:Record<string,string>={paid_amount:'[Amount received]',name:'[Customer name]',customer_code:'[Customer ID]',phone:'[Mobile number]',area:'[Area]',amount:'[Outstanding amount]',gpay:'[GPay number]',link:'[Payment link]'};
export default function TemplateMaster(){
 const query=useFetchTemplateMaster();const [draft,setDraft]=useState<CatalogTemplate|null>(null);const [initial,setInitial]=useState('');
 const [search,setSearch]=useState('');const [type,setType]=useState('');const [status,setStatus]=useState('');const [expanded,setExpanded]=useState<Record<string,boolean>>({});const [page,setPage]=useState(0);
 const save=useSaveTemplateMaster(()=>{setDraft(null);toast.success('Template settings saved.');});
 function messageType(item:CatalogTemplate){
  if(item.fields.includes('paid_amount'))return 'receipt';
  return item.unpaid?'payment':'general';
 }
 const items=(query.data??[]).filter(item=>`${item.label} ${item.id}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())&&(!type||type===messageType(item))&&(!status||(status==='active')===item.active));
 const last=Math.max(0,Math.ceil(items.length/12)-1),current=Math.min(page,last);
 function open(item:CatalogTemplate){
  const value=item.fields.includes('')?{...item,active:true}:item;
  setDraft(value);
  setInitial(JSON.stringify(value));
  save.reset();
 }
 const dirty=!!draft&&JSON.stringify(draft)!==initial;
 function close(){if(!dirty||window.confirm('Discard your unsaved changes?')){setDraft(null);save.reset();}}
 function selectField(index:number,field:string){
  if(!draft)return;
  const next=[...draft.fields];
  next[index]=field;
  setDraft({...draft,fields:next});
 }
 function submit(event:FormEvent){
  event.preventDefault();
  if(!draft||save.isPending)return;
  const {id,fields,unpaid,active}=draft;
  const settings=templateSettingsSchema.safeParse({id,fields,unpaid,active});
  if(!settings.success){toast.error('Choose data for each variable.');return;}
  save.mutate(settings.data);
 }
 return <div className="history-ui masters-page"><div className="masters-header"><div><div className="masters-breadcrumb">Masters &rsaquo; WhatsApp templates</div><div className="masters-header-title"><ConnectIcon name="messages"/><h1>WhatsApp templates</h1></div><p className="masters-description">Approved templates from Fast2SMS. Choose which data fills each numbered variable.</p></div>
 <Button className="history-button history-button-primary" disabled={query.isFetching} onClick={()=>query.refetch()}>{query.isFetching?'Refreshing...':'Refresh from Fast2SMS'}</Button></div>
 <section className="history-card"><div className="history-card-pad"><div className="masters-toolbar"><div className="history-search"><HistoryIcon name="search"/><Input className="history-field" aria-label="Search templates" placeholder="Search template name or message ID" value={search} onChange={e=>{setSearch(e.target.value);setPage(0)}}/></div><Dropdown className="history-field" aria-label="Filter template type" value={type} onChange={e=>{setType(e.target.value);setPage(0)}}><option value="">All types</option><option value="payment">Payment reminder</option><option value="receipt">Payment receipt</option><option value="general">General message</option></Dropdown><Dropdown className="history-field" aria-label="Filter template status" value={status} onChange={e=>{setStatus(e.target.value);setPage(0)}}><option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></Dropdown><Button className="history-button" onClick={()=>{setSearch('');setType('');setStatus('');setPage(0)}}><HistoryIcon name="reset"/>Clear filters</Button><span className="masters-count">{items.length} {items.length===1?'template':'templates'}</span></div></div>
 {query.isLoading?<p className="masters-empty" role="status">Loading templates...</p>:query.error?<p className="masters-empty" role="alert">{query.error.message} <Button className="history-button" onClick={()=>query.refetch()}>Retry</Button></p>:<div className="history-card-pad"><div className="masters-template-list">{items.slice(current*12,current*12+12).map(item=>{const long=item.body.length>240;const shown=expanded[item.id]||!long?item.body:item.body.slice(0,240)+'…';return <article className="masters-template" key={item.id}><div className="masters-template-head"><div className="masters-template-title"><HistoryIcon name="message"/><div><h2>{item.label}</h2><p className="history-muted text-sm">Fast2SMS ID {item.id} &middot; {item.language}</p><div className="masters-template-meta"><span className="history-badge">{item.fields.includes('')?'Needs mapping':item.fields.includes('paid_amount')?'Payment receipt':item.unpaid?'Payment reminder':'General message'}</span><span className={`history-badge ${item.active?'history-badge-pink':'history-badge-outline'}`}>{item.active?'Active':'Inactive'}</span></div></div></div>{item.issue?<p className="masters-error">{item.issue}</p>:<Button className="history-button history-button-primary" onClick={()=>open(item)}>Configure</Button>}</div><p className="text-sm font-semibold mt-4">Message preview</p><p className="masters-template-preview">{shown}</p>{long&&<Button className="masters-preview-toggle" aria-expanded={!!expanded[item.id]} onClick={()=>setExpanded({...expanded,[item.id]:!expanded[item.id]})}>{expanded[item.id]?'Show less':'Show more'}</Button>}</article>})}</div>{!items.length&&<p className="masters-empty">{query.data?.length?'No templates match your filters.':'No approved templates found for this Fast2SMS number.'}</p>}<div className="history-pagination" style={{paddingLeft:0,paddingRight:0}}><span className="history-muted">{items.length} templates</span><div className="flex items-center gap-3"><Button className="history-button" disabled={!current} onClick={()=>setPage(current-1)}><HistoryIcon name="chevronLeft"/>Previous</Button><span>Page {current+1} of {last+1}</span><Button className="history-button" disabled={current>=last} onClick={()=>setPage(current+1)}>Next<HistoryIcon name="chevronRight"/></Button></div></div></div>}</section>
 {draft&&<MastersDrawer title="Configure template" wide dirty={dirty} onClose={()=>{setDraft(null);save.reset()}}>
  <form className="masters-form" onSubmit={submit}>
   <div className="masters-form-body">
    <h3 className="masters-section-title">{draft.label}</h3>
    <p className="masters-helper">Fast2SMS ID {draft.id} &middot; {draft.language}{draft.imageHeader?' \u00b7 Default image from Settings':''}{draft.paymentButton?' \u00b7 Payment button':''}</p>
    <div className="masters-preview">{draft.body}</div>
    <label className="masters-check">
     <Input type="checkbox" checked={draft.unpaid} disabled={draft.id==='51984'} onChange={e=>{
      const unpaid=e.target.checked;
      const incompatible=unpaid?'paid_amount':'amount';
      setDraft({...draft,unpaid,fields:draft.fields.map(field=>field===incompatible?'':field)});
     }}/>
     Payment reminder (uses unpaid balances)
    </label>
    {draft.id==='51984'&&<p className="masters-helper">Payment request uses customer name, outstanding amount and GPay number in that order.</p>}
    {draft.fields.length>0&&<fieldset className="grid gap-3">
     <legend className="font-semibold text-sm mb-2">Variable mapping</legend>
     {draft.fields.map((value,index)=><label key={index} className="masters-variable">
      <span>{'{{'+(index+1)+'}}'}</span>
      <Dropdown required disabled={draft.id==='51984'&&!!value} className="history-field" value={value} onChange={e=>selectField(index,e.target.value)}>
       <option value="" disabled>Choose data</option>
       {fields.filter(field=>field.value==='amount'?draft.unpaid:field.value!=='paid_amount'||!draft.unpaid).map(field=>
        <option key={field.value} value={field.value}>{field.label}</option>)}
      </Dropdown>
     </label>)}
    </fieldset>}
    <label className="masters-check">
     <Input type="checkbox" checked={draft.active} onChange={e=>setDraft({...draft,active:e.target.checked})}/>
     Available for new messages
    </label>
    <h3 className="masters-section-title">Message preview</h3>
    <div className="masters-preview">{draft.body.replace(/{{(\d+)}}/g,(match,key)=>examples[draft.fields[Number(key)-1]]??match)}</div>
    {save.error&&<p role="alert" className="masters-error">{save.error.message}</p>}
   </div>
   <div className="masters-form-footer">
    <Button type="button" className="history-button" disabled={save.isPending} onClick={close}>Cancel</Button>
    <Button type="submit" className="history-button history-button-primary" disabled={save.isPending} loading={save.isPending}>Save settings</Button>
   </div>
  </form>
 </MastersDrawer>}
 </div>;
}

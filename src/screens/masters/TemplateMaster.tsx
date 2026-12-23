'use client';
import Button from '@/src/components/common/Button';
import Dropdown from '@/src/components/common/Dropdown';
import Input from '@/src/components/common/Input';
import {useState,type FormEvent} from 'react';
import {useFetchTemplateMaster,useSaveTemplateMaster} from '@/src/queries/settingsQueries';
import type {MasterTemplate} from '@/lib/template-master';

const empty:MasterTemplate={id:'',label:'',body:'',unpaid:false,active:true};
const fields=[{value:'name',label:'Customer name'},{value:'customer_code',label:'Customer ID / STB number'},{value:'cin',label:'Customer CIN'},{value:'phone',label:'Customer mobile number'},{value:'area',label:'Customer area'},{value:'amount',label:'Outstanding amount'},{value:'gpay',label:'GPay number (Settings)'},{value:'link',label:'Payment link (Settings)'}] as const;
export default function TemplateMaster(){
 const query=useFetchTemplateMaster();
 const [draft,setDraft]=useState<MasterTemplate>(empty);
 const [editing,setEditing]=useState(false);
 const variables=[...draft.body.matchAll(/{{(\w+)}}/g)];
 function selectField(index:number,field:string){
  const match=variables[index];
  if(match.index===undefined||!field)return;
  setDraft({...draft,body:draft.body.slice(0,match.index)+'{{'+field+'}}'+draft.body.slice(match.index+match[0].length)});
 }
 const save=useSaveTemplateMaster(()=>{setDraft(empty);setEditing(false);});
 const submit=(event:FormEvent)=>{event.preventDefault();save.mutate({template:draft,editing});};
 return <section className="space-y-5">
  <div><h2 className="text-xl font-semibold">WhatsApp templates</h2><p className="mt-1 text-sm text-sv-muted">Add a template already approved in Fast2SMS. Its message text and variable order must match the approved template.</p></div>
  <form className="grid gap-4 rounded-sv border border-sv-border bg-white p-5" onSubmit={submit}>
   <h3 className="font-semibold">{editing?'Edit template':'Add template'}</h3>
   <div className="grid gap-4 sm:grid-cols-2">
    <label className="grid gap-1 text-sm font-medium">Fast2SMS message ID<Input className="sv-field" value={draft.id} disabled={editing||save.isPending} required inputMode="numeric" onChange={e=>setDraft({...draft,id:e.target.value})}/></label>
    <label className="grid gap-1 text-sm font-medium">Template name<Input className="sv-field" value={draft.label} required maxLength={120} onChange={e=>setDraft({...draft,label:e.target.value})}/></label>
   </div>
   <label className="grid gap-1 text-sm font-medium">Approved message text<textarea className="sv-field min-h-36" value={draft.body} required maxLength={4000} onChange={e=>setDraft({...draft,body:e.target.value})}/></label>
   <p className="text-sm text-sv-muted">Paste the approved text with its numbered variables, such as {'{{1}}'} and {'{{2}}'}, then choose the data for each variable below. You can also add a variable at the end of the text.</p>
   <Button type="button" className="sv-button w-fit border-sv-border bg-white" onClick={()=>setDraft({...draft,body:draft.body+'{{'+(variables.length+1)+'}}'})}>Add variable</Button>
   {variables.length>0&&<fieldset className="grid gap-3 rounded-lg border border-sv-border p-4"><legend className="px-1 text-sm font-semibold">Variable data</legend>
    {variables.map((match,index)=><label key={index} className="grid gap-1 text-sm font-medium sm:grid-cols-[10rem_1fr] sm:items-center">Variable {index+1}
     <Dropdown className="sv-field" value={fields.some(field=>field.value===match[1])?match[1]:''} onChange={event=>selectField(index,event.target.value)}>
      <option value="" disabled>Choose data</option>
      {fields.filter(field=>field.value!=='amount'||draft.unpaid).map(field=><option value={field.value} key={field.value}>{field.label}</option>)}
     </Dropdown>
    </label>)}
   </fieldset>}
   <p className="text-sm text-sv-muted">Customer details come from the customer record or uploaded file. Make sure the selected detail is present for each recipient. Outstanding amount is available for payment reminders. Template 51984 keeps its image and payment button and must use customer name, outstanding amount and GPay number in that order. Other templates support text only.</p>
   <label className="flex items-center gap-2 text-sm"><Input type="checkbox" checked={draft.unpaid} onChange={e=>setDraft({...draft,unpaid:e.target.checked})}/> Payment reminder (uses unpaid balances)</label>
   <label className="flex items-center gap-2 text-sm"><Input type="checkbox" checked={draft.active} onChange={e=>setDraft({...draft,active:e.target.checked})}/> Available for new messages</label>
   {save.error&&<p role="alert" className="text-red-700">{save.error.message}</p>}
   <div className="flex gap-2"><Button className="sv-button bg-sv-primary text-white" disabled={save.isPending}>{save.isPending?'Saving…':'Save template'}</Button>{editing&&<Button type="button" className="sv-button border-sv-border bg-white" onClick={()=>{setDraft(empty);setEditing(false);save.reset();}}>Cancel</Button>}</div>
  </form>
  {query.isLoading&&<p>Loading templates…</p>}
  {query.error&&<p role="alert">{query.error.message} <Button type="button" onClick={()=>query.refetch()}>Retry</Button></p>}
  {query.data?.length===0&&<p className="text-sm text-sv-muted">No additional templates yet.</p>}
  {query.data?.map(item=><article key={item.id} className="rounded-sv border border-sv-border bg-white p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold">{item.label}</h3><p className="text-sm text-sv-muted">ID {item.id} · {item.unpaid?'Payment reminder':'General message'} · {item.active?'Active':'Inactive'}</p></div><Button type="button" className="sv-button border-sv-border bg-white" onClick={()=>{setDraft(item);setEditing(true);save.reset();}}>Edit</Button></div><p className="mt-3 whitespace-pre-wrap text-sm">{item.body}</p></article>)}
 </section>;
}

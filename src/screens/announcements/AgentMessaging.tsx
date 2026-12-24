"use client";
import Button from '@/src/components/common/Button';
import CustomerGroupSelect from './CustomerGroupSelect';
import {useState} from 'react';
import {useAnnouncementAudience,useFetchCollectionAgents} from '@/src/queries/customerQueries';
import ImportRecipients from '@/src/screens/messaging/ImportRecipients';
export default function AgentMessaging({ready}:{ready:boolean}){
 const [agent,setAgent]=useState('');const [paused,setPaused]=useState(false);
 const agents=useFetchCollectionAgents();const audience=useAnnouncementAudience(agent,!paused);
 const group=<CustomerGroupSelect agents={agents.data??[]} disabled={agents.isLoading} value={agent} onChange={value=>{setAgent(value);setPaused(false)}}/>;
 if(paused||audience.isPending||audience.error||!audience.data?.length)return <div className="history-ui whatsapp-page-shell"><section className="history-card whatsapp-loading"><div className="whatsapp-config-grid">{group}</div>{paused?<Button className="history-button history-button-solid mt-4" onClick={()=>setPaused(false)}>Choose recipients &amp; template</Button>:audience.isPending?<p role="status" className="history-muted text-sm mt-4">Loading customers...</p>:audience.error?<p role="alert" className="whatsapp-error mt-4">{audience.error.message} <Button className="underline" onClick={()=>audience.refetch()}>Try again</Button></p>:<p className="whatsapp-notice mt-4">{agent?`No customers are assigned to ${agent}.`:'No customers found.'}</p>}{agents.error&&<p role="alert" className="whatsapp-error mt-4">Could not load agents. <Button className="underline" onClick={()=>agents.refetch()}>Try again</Button></p>}</section></div>;
 return <div className="whatsapp-page-shell">{agents.error&&<p role="alert" className="whatsapp-error">Could not load agents. <Button className="underline" onClick={()=>agents.refetch()}>Try again</Button></p>}<ImportRecipients key={agent} rows={audience.data} unpaid={false} ready={ready} targetAgent={agent} announcement groupControl={group} onCancel={()=>setPaused(true)}/></div>;
}

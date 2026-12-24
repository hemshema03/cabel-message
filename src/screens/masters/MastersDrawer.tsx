'use client';
import {useEffect,useRef,type ReactNode} from 'react';
import Button from '@/src/components/common/Button';
import {HistoryIcon} from '@/src/screens/history/components/HistoryUI';
export default function MastersDrawer({title,children,onClose,dirty=false,wide=false}:{title:string;children:ReactNode;onClose:()=>void;dirty?:boolean;wide?:boolean}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const dialog=ref.current;if(dialog&&!dialog.open)dialog.showModal();return()=>{if(dialog?.open)dialog.close();};},[]);
 useEffect(()=>{if(!dirty)return;const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[dirty]);
 function close(){if(!dirty||window.confirm('Discard your unsaved changes?'))onClose();}
 return <dialog ref={ref} className={`masters-drawer ${wide?'masters-drawer-wide':''}`} aria-labelledby="masters-drawer-title" onCancel={e=>{e.preventDefault();close();}}><div className="masters-drawer-header"><h2 id="masters-drawer-title">{title}</h2><Button type="button" className="history-button history-button-icon" aria-label="Close" onClick={close}><HistoryIcon name="cancel"/></Button></div>{children}</dialog>;
}

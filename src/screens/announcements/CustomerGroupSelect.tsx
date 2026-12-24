'use client';
import {Fragment,useEffect,useId,useRef,useState,type KeyboardEvent} from 'react';
import {createPortal} from 'react-dom';
import Button from '@/src/components/common/Button';
import {HistoryIcon} from '@/src/screens/history/components/HistoryUI';

export function filterCollectionAgents(agents:string[],search:string){
 const term=search.trim().normalize('NFC').toLocaleLowerCase();
 return agents.filter(name=>name.normalize('NFC').toLocaleLowerCase().includes(term));
}
export function customerGroupPosition(rect:Pick<DOMRect,'left'|'top'|'bottom'|'width'>,viewport:{width:number;height:number}){
 const gap=7,margin=8;const below=Math.max(0,viewport.height-rect.bottom-gap-margin),above=Math.max(0,rect.top-gap-margin);const placeAbove=below<220&&above>below;const width=Math.min(rect.width,Math.max(0,viewport.width-margin*2));const left=Math.max(margin,Math.min(rect.left,viewport.width-width-margin));
 return {left,width,maxHeight:Math.min(320,placeAbove?above:below),...(placeAbove?{bottom:viewport.height-rect.top+gap}:{top:rect.bottom+gap})};
}
function initials(name:string){
 const words=name.trim().split(/\s+/u).filter(Boolean);
 const grapheme=(word:string)=>typeof Intl.Segmenter==='function' ? [...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(word)][0]?.segment??'' : Array.from(word)[0]??'';
 return words.slice(0,2).map(grapheme).join('').toLocaleUpperCase();
}
export default function CustomerGroupSelect({agents,value,disabled,onChange}:{agents:string[];value:string;disabled:boolean;onChange:(value:string)=>void}){
 const [open,setOpen]=useState(false);const [search,setSearch]=useState('');const [active,setActive]=useState(0);
 const root=useRef<HTMLDivElement>(null);const input=useRef<HTMLInputElement>(null);const trigger=useRef<HTMLButtonElement>(null);const list=useRef<HTMLDivElement>(null);const popover=useRef<HTMLDivElement>(null);
 const [position,setPosition]=useState<{left:number;width:number;top?:number;bottom?:number;maxHeight:number}|null>(null);
 const id=useId();const listId=`${id}-options`;
 const filtered=filterCollectionAgents(agents,search);
 const options=['',...filtered];const activeIndex=Math.min(active,options.length-1);const optionId=(index:number)=>`${id}-option-${index}`;
 function measure(){const rect=trigger.current?.getBoundingClientRect();if(rect)setPosition(customerGroupPosition(rect,{width:window.innerWidth,height:window.innerHeight}));}
 useEffect(()=>{if(!open)return;input.current?.focus();const close=(event:PointerEvent)=>{const target=event.target as Node;if(!root.current?.contains(target)&&!popover.current?.contains(target))setOpen(false)};const reposition=()=>measure();document.addEventListener('pointerdown',close);window.addEventListener('resize',reposition);window.addEventListener('scroll',reposition,true);const observer=new ResizeObserver(reposition);if(trigger.current)observer.observe(trigger.current);return()=>{document.removeEventListener('pointerdown',close);window.removeEventListener('resize',reposition);window.removeEventListener('scroll',reposition,true);observer.disconnect();}},[open]);
 useEffect(()=>{if(open)list.current?.querySelector<HTMLElement>('[data-active="true"]')?.scrollIntoView({block:'nearest'});},[open,activeIndex]);
 function show(){setSearch('');setActive(0);measure();setOpen(true);}
 function choose(option:string){if(option!==value)onChange(option);setOpen(false);trigger.current?.focus();}
 function key(event:KeyboardEvent<HTMLInputElement>){
  if(event.nativeEvent.isComposing)return;
  if(event.key==='ArrowDown'){event.preventDefault();setActive(index=>Math.min(index+1,options.length-1));}
  else if(event.key==='ArrowUp'){event.preventDefault();setActive(index=>Math.max(index-1,0));}
  else if(event.key==='Home'){event.preventDefault();setActive(0);}
  else if(event.key==='End'){event.preventDefault();setActive(options.length-1);}
  else if(event.key==='Enter'){event.preventDefault();choose(options[activeIndex]);}
  else if(event.key==='Escape'){event.preventDefault();setOpen(false);trigger.current?.focus();}
  else if(event.key==='Tab')setOpen(false);
 }
 return <div className="customer-group" ref={root}>
  <span id={`${id}-label`} className="customer-group-label">Customer group</span>
  <Button ref={trigger} type="button" className="customer-group-trigger" aria-labelledby={`${id}-label ${id}-value`} aria-haspopup="listbox" aria-expanded={open} aria-controls={listId} disabled={disabled} onClick={()=>open?setOpen(false):show()} onKeyDown={event=>{if(!open&&['ArrowDown','ArrowUp'].includes(event.key)){event.preventDefault();show();}}}><HistoryIcon name="users" className="whatsapp-group-icon"/><span id={`${id}-value`}>{value||'All customers'}</span><HistoryIcon name="chevronDown" className={open?'customer-group-chevron-open':''}/></Button>
  {open && position && createPortal(<div ref={popover} className="customer-group-popover is-open" style={position}>
   <div className="customer-group-search"><HistoryIcon name="search"/><input ref={input} type="text" role="combobox" aria-label="Search collection agent" aria-expanded={open} aria-controls={listId} aria-activedescendant={open?optionId(activeIndex):undefined} autoComplete="off" placeholder="Search collection agent..." value={search} onChange={event=>{setSearch(event.target.value);setActive(0)}} onKeyDown={key}/></div>
   <div className="customer-group-options" ref={list} role="listbox" id={listId} aria-label="Customer groups">
    {options.map((option,index)=><Fragment key={option||'all'}><div id={optionId(index)} role="option" aria-selected={value===option} data-active={activeIndex===index} className={`customer-group-option ${value===option?'is-selected':''}`} onMouseMove={()=>setActive(index)} onClick={()=>choose(option)}>{option?<span className="customer-group-avatar" aria-hidden="true">{initials(option)}</span>:<span className="customer-group-all-icon"><HistoryIcon name="users"/></span>}<span className="customer-group-option-name">{option||'All customers'}</span>{value===option&&<HistoryIcon name="check"/>}</div>{index===0&&<div className="customer-group-heading" role="presentation">Collection agents</div>}</Fragment>)}
    {!filtered.length&&<p className="customer-group-empty">No agents found</p>}
   </div>
  </div>,document.body)}
 </div>;
}

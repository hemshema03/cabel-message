'use client';
import {useRef,useState,type ComponentPropsWithRef,type MouseEvent} from 'react';

type ButtonProps=ComponentPropsWithRef<'button'> & {variant?:'primary'|'secondary'|'danger';loading?:boolean};
const variants={primary:'sv-button bg-sv-primary text-white',secondary:'sv-button border-sv-border bg-white text-sv-text',danger:'sv-button bg-sv-red text-white'};

export function ButtonSpinner(){
 return <svg aria-hidden="true" className="mr-1 inline-block size-4 shrink-0 animate-spin align-[-0.125em] motion-reduce:animate-none" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3"/><path className="opacity-90" d="M12 3a9 9 0 0 1 9 9" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/></svg>;
}

export default function Button({variant,className,loading=false,disabled,onClick,children,...props}:ButtonProps){
 const [pending,setPending]=useState(false);
 const inFlight=useRef(false);
 const classes=[variant&&variants[variant],className].filter(Boolean).join(' ')||undefined;
 const isLoading=loading||pending;
 function click(event:MouseEvent<HTMLButtonElement>){
  if(inFlight.current||isLoading){event.preventDefault();return;}
  const result:unknown=onClick?.(event);
  if(result&&typeof (result as PromiseLike<unknown>).then==='function'){
   inFlight.current=true;setPending(true);
   void Promise.resolve(result).finally(()=>{inFlight.current=false;setPending(false);});
  }
 }
 return <button {...props} className={classes} disabled={disabled||isLoading} aria-busy={isLoading?true:props['aria-busy']} onClick={onClick?click:undefined}>
  {isLoading&&<ButtonSpinner/>}
  {children}
 </button>;
}

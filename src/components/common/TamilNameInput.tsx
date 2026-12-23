'use client';
import Button from '@/src/components/common/Button';
import Input from '@/src/components/common/Input';
import {useEffect,useId,useRef,useState} from 'react';

type Recognition = {
  lang:string; continuous:boolean; interimResults:boolean; maxAlternatives:number; processLocally?:boolean;
  start():void; stop():void; abort():void;
  onaudiostart:(()=>void)|null;
  onresult:((event:{results:ArrayLike<ArrayLike<{transcript:string}> & {isFinal:boolean}>})=>void)|null;
  onerror:((event:{error:string})=>void)|null;
  onend:(()=>void)|null;
};
type Engine = {new():Recognition; available?:(options:{langs:string[];processLocally:boolean})=>Promise<string>};
const speechErrors:Record<string,string>={
  'not-allowed':'Microphone access was denied. Allow it in the site permissions and try again.',
  'service-not-allowed':'This browser blocked its speech service. Try the microphone on your Tamil keyboard.',
  'audio-capture':'No microphone input is available. Check the selected microphone and its device permissions.',
  'no-speech':'No speech reached the recognizer. Check your microphone input and speak after “Listening in Tamil” appears.',
  network:'The browser could not reach its speech service. Check your connection or use your Tamil keyboard microphone.',
  'language-not-supported':'This speech service does not support Tamil. Use your Tamil keyboard microphone.',
  'language-unavailable':'Tamil recognition is unavailable on this device. Use your Tamil keyboard microphone.',
  aborted:'Dictation stopped.'
};

function useTamilDictation(onChange:(value:string)=>void,search=false){
  const session=useRef<Recognition|null>(null);
  const [listening,setListening]=useState(false);
  const [requesting,setRequesting]=useState(false);
  const [hint,setHintState]=useState('');
  const hintTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  function setHint(message:string,temporary=true){
    if(hintTimer.current)clearTimeout(hintTimer.current);
    hintTimer.current=null;
    setHintState(message);
    if(temporary)hintTimer.current=setTimeout(()=>{hintTimer.current=null;setHintState('');},5000);
  }
  const latest=useRef(onChange);
  useEffect(()=>{latest.current=onChange},[onChange]);
  useEffect(()=>()=>{const active=session.current;session.current=null;try{active?.abort()}catch{/* Recognition may not have started yet. */}},[]);
  useEffect(()=>()=>{if(hintTimer.current)clearTimeout(hintTimer.current);},[]);

  async function dictate(){
    if(session.current){session.current.stop();return;}
    const browser=window as Window & {SpeechRecognition?:Engine;webkitSpeechRecognition?:Engine};
    const Recognizer=browser.SpeechRecognition??browser.webkitSpeechRecognition;
    if(!Recognizer){setHint('Voice input is unavailable in this browser. Type or use your Tamil keyboard microphone.',true);return;}
    const active=new Recognizer();
    active.lang='ta-IN';
    active.continuous=false;
    active.interimResults=true;
    active.maxAlternatives=3;
    let tentative='';
    let finished=false;
    let failed=false;
    active.onaudiostart=()=>{
      if(session.current===active)setHint('Listening in Tamil…');
    };
    active.onresult=event=>{
      if(session.current!==active)return;
      const results=Array.from(event.results);
      const name=results.map(result=>{
        const choices=Array.from(result);
        return (choices.find(choice=>/[\u0B80-\u0BFF]/u.test(choice.transcript))??result[0])?.transcript.trim();
      }).filter(Boolean).join(' ');
      if(!name)return;
      tentative=name;
      if(results.every(result=>result.isFinal)){
        finished=true;
        latest.current(name);
        setHint(search?'Review the Tamil search text.':'Review the Tamil name before saving.');
      }else setHint(name);
    };
    active.onerror=event=>{
      if(session.current!==active)return;
      failed=true;
      setHint(speechErrors[event.error]??('Speech service error ('+event.error+'). Try the microphone on your Tamil keyboard.'),true);
    };
    active.onend=()=>{
      if(session.current!==active)return;
      session.current=null;
      setListening(false);
      if(!finished && tentative){
        latest.current(tentative);
        setHint(search?'Partial transcription. Check the search text.':'Partial transcription. Check the name before saving.',true);
      }else if(!finished && !failed)setHint('The speech service returned no words. Try again or use your Tamil keyboard microphone.',true);
    };
    try{
      session.current=active;
      setRequesting(true);
      setHint('Allow microphone access in your browser to start Tamil voice input.');
      if(!navigator.mediaDevices?.getUserMedia){
        session.current=null;
        setRequesting(false);
        setHint('Microphone access is unavailable. Use HTTPS or localhost and check your browser settings.',true);
        return;
      }
      const stream=await navigator.mediaDevices.getUserMedia({audio:true});
      stream.getTracks().forEach(track=>track.stop());
      if(session.current!==active)return;
      setHint('Starting Tamil microphone…');
      if(Recognizer.available && 'processLocally' in active){
        try{active.processLocally=await Recognizer.available({langs:['ta-IN'],processLocally:true})==='available';}
        catch{/* Use the browser default if local availability cannot be checked. */}
      }
      if(session.current===active){active.start();setRequesting(false);setListening(true);}
    }
    catch(error){
      if(session.current!==active)return;
      session.current=null;setRequesting(false);setListening(false);
      const name=error instanceof Error?error.name:'';
      setHint(name==='NotAllowedError'||name==='SecurityError'
        ? 'Microphone access was blocked. Allow it in your browser site settings and try again.'
        : name==='NotFoundError'||name==='NotReadableError'
          ? 'No microphone is available. Check your device and try again.'
          : 'Could not start the microphone. Check browser permissions.',true);
    }
  }
  return {dictate,listening,requesting,hint};
}

export function TamilSearchMic({onChange}:{onChange:(value:string)=>void}){
  const {dictate,listening,requesting,hint}=useTamilDictation(onChange,true);
  return <div className="relative shrink-0">
    <Button type="button" className="grid h-9 w-11 place-items-center border border-l-0 border-sv-border bg-white text-sv-primary" onClick={dictate} disabled={requesting} aria-pressed={listening} aria-label={requesting?'Waiting for microphone permission':listening?'Stop Tamil dictation':'Search by voice in Tamil'} title="Search by voice in Tamil">
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v1a7 7 0 0014 0v-1M12 18v4m-4 0h8"/></svg>
    </Button>
    {hint && <small role="status" className="absolute right-0 top-full z-20 w-64 rounded bg-white p-2 text-sv-text shadow">{hint}</small>}
  </div>;
}

export default function TamilNameInput({value,onChange}:{value:string;onChange:(value:string)=>void}){
  const id=useId();
  const {dictate,listening,requesting,hint}=useTamilDictation(onChange);
  return <div className="sv-form-row [&_small]:text-sv-muted sm:[&_small]:col-start-2 [&_small:empty]:hidden">
    <label className="sv-label" htmlFor={id}><span>CUSTOMER NAME <span className="text-sv-red" aria-hidden="true">*</span></span></label>
    <div className="relative [&_input]:pr-10 [&_button]:absolute [&_button]:inset-y-px [&_button]:right-px [&_button]:grid [&_button]:w-9 [&_button]:place-items-center [&_button]:text-sv-primary">
      <Input className="sv-field" id={id} required lang="ta-IN" value={value} onChange={event=>onChange(event.target.value)}/>
      <Button type="button" onClick={dictate} disabled={requesting} aria-pressed={listening}
        aria-label={listening?'Stop Tamil dictation':'Dictate customer name in Tamil'} title="Dictate name in Tamil">
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v1a7 7 0 0014 0v-1M12 18v4m-4 0h8"/>
        </svg>
      </Button>
    </div>
    <small role="status">{hint}</small>
  </div>;
}

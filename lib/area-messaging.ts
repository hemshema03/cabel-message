import {z} from 'zod';
import {month} from './domain';
export const areaAudience=z.object({area:z.string().min(1).max(200).refine(v=>v.trim().length>0),kind:z.enum(['customers','unpaid']),month:month.optional()}).refine(v=>v.kind!=='unpaid'||!!v.month,{message:'Choose a billing month for reminders.'});
export async function readAllPages<T>(read:(offset:number)=>Promise<T[]>,limit=10000):Promise<T[]>{
 const rows:T[]=[];
 const first=await read(0);
 rows.push(...first);
 if(rows.length>limit)throw new Error('This audience is too large. Please select a smaller group.');
 if(first.length<100)return rows;
 for(let offset=100;;offset+=400){
  const offsets=Array.from({length:4},(_,index)=>offset+index*100).filter(value=>value<=limit);
  if(!offsets.length)throw new Error('This audience is too large. Please select a smaller group.');
  const pages=await Promise.allSettled(offsets.map(value=>read(value)));
  for(const result of pages){
   if(result.status==='rejected')throw result.reason;
   rows.push(...result.value);
   if(rows.length>limit)throw new Error('This audience is too large. Please select a smaller group.');
   if(result.value.length<100)return rows;
  }
 }
}

import type {SupabaseClient} from '@supabase/supabase-js';
import {randomUUID} from 'node:crypto';

const bucket='payment-request-headers';
const folder='51984';
const maxBytes=3*1024*1024;

export async function currentHeader(db:SupabaseClient){
 const {data,error}=await db.storage.from(bucket).list(folder,{limit:1,sortBy:{column:'name',order:'desc'}});
 if(error||!data?.[0])throw new Error('Payment request image unavailable. Upload a default image in Settings.');
 return data[0].name;
}

export async function signedHeader(db:SupabaseClient,name:string){
 if(!/^\d{13}-[a-z0-9-]+\.(jpg|png)$/.test(name))throw new Error('Invalid payment request image.');
 const {data,error}=await db.storage.from(bucket).createSignedUrl(folder+'/'+name,3600);
 if(error||!data?.signedUrl)throw new Error('Unable to load the payment request image.');
 return data.signedUrl;
}

export async function saveHeader(db:SupabaseClient,file:File){
 if(!file.size||file.size>maxBytes)throw new Error('Choose an image up to 3 MB.');
 const bytes=Buffer.from(await file.arrayBuffer());
 const jpg=file.type==='image/jpeg'&&bytes.subarray(0,3).toString('hex')==='ffd8ff';
 const png=file.type==='image/png'&&bytes.subarray(0,8).toString('hex')==='89504e470d0a1a0a';
 if(!jpg&&!png)throw new Error('Choose a JPEG or PNG image.');
 const name=Date.now()+'-'+randomUUID()+(jpg?'.jpg':'.png');
 const {error}=await db.storage.from(bucket).upload(folder+'/'+name,bytes,{contentType:file.type,upsert:false});
 if(error)throw new Error('Could not save the payment request image to Supabase.');
 return name;
}

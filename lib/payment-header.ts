import type {SupabaseClient} from '@supabase/supabase-js';
import {randomUUID} from 'node:crypto';

const bucket='payment-request-headers';
const folder='51984';
const maxBytes=3*1024*1024;

export async function currentHeader(db:SupabaseClient){
 const {data,error}=await db.storage.from(bucket).list(folder,{limit:1,sortBy:{column:'name',order:'desc'}});
 if(error||!data?.[0])throw new Error('Template header image unavailable. Upload a shared image in Settings.');
 return data[0].name;
}

export async function signedHeader(db:SupabaseClient,name:string){
 if(!/^\d{13}-[a-z0-9-]+\.(jpg|png)$/.test(name))throw new Error('Invalid template header image.');
 const {data,error}=await db.storage.from(bucket).createSignedUrl(folder+'/'+name,3600);
 if(error||!data?.signedUrl)throw new Error('Unable to load the template header image.');
 let url:URL;
 try{url=new URL(data.signedUrl);}catch{throw new Error('Invalid template header image URL.');}
 if(url.protocol!=='https:'||url.username||url.password)throw new Error('Template header image URL must use HTTPS.');
 return data.signedUrl;
}

export async function validatedHeader(db:SupabaseClient,name:string){
 const url=await signedHeader(db,name);
 let response:Response;
 try{response=await fetch(url,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});}catch{throw new Error('Template header image is not accessible without authentication.');}
 if(!response.ok||!response.body)throw new Error('Template header image is not accessible without authentication.');
 const mime=response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
 const expected=name.endsWith('.jpg')?'image/jpeg':'image/png';
 if(mime!==expected){await response.body.cancel();throw new Error('Template header image has an invalid MIME type.');}
 const reader=response.body.getReader();let size=0;const chunks:Uint8Array[]=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>maxBytes)throw new Error('Template header image exceeds 3 MB.');chunks.push(value);}}finally{await reader.cancel();}
 const bytes=Buffer.concat(chunks);
 const valid=expected==='image/jpeg'?bytes.subarray(0,3).toString('hex')==='ffd8ff':bytes.subarray(0,8).toString('hex')==='89504e470d0a1a0a';
 if(!size||!valid)throw new Error('Template header image is not a valid JPEG or PNG.');
 return url;
}

export async function saveHeader(db:SupabaseClient,file:File){
 if(!file.size||file.size>maxBytes)throw new Error('Choose an image up to 3 MB.');
 const bytes=Buffer.from(await file.arrayBuffer());
 const jpg=file.type==='image/jpeg'&&bytes.subarray(0,3).toString('hex')==='ffd8ff';
 const png=file.type==='image/png'&&bytes.subarray(0,8).toString('hex')==='89504e470d0a1a0a';
 if(!jpg&&!png)throw new Error('Choose a JPEG or PNG image.');
 const name=Date.now()+'-'+randomUUID()+(jpg?'.jpg':'.png');
 const {error}=await db.storage.from(bucket).upload(folder+'/'+name,bytes,{contentType:file.type,upsert:false});
 if(error)throw new Error('Could not save the template header image to Supabase.');
 return name;
}

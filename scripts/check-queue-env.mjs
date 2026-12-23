// Presence/shape check only. Never print credentials.
const required=['NEXT_PUBLIC_SUPABASE_URL','NEXT_PUBLIC_SUPABASE_ANON_KEY','SUPABASE_SERVICE_ROLE_KEY','FAST2SMS_API_KEY','FAST2SMS_PHONE_NUMBER_ID','SEND_DELAY_MS'];
let failed=false;
for(const name of required){const valid=!!process.env[name]&&!/YOUR_PROJECT|REPLACE_ME/.test(process.env[name]);console.log(`${name}: ${valid?'set':'MISSING or placeholder'}`);if(!valid)failed=true;}
for(const name of ['NEXT_PUBLIC_SUPABASE_URL']){
 try{const url=new URL(process.env[name]);if(!['http:','https:'].includes(url.protocol)||['localhost','127.0.0.1','::1'].includes(url.hostname))throw new Error();}
 catch{console.log(`${name}: invalid production URL`);failed=true;}
}
for(const name of ['FAST2SMS_PHONE_NUMBER_ID']){
 if(!/^[1-9]\d*$/.test(process.env[name]??'')){console.log(name+' must be a numeric ID');failed=true;}
}
const delay=Number(process.env.SEND_DELAY_MS);
if(!Number.isSafeInteger(delay)||delay<0||delay>60000){console.log('SEND_DELAY_MS: must be an integer between 0 and 60000');failed=true;}
process.exitCode=failed?1:0;

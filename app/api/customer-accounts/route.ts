import {z} from 'zod';
import {authorized} from '@/lib/db';
import {readAllPages} from '@/lib/area-messaging';
import {blankForm,columns,entry,newCustomerFormSchema} from '@/lib/customer-profiles';

function failure(e:unknown){
  const message=e instanceof Error?e.message:(e as {message?:string})?.message||'Request failed';
  return Response.json({error:message},{status:message==='Unauthorized'?401:message==='Forbidden'?403:400});
}
export async function GET(){
  try{
    const db=await authorized();
    const accountsPromise=(async()=>{
      const accrued=await db.rpc('accrue_customer_bills');
      if(accrued.error)throw accrued.error;
      return readAllPages(async offset=>{
      const r=await db.from('customers').select('id,customer_code,name,area,phone,profile,monthly_rent,channel_fee,balance,discount,is_active,opted_out,created_at').order('customer_code').range(offset,offset+99);
      if(r.error)throw r.error;
      return r.data??[];
      },100000);
    })();
    const mastersPromise=readAllPages(async offset=>{
      const r=await db.from('customer_master').select('name,kind,amount').order('kind').order('name').range(offset,offset+99);
      if(r.error)throw r.error;
      return r.data??[];
    });
    let streetsAvailable=true;
    const streetsPromise=readAllPages(async offset=>{
      const result=await db.from('street_master').select('id,name,area,city')
        .order('name').order('area').order('city').order('id').range(offset,offset+99);
      if(result.error?.code==='PGRST205' || result.error?.code==='42P01'){
        streetsAvailable=false;
        return [];
      }
      if(result.error)throw result.error;
      return result.data??[];
    });
    const [accounts,masters,streets]=await Promise.all([accountsPromise,mastersPromise,streetsPromise]);
    return Response.json({accounts,masters,streets,streetsAvailable},{headers:{'Cache-Control':'no-store'}});
  }catch(e){return failure(e)}
}
export async function POST(req:Request){
  try{
    const db=await authorized();
    if(req.headers.get('content-type')?.includes('multipart/form-data')){
      const file=(await req.formData()).get('file');
      if(!(file instanceof File)||file.size>5000000)throw Error('Choose an Excel workbook under 5 MB.');
      const ExcelJS=await import('exceljs');
      const book=new ExcelJS.Workbook();
      await book.xlsx.load(await file.arrayBuffer());
      const sheet=book.worksheets[0];
      if(!sheet||sheet.rowCount>10001)throw Error('Use a workbook with up to 10,000 customer rows.');
      const headers=new Map<string,number>();
      sheet.getRow(1).eachCell((cell,index)=>headers.set(cell.text.trim().toUpperCase(),index));
      for(const [key,label] of columns)if(key!=='installation_amount'&&!headers.has(label))throw Error('Missing Excel column: '+label);
      const rows:ReturnType<typeof entry>[]=[];
      sheet.eachRow((row,index)=>{
        if(index===1)return;
        const form=blankForm();
        for(const [key,label] of columns)if(headers.has(label))form[key]=row.getCell(headers.get(label)!).text.trim();
        try{rows.push(entry(form));}catch{throw Error('Check required fields and amounts on Excel row '+index);}
      });
      const result=await db.rpc('save_customer_profiles',{entries:rows});
      if(result.error)throw result.error;
      return Response.json({message:result.data+' customers added. '+(rows.length-result.data)+' existing or duplicate IDs skipped.'});
    }
    const body=await req.json();
    if(body.action==='street'){
      const field=z.string().trim().min(1).max(1000);
      const street=z.object({name:field,area:field,city:field}).parse(body);
      const result=await db.from('street_master').insert(street);
      if(result.error?.code==='23505')throw Error('This street already exists in that area and city.');
      if(result.error)throw result.error;
      return Response.json({message:'Street added.'});
    }
    if(body.action==='edit-street' || body.action==='delete-street'){
      const id=z.string().uuid().parse(body.id);
      if(body.action==='delete-street'){
        const result=await db.rpc('delete_street',{street_id:id});
        if(result.error)throw result.error;
        return Response.json({message:'Street deleted.'});
      }
      const field=z.string().trim().min(1).max(1000);
      const street=z.object({name:field,area:field,city:field}).parse(body);
      const result=await db.rpc('edit_street',{street_id:id,new_name:street.name,new_area:street.area,new_city:street.city});
      if(result.error?.code==='23505')throw Error('This street already exists in that area and city.');
      if(result.error)throw result.error;
      return Response.json({message:'Street updated.'});
    }
    if(body.action==='partial-payment'){
      const {id,balance,amount}=z.object({id:z.string().uuid(),balance:z.number().positive().multipleOf(.01),amount:z.number().positive().multipleOf(.01)}).parse(body);
      if(amount>balance)throw Error('Payment cannot exceed the outstanding balance.');
      const accrued=await db.rpc('accrue_customer_bills');
      if(accrued.error)throw accrued.error;
      const remaining=Math.round((balance-amount)*100)/100;
      const result=await db.from('customers').update({balance:remaining}).eq('id',id).eq('balance',balance).select('id');
      if(result.error)throw result.error;
      if(!result.data.length)throw Error('Balance changed. Refresh before recording payment.');
      return Response.json({message:'Payment recorded.'});
    }
    if(body.action==='edit-balance'){
      const {id,balance,expected}=z.object({
        id:z.string().uuid(),
        balance:z.number().finite().min(0).max(9999999999).multipleOf(.01),
        expected:z.number().finite().min(0).multipleOf(.01)
      }).parse(body);
      const accrued=await db.rpc('accrue_customer_bills');
      if(accrued.error)throw accrued.error;
      const result=await db.from('customers').update({balance}).eq('id',id).eq('balance',expected).select('id');
      if(result.error)throw result.error;
      if(!result.data.length)throw Error('Outstanding amount changed or customer was removed. Refresh and try again.');
      return Response.json({message:'Outstanding amount updated.'});
    }
    if(body.action==='batch-paid'){
      const {ids, balance}=z.object({
        ids:z.array(z.string().uuid()).min(1).max(100),
        balance:z.number().positive().multipleOf(0.01),
        confirmed:z.literal(true)
      }).parse(body);
      const accrued=await db.rpc('accrue_customer_bills');
      if(accrued.error)throw accrued.error;
      const paid=await db.from('customers').update({balance:0})
        .in('id',ids).eq('balance',balance).select('id');
      if(paid.error)throw paid.error;
      return Response.json({paid:paid.data.map(row=>row.id)});
    }
    if(body.action==='edit-priced-master' || body.action==='delete-priced-master'){
      const base=z.object({kind:z.enum(['plan','channel']),oldName:z.string().min(1).max(200)}).parse(body);
      if(body.action==='edit-priced-master'){
        const values=z.object({name:z.string().trim().min(1).max(200),amount:z.number().finite().min(0).max(9999999999).multipleOf(.01)}).parse(body);
        const result=await db.rpc('edit_priced_master',{master_kind:base.kind,old_name:base.oldName,new_name:values.name,new_amount:values.amount});
        if(result.error?.code==='23505')throw Error('An item with this name already exists.');
        if(result.error)throw result.error;
        return Response.json({message:'Master updated.'});
      }
      const result=await db.rpc('delete_priced_master',{master_kind:base.kind,old_name:base.oldName});
      if(result.error)throw result.error;
      return Response.json({message:'Master deleted.'});
    }else if(body.action==='rename-agent'){
      const {oldName,newName}=z.object({oldName:z.string().min(1).max(200),newName:z.string().trim().min(1).max(200)}).parse(body);
      const result=await db.rpc('rename_collection_agent',{old_name:oldName,new_name:newName});
      if(result.error?.code==='23505')throw Error('A collection agent with this name already exists.');
      if(result.error)throw result.error;
      return Response.json({message:'Collection agent updated.'});
    }else if(body.action==='master'){
      const item=z.object({kind:z.enum(['plan','channel','agent']),name:z.string().trim().min(1).max(200),amount:z.coerce.number().min(0).max(9999999999).multipleOf(.01)}).parse(body);
      const r=await db.from('customer_master').insert(item);
      if(r.error)throw r.error;
      return Response.json({message:item.name+' added to Masters.'});
    }else if(body.action==='save'){
      const editing=body.id?z.string().uuid().parse(body.id):null;
      const customer=entry(editing?body.form:newCustomerFormSchema.parse(body.form));
      if(customer.profile.street_id){
        const street=await db.from('street_master').select('name,area,city')
          .eq('id',customer.profile.street_id).single();
        if(street.error || !street.data)throw Error('Unable to load the selected street. Refresh and try again.');
        customer.profile.street=street.data.name;
        customer.area=street.data.area;
        customer.profile.city=street.data.city;
      }
      const expectedBalance=editing?z.number().finite().min(-9999999999).max(9999999999).multipleOf(.01).parse(body.expectedBalance):null;
      const regenerate=body.regenerate ? z.object({carry:z.number().finite().min(0).max(9999999999).multipleOf(.01),expected:z.number().finite().multipleOf(.01)}).parse(body.regenerate) : null;
      if(regenerate && !editing)throw Error('Save the customer before regenerating the outstanding amount.');
      const balanceChanged=editing&&expectedBalance!==Number(customer.balance);
      const r=regenerate ? await db.rpc('regenerate_customer_profile',{entry:customer,account:editing,carry:regenerate.carry,expected:regenerate.expected}) : balanceChanged ? await db.rpc('save_customer_profile_with_balance',{entry:customer,account:editing,expected:expectedBalance}) : await db.rpc('save_customer_profiles',{entries:[customer],editing});
      if(r.error)throw r.error;
      if(!r.data)throw Error('Customer ID already exists or the profile was removed.');
      return Response.json({message:body.id?'Customer details updated.':'Customer added.'});
    }else{
      const account=z.string().uuid().parse(body.id);
      const action=z.enum(['paid','delete']).parse(body.action);
      const r=action==='paid'?await db.rpc('settle_customer_balance',{account,expected:z.number().positive().parse(body.balance)}):
        await db.rpc('remove_customer_account',{account});
      if(r.error)throw r.error;
      return Response.json({message:action==='paid'?'Payment recorded.':'Customer deleted.'});
    }
  }catch(e){return failure(e)}
}


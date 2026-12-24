export const messageSelectionKey='customer-whatsapp-selection';

import type {Account} from '@/lib/customer-profiles';
export function selectedAccountsForMessage(accounts:Account[],ids:string[]){const selected=new Set(ids);return accounts.filter(row=>selected.has(row.id));}

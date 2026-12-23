import type { Account, Master, Street } from "@/lib/customer-profiles";
export type CustomerDirectory = {
  accounts: Account[];
  masters: Master[];
  streets: Street[];
  streetsAvailable: boolean;
};
export type Recipient = {
  id: string;
  profile?: { agent?: string };
  customer_code?: string;
  cin?: string;
  name: string;
  phone: string;
  area: string;
  is_active: boolean;
  opted_out: boolean;
  unpaid_amount?: number;
  balance?: number;
  payment_status?: string;
  bill_month?: string;
};

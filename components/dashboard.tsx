"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { customerAccountsRequest } from "./customer-accounts";
import type { Account } from "@/lib/customer-profiles";

const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const monthParts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit" });
function monthOf(date: Date) {
  const parts = monthParts.formatToParts(date);
  return `${parts.find(part => part.type === "year")?.value}-${parts.find(part => part.type === "month")?.value}`;
}

export default function Dashboard() {
  const [month, setMonth] = useState(() => monthOf(new Date()));
  const query = useQuery<{ accounts: Account[] }>({ queryKey: ["customer-accounts"], queryFn: () => customerAccountsRequest(), retry: false });
  if (query.isPending) return <p role="status">Loading dashboard…</p>;
  if (query.isError) return <div className="sv-panel" role="alert"><p>{query.error.message}</p><button className="sv-button border-sv-border bg-white" onClick={() => query.refetch()}>Try again</button></div>;
  const accounts = query.data.accounts;
  const added = accounts.filter(row => row.created_at && monthOf(new Date(row.created_at)) === month)
    .sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""));
  const unpaid = accounts.filter(row => Number(row.balance) > 0);
  const cards = [
    ["Total customers", String(accounts.length)],
    ["Active customers", String(accounts.filter(row => row.is_active).length)],
    ["Customers with outstanding", String(unpaid.length)],
    ["Total outstanding", currency.format(accounts.reduce((sum, row) => sum + Number(row.balance), 0))],
  ];
  return <div className="space-y-4">
    <section aria-label="Current account summary" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map(([label, value]) => <div key={label} className="sv-panel"><p className="text-sm text-sv-muted">{label}</p><strong className="mt-1 block text-2xl text-sv-primary">{value}</strong></div>)}
    </section>
    <section className="sv-panel space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-lg font-semibold">New customers</h2><p className="text-sm text-sv-muted">Customers created in the selected month (India time).</p></div><label className="sv-label">Month<input className="sv-field" type="month" value={month} onChange={event => setMonth(event.target.value)} /></label></div>
      <div className="flex flex-wrap gap-6"><p><strong className="text-2xl text-sv-primary">{added.length}</strong> customers added</p><p><strong className="text-2xl text-sv-primary">{currency.format(added.reduce((sum, row) => sum + Number(row.profile?.installation_amount || 0), 0))}</strong> installation amount</p></div>
      {added.length ? <div className="max-w-full overflow-auto"><table className="w-full border-separate border-spacing-0"><thead className="bg-sv-primary text-white"><tr><th className="sv-th">Customer ID</th><th className="sv-th">Name</th><th className="sv-th">Area</th><th className="sv-th">Created</th><th className="sv-th">Current outstanding</th></tr></thead><tbody>{added.map(row => <tr key={row.id}><td className="sv-td">{row.customer_code}</td><td className="sv-td">{row.name}</td><td className="sv-td">{row.area || "—"}</td><td className="sv-td">{new Date(row.created_at!).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}</td><td className="sv-td">{currency.format(Number(row.balance))}</td></tr>)}</tbody></table></div> : <p className="text-sv-muted">No customers were added in this month.</p>}
    </section>
  </div>;
}

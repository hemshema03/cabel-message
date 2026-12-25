"use client";
import Button from '@/src/components/common/Button';
import Dropdown from '@/src/components/common/Dropdown';
import SearchBox from '@/src/components/common/SearchBox';
import { useState } from "react";

import {useFetchCampaignDetails} from '@/src/queries/campaignQueries';
import toast from "react-hot-toast";
import CampaignActions from "@/src/screens/history/components/CampaignActions";
import { HistoryIcon, StatusBadge } from "@/src/screens/history/components/HistoryUI";
import { filterDeliveries, notSentDeliveries, orderDeliveries } from "@/lib/message-history";
export default function CampaignDetails({ id }: { id: string }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [area, setArea] = useState("");
  const [page, setPage] = useState(0);
  const query = useFetchCampaignDetails(id);
  const rows = query.data?.rows ?? [];
  const filtered = orderDeliveries(filterDeliveries(rows, search, status, area));
  const notSent = notSentDeliveries(rows);
  const [exporting, setExporting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  async function exportNotSent() {
    setExporting(true);
    try {
      const ExcelJS = await import("exceljs");
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet("Not sent");
      sheet.columns = [
        { header: "Customer ID", key: "customerId", width: 20 },
        { header: "Customer", key: "name", width: 28 },
        { header: "Phone", key: "phone", width: 20 },
        { header: "Area", key: "area", width: 25 },
        { header: "Status", key: "status", width: 18 },
        { header: "Details", key: "error", width: 50 },
        { header: "Message", key: "message", width: 60 },
      ];
      for (const row of notSent) sheet.addRow({ customerId: row.customers?.customer_code ?? "", name: row.customers?.name ?? "", phone: row.recipient_phone, area: row.customers?.area ?? "", status: row.status, error: row.last_error ?? "", message: row.rendered_message });
      sheet.getRow(1).font = { bold: true };
      const bytes = await workbook.xlsx.writeBuffer();
      const url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `not-sent-${id}.xlsx`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Unable to export recipients. Please try again.");
    } finally {
      setExporting(false);
    }
  }
  const lastPage = Math.max(0, Math.ceil(filtered.length / 50) - 1);
  const current = Math.min(page, lastPage);
  const visibleRows = filtered.slice(current * 50, current * 50 + 50);
  async function refreshReports() {
    setRefreshing(true);
    try {
      const response = await fetch('/api/fast2sms/reports', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({campaignId:id,ids:visibleRows.map(row=>row.id)})});
      const result = await response.json();
      if(!response.ok)throw new Error(result.error || 'Could not refresh delivery reports.');
      await query.refetch();
      if(result.unavailable)toast.error(`${result.checked} reports checked; ${result.unavailable} unavailable. Try again later.`);
      else if(!result.eligible)toast('No eligible Fast2SMS reports on this page.');
      else toast.success(`${result.checked} Fast2SMS reports checked.`);
    } catch(error) { toast.error(error instanceof Error?error.message:'Could not refresh delivery reports.'); }
    finally { setRefreshing(false); }
  }
  const counts = Object.fromEntries(
    [...new Set(rows.map((row) => row.status))]
      .sort()
      .map((state) => [
        state,
        rows.filter((row) => row.status === state).length,
      ]),
  );
  const sentCount = rows.length - notSent.length;
  return (
    <section className="history-ui space-y-5">
      {query.isLoading ? <p role="status">Loading recipients…</p> : query.error ? <div role="alert"><p>{query.error.message}</p><Button className="history-button" onClick={() => query.refetch()}>Try again</Button></div> : query.data && <>
        <div className="history-card history-card-pad">
          <div className="history-summary-top"><div className="min-w-0"><div className="history-summary-title"><h2>{query.data.campaign.title}</h2><StatusBadge status={query.data.campaign.status} /></div><p className="history-meta mt-3"><HistoryIcon name="calendar" />{new Date(query.data.campaign.created_at).toLocaleString("en-IN")}</p></div><CampaignActions id={id} title={query.data.campaign.title} status={query.data.campaign.status} detail /></div>
          <div className="history-summary-bottom"><div className="history-stats"><div className="history-stat"><HistoryIcon name="users" /><strong>{rows.length}</strong> recipients</div><div className="history-stat"><HistoryIcon name="send" /><strong>{sentCount}</strong> sent</div><span className="history-meta"><HistoryIcon name="refresh" />Updates every 10 seconds</span></div><div className="history-export"><span className="history-muted text-sm">Export includes all unsent recipients,<br className="hidden sm:block" /> regardless of filters.</span><Button type="button" className="history-button history-button-solid" disabled={exporting || !notSent.length} loading={exporting} onClick={() => void exportNotSent()}><HistoryIcon name="download" />{exporting ? "Preparing Excel…" : `Export not sent (${notSent.length})`}</Button></div></div>
        </div>
        <div className="history-card">
          <div className="history-card-pad"><div className="history-card-heading"><h3>Recipients</h3><span className="history-muted text-sm">{filtered.length} of {rows.length} matching</span><Button type="button" className="history-button" disabled={refreshing||!visibleRows.length} onClick={() => void refreshReports()}><HistoryIcon name="refresh" />{refreshing?'Checking Fast2SMS…':'Refresh delivery reports'}</Button></div>
            <div className="history-filters">
              <label className="history-filter-label">Search<div className="history-search"><HistoryIcon name="search" /><SearchBox className="history-field" aria-label="Search recipients" placeholder="Search name, phone, STB / User ID or message" value={search} onChange={e => {setSearch(e.target.value);setPage(0);}} /></div></label>
              <label className="history-filter-label">Status<Dropdown className="history-field" value={status} onChange={e => {setStatus(e.target.value);setPage(0);}}><option value="">All statuses</option>{Object.keys(counts).map(state => <option key={state} value={state}>{state.replaceAll('_', ' ').toLowerCase()}</option>)}</Dropdown></label>
              <label className="history-filter-label">Area<Dropdown className="history-field" value={area} onChange={e => {setArea(e.target.value);setPage(0);}}><option value="">All areas</option>{[...new Set(rows.map(row => row.customers?.area).filter((value): value is string => !!value))].sort().map(value => <option key={value}>{value}</option>)}</Dropdown></label>
              <Button className="history-button" onClick={() => {setSearch("");setStatus("");setArea("");setPage(0);}}><HistoryIcon name="reset" />Clear filters</Button>
            </div>
          </div>
          <div className="history-table-wrap"><table className="history-table min-w-[1000px]"><thead><tr><th>Customer ID ↑</th><th>Customer</th><th>Phone</th><th>Area</th><th>Status</th><th>Sent at</th><th>Message</th></tr></thead><tbody>
            {visibleRows.map(row => <tr key={row.id}>
              <td>{row.customers?.customer_code || "—"}</td><td><strong>{row.customers?.name ?? "Customer"}</strong></td><td>{row.recipient_phone}</td><td>{row.customers?.area || "—"}</td><td><StatusBadge status={row.status} /></td><td>{row.sent_at ? new Date(row.sent_at).toLocaleString("en-IN") : "—"}</td>
              <td><details className="history-message-details min-w-40"><summary className="history-button history-button-primary history-message-summary"><HistoryIcon name="message" />View message<HistoryIcon name="chevronDown" className="history-message-chevron" /></summary><p className="mt-2 whitespace-pre-wrap">{row.rendered_message}</p>{row.last_error && <p>{row.last_error}</p>}{row.provider_message_id && <p>Provider ID: {row.provider_message_id}</p>}{row.delivered_at && <p>Delivered: {new Date(row.delivered_at).toLocaleString()}</p>}{row.read_at && <p>Read: {new Date(row.read_at).toLocaleString()}</p>}</details></td>
            </tr>)}
          </tbody></table></div>
          {!filtered.length && <p className="px-6 py-4">{rows.length ? "No recipients match your filters." : "No recipients were queued for this campaign."}</p>}
          <div className="history-pagination"><span className="history-muted">Ordered by customer ID</span><div className="flex flex-wrap items-center gap-3"><Button className="history-button" disabled={!current} onClick={() => setPage(current - 1)}><HistoryIcon name="chevronLeft" />Previous</Button><span>Page {current + 1} of {lastPage + 1}</span><Button className="history-button" disabled={current >= lastPage} onClick={() => setPage(current + 1)}>Next<HistoryIcon name="chevronRight" /></Button></div></div>
          <div className="history-info"><HistoryIcon name="info" /><p>Refresh delivery reports checks the recipients on this page with Fast2SMS. Reports are available for up to 90 days. Sent means the provider accepted the message; unknown outcomes require review before any resend.</p></div>
        </div>
      </>}
    </section>
  );
}

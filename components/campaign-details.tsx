"use client";
import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import CampaignActions from "./campaign-actions";
import { filterDeliveries, notSentDeliveries, orderDeliveries, type DeliveryResult } from "@/lib/message-history";
type Detail = {
  campaign: { id: string; title: string; status: string; created_at: string };
  rows: DeliveryResult[];
};
export default function CampaignDetails({ id }: { id: string }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [area, setArea] = useState("");
  const [page, setPage] = useState(0);
  const query = useQuery<Detail>({
    queryKey: ["campaign-details", id],
    queryFn: async () => {
      const response = await fetch(`/api/campaigns/${id}/results`);
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "Could not load recipients.");
      return data;
    },
    refetchInterval: 10000,
    retry: 1,
  });
  const rows = query.data?.rows ?? [];
  const filtered = orderDeliveries(filterDeliveries(rows, search, status, area));
  const notSent = notSentDeliveries(rows);
  const [exporting, setExporting] = useState(false);
  async function exportNotSent() {
    setExporting(true);
    try {
      const ExcelJS = await import("exceljs");
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet("Not sent");
      sheet.columns = [
        { header: "Customer ID", key: "customerId", width: 20 },
        { header: "Customer", key: "name", width: 28 },
        { header: "CIN", key: "cin", width: 20 },
        { header: "Phone", key: "phone", width: 20 },
        { header: "Area", key: "area", width: 25 },
        { header: "Status", key: "status", width: 18 },
        { header: "Details", key: "error", width: 50 },
        { header: "Message", key: "message", width: 60 },
      ];
      for (const row of notSent) sheet.addRow({ customerId: row.customers?.customer_code ?? "", name: row.customers?.name ?? "", cin: row.customers?.cin ?? "", phone: row.recipient_phone, area: row.customers?.area ?? "", status: row.status, error: row.last_error ?? "", message: row.rendered_message });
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
  const counts = Object.fromEntries(
    [...new Set(rows.map((row) => row.status))]
      .sort()
      .map((state) => [
        state,
        rows.filter((row) => row.status === state).length,
      ]),
  );
  return (
    <section className="sv-panel space-y-5 p-4 sm:p-6">
      <Link className="inline-flex min-h-9 items-center text-sm font-semibold text-sv-primary hover:underline" href="/history">
        ← Back to message history
      </Link>
      {query.isLoading ? (
        <p role="status">Loading recipients…</p>
      ) : query.error ? (
        <div role="alert">
          <p>{query.error.message}</p>
          <button className="sv-button border-sv-border bg-white text-sv-text" onClick={() => query.refetch()}>
            Try again
          </button>
        </div>
      ) : (
        query.data && (
          <>
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-sv-grid-border pb-5">
              <div className="min-w-0 space-y-1">
                <h2 className="break-words text-xl font-semibold text-sv-text sm:text-2xl">{query.data.campaign.title}</h2>
                <p className="text-sm text-sv-muted">
                  {new Date(query.data.campaign.created_at).toLocaleString(
                    "en-IN",
                  )}{" "}
                  · {query.data.campaign.status.toLowerCase()}
                </p>
              </div>
              <CampaignActions
                id={id}
                title={query.data.campaign.title}
                status={query.data.campaign.status}
                detail
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-sv-grid-border bg-sv-page p-4">
              <div><p className="text-sm font-semibold text-sv-text">{rows.length} recipients</p><p className="mt-1 text-xs text-sv-muted">Updates every 10 seconds · Ordered by customer ID</p></div>
              <button type="button" className="sv-button min-h-10 bg-sv-primary px-4 text-white" disabled={exporting || !notSent.length} onClick={() => void exportNotSent()}>{exporting ? "Preparing Excel…" : `Export not sent (${notSent.length})`}</button>
            </div>
            <p className="text-sm leading-relaxed text-sv-muted">
              Sent means
              the provider accepted the message. Delivery and read updates require
              WhatsApp acknowledgements. Unknown outcomes require review before
              any resend.
            </p>
            <div className="space-y-2">
              <h3 className="text-sm font-semibold">Delivery status</h3>
              <div className="flex flex-wrap gap-2">
              {Object.entries(counts).map(([state, count]) => (
                <button
                  key={state}
                  className="sv-button min-h-9 border-sv-border bg-white px-3 text-sv-text text-xs capitalize aria-pressed:border-sv-primary aria-pressed:bg-sv-primary aria-pressed:text-white"
                  aria-pressed={status === state}
                  onClick={() => {
                    setStatus(status === state ? "" : state);
                    setPage(0);
                  }}
                >
                  {state.toLowerCase()} <strong>{count}</strong>
                </button>
              ))}
              </div>
            </div>
            <div className="rounded-md border border-sv-grid-border bg-sv-page p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold">Find recipients</h3><span className="text-xs text-sv-muted">Export includes all not-sent recipients, regardless of filters.</span></div>
              <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(220px,2fr)_minmax(140px,1fr)_minmax(140px,1fr)_auto]">
              <label className="sv-label">Search
              <input className="sv-field"
                aria-label="Search recipients"
                placeholder="Search name, CIN, phone, STB / User ID or message"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
              />
              </label>
              <label className="sv-label">
                Status
                <select className="sv-field"
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value);
                    setPage(0);
                  }}
                >
                  <option value="">All statuses</option>
                  {Object.keys(counts).map((state) => (
                    <option key={state} value={state}>
                      {state.toLowerCase()}
                    </option>
                  ))}
                </select>
              </label>
              <label className="sv-label">
                Area
                <select className="sv-field"
                  value={area}
                  onChange={(e) => {
                    setArea(e.target.value);
                    setPage(0);
                  }}
                >
                  <option value="">All areas</option>
                  {[
                    ...new Set(
                      rows
                        .map((row) => row.customers?.area)
                        .filter((value): value is string => !!value),
                    ),
                  ]
                    .sort()
                    .map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                </select>
              </label>
              <button
                className="sv-button min-h-[39px] w-full border-sv-border bg-white px-4 text-sv-text lg:w-auto"
                onClick={() => {
                  setSearch("");
                  setStatus("");
                  setArea("");
                  setPage(0);
                }}
              >
                Clear filters
              </button>
              </div>
            </div>
            <div className="overflow-hidden rounded-md border border-sv-grid-border">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-white px-4 py-3"><h3 className="font-semibold">Recipients</h3><span className="text-sm text-sv-muted">{filtered.length} of {rows.length} matching</span></div>
              <div className="min-w-0 max-w-full overflow-auto">
              <table className="w-full min-w-[850px] border-separate border-spacing-0">
                <thead className="sticky top-0 z-10 bg-sv-primary text-white [&_tr]:bg-sv-primary">
                  <tr>
                    <th className="sv-th">Customer ID</th>
                    <th className="sv-th">Customer</th>
                    <th className="sv-th">CIN</th>
                    <th className="sv-th">Phone</th>
                    <th className="sv-th">Area</th>
                    <th className="sv-th">Status</th>
                    <th className="sv-th">Sent at</th>
                    <th className="sv-th">Message / details</th>
                  </tr>
                </thead>
                <tbody className="[&>tr:nth-child(odd)]:bg-sv-row-alt [&>tr:nth-child(even)]:bg-sv-page">
                  {filtered
                    .slice(current * 50, current * 50 + 50)
                    .map((row) => (
                      <tr key={row.id}>
                        <td className="sv-td">{row.customers?.customer_code || "—"}</td>
                        <td className="sv-td">
                          <b>{row.customers?.name ?? "Customer"}</b>
                        </td>
                        <td className="sv-td">{row.customers?.cin || "?"}</td>
                        <td className="sv-td">{row.recipient_phone}</td>
                        <td className="sv-td">{row.customers?.area || "—"}</td>
                        <td className="sv-td">
                          <span className="inline-block rounded-sv border border-sv-border bg-white px-2 py-0.5 text-xs">
                            {row.status.toLowerCase()}
                          </span>
                        </td>
                        <td className="sv-td">
                          {row.sent_at
                            ? new Date(row.sent_at).toLocaleString("en-IN")
                            : "—"}
                        </td>
                        <td className="sv-td">
                          <details className="min-w-36">
                            <summary className="font-medium text-sv-primary">View message</summary>
                            <p className="whitespace-pre-wrap">
                              {row.rendered_message}
                            </p>
                            {row.last_error && <p>{row.last_error}</p>}
                            {row.provider_message_id && (
                              <p>Provider ID: {row.provider_message_id}</p>
                            )}
                            {row.delivered_at && (
                              <p>
                                Delivered:{" "}
                                {new Date(row.delivered_at).toLocaleString()}
                              </p>
                            )}
                            {row.read_at && (
                              <p>
                                Read: {new Date(row.read_at).toLocaleString()}
                              </p>
                            )}
                          </details>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
              </div>
            </div>
            {!filtered.length && (
              <p>
                {rows.length
                  ? "No recipients match your filters."
                  : "No recipients were queued for this campaign."}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <span>
                {filtered.length} matching recipients of {rows.length}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  className="sv-button min-h-9 border-sv-border bg-white px-3 text-sv-text"
                  disabled={!current}
                  onClick={() => setPage(current - 1)}
                >
                  Previous
                </button>
                <span>
                  Page {current + 1} of {lastPage + 1}
                </span>
                <button
                  className="sv-button min-h-9 border-sv-border bg-white px-3 text-sv-text"
                  disabled={current >= lastPage}
                  onClick={() => setPage(current + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )
      )}
    </section>
  );
}

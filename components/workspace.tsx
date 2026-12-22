"use client";
import toast from "react-hot-toast";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import CustomerAccounts, { customerAccountsRequest } from "./customer-accounts";
import CampaignDetails from "./campaign-details";
import CampaignActions from "./campaign-actions";
import PaymentHeader from "./payment-header";
import PaymentSettingsForm from "./payment-settings";
import {useMessagingSettings} from "./template-picker";
import UnpaidAccounts from "./unpaid-accounts";
import AgentMessaging from "./agent-messaging";
import Dashboard from "./dashboard";
type Row = {
  id: string;
  name: string;
  phone: string;
  customer_code: string;
  cin: string;
  area: string;
  is_active: boolean;
  opted_out: boolean;
  unpaid_amount: number;
  payment_status: string;
  status: string;
  title: string;
  file_name: string;
  row_count: number;
  created_at: string;
  customers?: Row;
};
const nav = [
  ["dashboard", "Dashboard", "▦"],
  ["accounts", "All customers", "◎"],
  ["unpaid", "Unpaid bills", "₹"],
  ["customers", "Announcements", "♧"],
  ["masters", "Masters", "◇"],
  ["history", "Message history", "↗"],
  ["settings", "Settings", "⚙"],
];
const titles: Record<string, string> = {
  dashboard: "Dashboard",
  accounts: "All customers",
  masters: "Masters",
  unpaid: "Unpaid bills",
  customers: "Announcements",
  history: "Every message, accounted for.",
  settings: "Let’s keep you connected.",
};
async function api(path: string, body?: unknown, method = "POST") {
  const r = await fetch(
    "/api/" + path,
    body
      ? {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : undefined,
  );
  const data = await r.json();
  if (!r.ok) throw new Error(data.error || "Please try again.");
  return data;
}
export default function Workspace({
  campaignId,
  panelOverride,
}: { campaignId?: string; panelOverride?: string } = {}) {
  const { panel } = useParams<{ panel: string }>();
  const [navCollapsed, setNavCollapsed] = useState(false);
  const current = campaignId ? "history" : panelOverride ?? panel;
  return (
    <Panel
      key={campaignId ?? current}
      panel={current}
      campaignId={campaignId}
      navCollapsed={navCollapsed}
      setNavCollapsed={setNavCollapsed}
    />
  );
}
function Panel({ panel, campaignId, navCollapsed, setNavCollapsed }: { panel: string; campaignId?: string; navCollapsed: boolean; setNavCollapsed: (collapsed: boolean) => void }) {
  const router = useRouter();
  const cache = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    if (window.matchMedia("(max-width: 767px)").matches) { document.body.style.overflow = "hidden"; menu.current?.querySelector<HTMLAnchorElement>("a")?.focus(); }
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setMenuOpen(false); menuButton.current?.focus(); }
      if (event.key === "Tab" && window.matchMedia("(max-width: 767px)").matches) {
        const links = menu.current?.querySelectorAll<HTMLAnchorElement>("a[href]");
        if (!links?.length) return;
        if (event.shiftKey && document.activeElement === links[0]) { event.preventDefault(); links[links.length - 1].focus(); }
        else if (!event.shiftKey && document.activeElement === links[links.length - 1]) { event.preventDefault(); links[0].focus(); }
      }
    };
    const resize = () => { if (window.matchMedia("(min-width: 768px)").matches) setMenuOpen(false); };
    document.addEventListener("keydown", close);
    window.addEventListener("resize", resize);
    return () => { document.body.style.overflow = previous; document.removeEventListener("keydown", close); window.removeEventListener("resize", resize); };
  }, [menuOpen]);
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [refreshingCustomers, setRefreshingCustomers] = useState(false);
  const [error, setError] = useState("");
  const path =
    panel === "unpaid" ? "bills" : panel === "history" ? "campaigns" : panel;
  const query = useQuery({
    queryKey: [path, page],
    queryFn: () => api(`${path}?page=${page}`),
    enabled: !campaignId && panel === "history",
    retry: 1,
    refetchInterval: panel === "history" ? 5000 : false,
  });
  const connection=useMessagingSettings();
  const ready=!!connection.data?.configured && connection.data.templates.length>0;
  const rows: Row[] = Array.isArray(query.data) ? query.data : [];
  async function refreshCustomers() {
    setRefreshingCustomers(true);
    try {
      await cache.invalidateQueries({ queryKey: ["customer-accounts"], exact: true, refetchType: "none" });
      await cache.fetchQuery({ queryKey: ["customer-accounts"], queryFn: () => customerAccountsRequest(), staleTime: 0 });
      toast.success("Customers refreshed.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to refresh customers.");
    } finally {
      setRefreshingCustomers(false);
    }
  }
  async function action(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await work();
      await cache.invalidateQueries();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="min-h-dvh bg-sv-page">
      <a
        className="sr-only focus:not-sr-only focus:fixed focus:top-1 focus:left-2 focus:z-50 focus:bg-white focus:p-2"
        href="#main"
      >
        Skip to content
      </a>
      <header className="fixed inset-x-0 top-0 z-30 flex h-sv-header items-center gap-3 bg-sv-primary pr-3 text-white md:gap-5 md:pr-[30px]">
        <Link
          className="hidden h-sv-header w-28 shrink-0 items-center justify-center gap-2 bg-sv-sidebar-active text-white md:flex md:w-sv-sidebar"
          href="/accounts"
        >
          <span
            className="rounded-sv bg-white px-1.5 text-xl leading-7 font-bold text-sv-primary"
            aria-hidden="true"
          >
            c.
          </span>
          <span className="grid text-lg leading-none font-bold [&_small]:mt-0.5 [&_small]:text-[7px] [&_small]:tracking-wide">
            <span>cable</span>
            <small>CUSTOMER MANAGER</small>
          </span>
        </Link>
        <button type="button" className="hidden size-11 place-items-center text-2xl md:grid" aria-controls="main-nav" aria-expanded={!navCollapsed} aria-label={navCollapsed ? "Expand navigation" : "Collapse navigation"} onClick={() => setNavCollapsed(!navCollapsed)}>&#9776;</button>
        <button
          type="button"
          ref={menuButton}
          className="ml-2 grid size-11 place-items-center text-2xl md:hidden"
          aria-controls="main-nav"
          aria-expanded={menuOpen}
          aria-label="Toggle navigation"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          &#9776;
        </button>
        <span className="text-[21px] font-semibold md:hidden">{panel === "accounts" ? "Customers" : titles[panel]}</span>
        <Link
          href="/accounts"
          aria-label="Home"
          className="hidden text-xl sm:block"
        >
          &#8962;
        </Link>
        <Link
          className="ml-auto hidden items-center gap-2 text-xs sm:text-sm md:inline-flex"
          href="/settings"
        >
          <i
            className={
              ready
                ? "size-2 rounded-full bg-green-300"
                : "size-2 rounded-full bg-sv-yellow"
            }
          />
          {connection.isLoading
            ? "Checking WhatsApp…"
            : ready
              ? "Fast2SMS configured"
              : "WhatsApp needs attention"}
        </Link>
        {panel === "accounts" && <button type="button" className="ml-auto grid size-11 place-items-center text-white md:hidden" aria-label={refreshingCustomers ? "Refreshing customers" : "Refresh customers"} title="Refresh customers" disabled={refreshingCustomers} onClick={() => void refreshCustomers()}><svg className={refreshingCustomers ? "motion-safe:animate-spin" : undefined} aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.5 9a7 7 0 0 1 11.8-2L20 12M4 12l2.7 5a7 7 0 0 0 11.8-2"/></svg></button>}
        <span
          className="hidden border-l border-white/30 pl-4 lg:block"
          title="Secure account"
        >
          Operator workspace
        </span>
      </header>
      {menuOpen && <button type="button" aria-label="Close navigation" className="fixed inset-0 z-40 bg-black/50 md:hidden" onClick={() => { setMenuOpen(false); menuButton.current?.focus(); }} />}
      <aside
        id="main-nav"
        ref={menu}
        className={`fixed bottom-0 left-0 top-0 z-50 w-[85vw] max-w-80 overflow-y-auto bg-white text-sm shadow-xl md:top-sv-header md:z-30 md:max-w-none md:bg-sv-sidebar md:pt-3 md:shadow-none ${navCollapsed ? "md:hidden" : "md:block md:w-sv-sidebar"} ${menuOpen ? "block" : "hidden"}`}
      >
        <div className="bg-gradient-to-br from-[#a82360] to-[#ef1261] px-5 py-7 text-white md:hidden"><div className="mb-3 grid size-14 place-items-center rounded-full bg-white/25 text-2xl">C</div><strong className="text-lg">Cable</strong><p>Operator workspace</p></div>
        <nav aria-label="Main navigation">
          {nav.map(([href, title, icon]) => (
            <Link
              key={href}
              href={"/" + href}
              className={
                panel === href
                  ? "flex h-[58px] items-center gap-3 bg-[#fce7ef] px-5 text-[#a82360] md:h-[47px] md:bg-sv-sidebar-active md:text-white"
                  : "flex h-[58px] items-center gap-3 px-5 text-gray-700 hover:bg-gray-100 md:h-[47px] md:text-gray-200 md:hover:bg-sv-sidebar-sub"
              }
              onClick={() => setMenuOpen(false)}
              aria-current={panel === href ? "page" : undefined}
            >
              <span className="w-4 text-center text-base" aria-hidden="true">
                {icon}
              </span>
              {title}
              {panel === href && <i />}
            </Link>
          ))}
        </nav>
      </aside>
      <div className={`min-w-0 pt-sv-header ${navCollapsed ? "" : "md:pl-sv-sidebar"}`}>
        <main id="main" className="min-w-0 space-y-3 px-3 py-4 max-md:bg-[#d7dfec] max-md:pb-24 lg:px-[30px]">
          {panel !== "accounts" && (
            <h1 className="mb-3 text-2xl font-semibold max-md:hidden">
              {titles[panel] ?? "Page not found"}
            </h1>
          )}
          {(error || query.error) && (
            <div
              className="border-l-4 border-sv-red bg-red-50 px-3 py-2 text-red-900"
              role="alert"
            >
              <b>We couldn’t complete that.</b>
              <p>{error || query.error?.message}</p>
              <button
                className="sv-button border-sv-border bg-white text-sv-text"
                onClick={() => {
                  setError("");
                  query.refetch();
                }}
              >
                Try again
              </button>
            </div>
          )}
          {!campaignId && panel !== "unpaid" && query.isLoading && (
            <div className="flex flex-wrap items-center gap-2" role="status">
              <span className="size-4 rounded-full border-2 border-sv-border border-t-sv-primary motion-safe:animate-spin" />{" "}
              Loading your workspace…
            </div>
          )}
          {["accounts", "masters"].includes(panel) && (
            <CustomerAccounts masterPage={panel === "masters"} ready={ready} />
          )}
          {panel === "dashboard" && <Dashboard />}
          {panel === "unpaid" && <>
            <UnpaidAccounts ready={ready} />
          </>}
          {panel === "customers" && <AgentMessaging ready={ready} />}
          {campaignId && <CampaignDetails id={campaignId} />}
          {panel === "history" && !campaignId && (
            <section className="sv-panel">
              <div className="flex flex-wrap items-center gap-2 justify-between border-b border-sv-grid-border pb-2">
                <h2 className="text-lg font-semibold">Message campaigns</h2>
                <span>Updates every 10 seconds</span>
              </div>
              {rows.length ? (
                <div className="min-w-0 max-w-full overflow-auto">
                  <table className="w-full border-separate border-spacing-0">
                    <thead className="sticky top-0 z-10 bg-sv-primary text-white [&_tr]:bg-sv-primary">
                      <tr>
                        <th className="sv-th">Campaign</th>
                        <th className="sv-th">Created</th>
                        <th className="sv-th">Progress</th>
                        <th className="sv-th">Details</th>
                      </tr>
                    </thead>
                    <tbody className="[&>tr:nth-child(odd)]:bg-sv-row-alt [&>tr:nth-child(even)]:bg-sv-page">
                      {rows.map((r) => (
                        <tr key={r.id}>
                          <td className="sv-td">
                            <b>{r.title}</b>
                          </td>
                          <td className="sv-td">
                            {new Date(r.created_at).toLocaleDateString("en-IN")}
                          </td>
                          <td className="sv-td">
                            <span className="inline-block rounded-sv border border-sv-border bg-white px-2 py-0.5 text-xs">
                              {r.status.replaceAll("_", " ").toLowerCase()}
                            </span>
                          </td>
                          <td className="sv-td">
                            <Link
                              className="cursor-pointer text-sv-primary underline underline-offset-2"
                              href={`/history/${r.id}`}
                            >
                              View recipients
                            </Link>
                            <CampaignActions
                              id={r.id}
                              title={r.title}
                              status={r.status}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Empty
                  title="Your messages will appear here"
                  text="When a campaign is created, you can follow its progress here."
                />
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-sv-grid-border bg-white p-2">
                <span>Page {page + 1}</span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    className="sv-button border-sv-border bg-white text-sv-text"
                    disabled={!page}
                    onClick={() => {
                      setPage(page - 1);
                    }}
                  >
                    Previous
                  </button>
                  <button
                    className="sv-button border-sv-border bg-white text-sv-text"
                    disabled={rows.length < 50}
                    onClick={() => {
                      setPage(page + 1);
                    }}
                  >
                    Next
                  </button>
                </div>
              </div>
            </section>
          )}
          {panel === "settings" && (
            <div className="mx-auto grid w-full max-w-6xl gap-5 pb-8">
              <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-[#ecdee4] bg-gradient-to-br from-[#fff9fb] via-white to-[#faf5f8] px-5 py-6 sm:px-7"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-sv-primary">Your workspace</p><h2 className="mt-2 text-2xl font-bold tracking-tight text-[#292f3a]">Settings</h2><p className="mt-1 max-w-xl text-sm leading-6 text-sv-muted">Manage your payment details, WhatsApp messages and account in one place.</p></div><span className={'inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold '+(ready?'border-[#cce7d8] bg-[#effaf3] text-[#28724a]':'border-[#f0dcae] bg-[#fff9eb] text-[#946b20]')}><span aria-hidden="true" className={'size-2 rounded-full '+(ready?'bg-[#39a76a]':'bg-[#d59b27]')}/>{connection.isLoading?'Checking connection':ready?'WhatsApp configured':'Setup needs attention'}</span></div>
              <PaymentSettingsForm/>
              <PaymentHeader editable/>
              <div className="grid gap-5 lg:grid-cols-2">
                <section className="rounded-2xl border border-[#eadfe3] bg-white p-5 shadow-[0_8px_30px_rgba(64,33,47,0.04)] sm:p-6">
                  <div className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#eaf6f0] text-lg text-[#36875a]">
                    ↗
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base font-bold text-[#292f3a]">
                      Fast2SMS WhatsApp
                    </h2>
                    <p className="mt-1 text-sm leading-6 text-sv-muted">Connection and approved message templates.</p>
                    <span
                      className={'mt-3 inline-block rounded-full px-3 py-1 text-xs '+(
                        ready
                          ? "bg-[#effaf3] font-semibold text-[#28724a]"
                          : "bg-[#fff9eb] font-semibold text-[#946b20]"
                      )}
                    >
                      {ready ? "Configured" : "Needs attention"}
                    </span>
                    {connection.error&&<p role="alert">{connection.error.message}</p>}
                    {!!connection.data?.missing.length&&<p>Missing or invalid settings — {connection.data.missing.join(', ')}</p>}
                    {connection.data?.templates.map(t=><details className="mt-3 rounded-lg border border-[#eee6e9] bg-[#fcfafb] px-3 py-2 text-sm" key={t.id}><summary className="cursor-pointer font-semibold text-[#55505a]">{t.label} · {t.id}</summary><p className="mt-3 whitespace-pre-wrap leading-6 text-sv-muted">{t.body}</p></details>)}
                  </div></div>
                  <button
                    className="sv-button mt-5 min-h-10 rounded-lg border-[#e5dbe0] bg-white px-4 text-sv-text"
                    disabled={connection.isFetching}
                    onClick={() => connection.refetch()}
                  >
                    {connection.isFetching ? "Checking…" : "Check again"}
                  </button>
                </section>
                <section className="rounded-2xl border border-[#eadfe3] bg-white p-5 shadow-[0_8px_30px_rgba(64,33,47,0.04)] sm:p-6">
                  <div className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#f5f0e9] text-xs font-bold text-[#947455]">
                    OP
                  </span>
                  <div>
                    <h2 className="text-base font-bold text-[#292f3a]">Your account</h2>
                    <p className="mt-1 text-sm leading-6 text-sv-muted">
                      Manage access to your workspace.
                    </p>
                  </div></div>
                  <button
                    className="sv-button mt-5 min-h-10 rounded-lg border-[#e5dbe0] bg-white px-4 text-sv-text"
                    disabled={busy}
                    onClick={() =>
                      action(async () => {
                        await api("logout", {});
                        toast.success("Signed out.");
                        router.replace("/login");
                        router.refresh();
                      })
                    }
                  >
                    Sign out
                  </button>
                </section>
              </div>
            </div>
          )}
          <></>
        </main>
      </div>
    </div>
  );
}
function Empty({ title }: { title: string; text: string }) {
  return (
    <div className="p-6 text-center text-sv-muted">
      <span aria-hidden="true">▤</span>
      <h3 className="font-semibold">{title}</h3>
      <></>
    </div>
  );
}

"use client";
import Button from '@/src/components/common/Button';
import toast from "react-hot-toast";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {useFetchCampaignHistory} from '@/src/queries/campaignQueries';
import {useLogout} from '@/src/queries/authQueries';
import CustomerAccounts from "@/src/screens/accounts/CustomerAccounts";
import CustomerMessagePage from "@/src/screens/accounts/CustomerMessagePage";
import {customerAccountsRequest} from '@/src/queries/customerQueries';
import CampaignDetails from "@/src/screens/history/CampaignDetails";
import CampaignActions from "@/src/screens/history/components/CampaignActions";
import PaymentHeader from "@/src/screens/settings/PaymentHeader";
import PaymentSettingsForm from "@/src/screens/settings/PaymentSettings";
import {useMessagingSettings} from '@/src/queries/messagingQueries';
import UnpaidAccounts from "@/src/screens/unpaid/UnpaidAccounts";
import AgentMessaging from "@/src/screens/announcements/AgentMessaging";
import Dashboard from "@/src/screens/dashboard/Dashboard";
import MastersPage from "@/src/screens/masters/MastersPage";
import "@/src/screens/masters/masters.css";
import ConnectIcon from "./ConnectIcon";
import DTHIllustration from "./DTHIllustration";
import HeaderSearch from "./HeaderSearch";
import "./connect.css";
import "@/src/screens/announcements/whatsapp-message.css";
import { CampaignIcon, HistoryIcon, StatusBadge } from "@/src/screens/history/components/HistoryUI";
import "@/src/screens/history/history.css";
type Row = {
  id: string;
  name: string;
  phone: string;
  customer_code: string;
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
  {href:"/dashboard", panel:"dashboard", title:"Dashboard", icon:"grid"},
  {href:"/accounts", panel:"accounts", title:"Customer list", icon:"users"},
  {href:"/accounts?filter=unpaid", panel:"unpaid", title:"Unpaid bills", icon:"receipt"},
  {href:"/customers", panel:"customers", title:"WhatsApp Message", icon:"whatsapp"},
  {href:"/history", panel:"history", title:"Message history", icon:"messages"},
] as const;
const titles: Record<string, string> = {
  dashboard: "Dashboard",
  accounts: "All customers",
  masters: "Masters",
  unpaid: "Unpaid bills",
  customers: "WhatsApp Message",
  history: "Every message, accounted for.",
  settings: "Let’s keep you connected.",
};
export default function Workspace({
  campaignId,
  panelOverride,
  masterSection,
  customerMessage = false,
  dashboardNow,
}: { campaignId?: string; panelOverride?: string; masterSection?: string; customerMessage?: boolean; dashboardNow?: string } = {}) {
  const { panel } = useParams<{ panel: string }>();
  const [navCollapsed, setNavCollapsed] = useState(false);
  const current = campaignId ? "history" : panelOverride ?? panel;
  return (
    <Panel
      key={campaignId ?? current}
      panel={current}
      campaignId={campaignId}
      masterSection={masterSection}
      customerMessage={customerMessage}
      dashboardNow={dashboardNow}
      navCollapsed={navCollapsed}
      setNavCollapsed={setNavCollapsed}
    />
  );
}
function Panel({ panel, campaignId, masterSection, customerMessage, dashboardNow, navCollapsed, setNavCollapsed }: { panel: string; campaignId?: string; masterSection?: string; customerMessage?: boolean; dashboardNow?: string; navCollapsed: boolean; setNavCollapsed: (collapsed: boolean) => void }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mastersOpen, setMastersOpen] = useState(panel === "masters");
  const cache = useQueryClient();
  const logout=useLogout();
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
        const links = menu.current?.querySelectorAll<HTMLElement>("a[href], button:not([disabled])");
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
  const query = useFetchCampaignHistory(path,page,!campaignId && panel === "history");
  const connection=useMessagingSettings();
  const ready=!!connection.data?.configured && connection.data.templates.length>0;
  const rows: Row[] = Array.isArray(query.data) ? query.data : [];
  async function refreshCustomers() {
    setRefreshingCustomers(true);
    try {
      await cache.invalidateQueries({queryKey:["customer-accounts"],exact:true,refetchType:"none"});
      await cache.fetchQuery({queryKey:["customer-accounts"],queryFn:()=>customerAccountsRequest(),staleTime:0});
      toast.success("Customers refreshed.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Unable to refresh customers."); }
    finally { setRefreshingCustomers(false); }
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
    <div className="connect-shell">
      <a
        className="sr-only focus:not-sr-only focus:fixed focus:top-1 focus:left-2 focus:z-50 focus:bg-white focus:p-2"
        href="#main"
      >
        Skip to content
      </a>
      <header className="connect-header">
        <Link href="/dashboard" className="connect-brand"><ConnectIcon name="tv"/><span>Cable Connect</span></Link>
        <Button type="button" className="connect-menu connect-desktop-menu" aria-controls="main-nav" aria-expanded={!navCollapsed} aria-label={navCollapsed ? "Expand navigation" : "Collapse navigation"} onClick={() => setNavCollapsed(!navCollapsed)}><ConnectIcon name="menu"/></Button>
        <Button type="button" ref={menuButton} className="connect-menu connect-mobile-menu" aria-controls="main-nav" aria-expanded={menuOpen} aria-label="Toggle navigation" onClick={() => setMenuOpen(!menuOpen)}><ConnectIcon name="menu"/></Button>
        <HeaderSearch />
        {panel === "accounts" && <Button type="button" className="connect-refresh" aria-label="Refresh customers" title="Refresh customers" disabled={refreshingCustomers} onClick={() => void refreshCustomers()}><HistoryIcon name="refresh" /></Button>}
        <Link className="connect-status" href="/settings"><span className="connect-status-dot" style={{background:ready ? '#8de99c' : '#f5c65b'}}/>{connection.isLoading ? "Checking WhatsApp..." : ready ? "Fast2SMS configured" : "WhatsApp needs attention"}</Link>
        <span className="connect-operator"><ConnectIcon name="user"/>Operator</span>
      </header>
      {menuOpen && <Button type="button" aria-label="Close navigation" className="fixed inset-0 z-40 bg-black/50 md:hidden" onClick={() => {setMenuOpen(false);menuButton.current?.focus();}} />}
      <aside id="main-nav" ref={menu} className={`connect-sidebar ${navCollapsed ? "connect-collapsed" : ""} ${menuOpen ? "connect-open" : ""}`}>
        <nav aria-label="Main navigation" className="connect-nav">
          {nav.map(item => {const active = item.panel === "unpaid" ? panel === "accounts" && searchParams.get("filter") === "unpaid" : panel === item.panel && !(item.panel === "accounts" && searchParams.get("filter") === "unpaid");return <Link key={item.href} href={item.href} className="connect-nav-link" aria-current={active ? "page" : undefined} onClick={() => setMenuOpen(false)}><ConnectIcon name={item.icon}/>{item.title}</Link>})}
          <div className="connect-divider"/>
          <Button type="button" className={`connect-nav-link connect-masters-button ${panel === "masters" ? "connect-masters-active" : ""}`} aria-expanded={mastersOpen} aria-controls="masters-submenu" onClick={() => setMastersOpen(!mastersOpen)}><ConnectIcon name="layers"/><span>Masters</span><ConnectIcon name="chevron" className={`connect-master-chevron ${mastersOpen ? "open" : ""}`}/></Button>
          <div id="masters-submenu" className={`connect-master-sub ${mastersOpen ? "open" : ""}`} inert={!mastersOpen}>
            {([['monthly-plans','Monthly plans','package'],['add-on-channels','Add-on channels','tv'],['collection-agents','Collection agents','user'],['streets','Streets','pin'],['whatsapp-templates','WhatsApp templates','messages']] as const).map(([slug,label,icon])=><Link key={slug} href={`/masters/${slug}`} className="connect-nav-link" aria-current={masterSection === slug ? "page" : undefined} onClick={() => setMenuOpen(false)}><ConnectIcon name={icon}/>{label}</Link>)}
          </div>
          <Link href="/settings" className="connect-nav-link" aria-current={panel === "settings" ? "page" : undefined} onClick={() => setMenuOpen(false)}><ConnectIcon name="settings"/>Settings</Link>
        </nav>
        <div className="connect-sidebar-bottom"><DTHIllustration/><Button type="button" className="connect-nav-link connect-signout" disabled={busy} onClick={() => action(async () => {await logout.mutateAsync();toast.success("Signed out.");router.replace("/login");router.refresh();})}><ConnectIcon name="logout"/>Sign out</Button></div>
      </aside>
      <div className={`connect-content ${navCollapsed ? "" : "connect-content-expanded"}`}>
        <main id="main" className={`connect-main space-y-3 ${panel === "customers" || customerMessage ? "whatsapp-content whatsapp-compact-main" : ""}`}>
          {customerMessage && <div className="history-ui flex flex-wrap items-center justify-between gap-4 pb-2"><h1 className="history-title"><HistoryIcon name="messages"/>WhatsApp Message</h1><Link className="history-button history-button-primary" href="/accounts"><HistoryIcon name="arrowLeft"/>Back to customers</Link></div>}
          {panel === "history" && <div className="history-ui flex flex-wrap items-center justify-between gap-4 pb-2"><h1 className="history-title"><HistoryIcon name="messages" />Every message, accounted for.</h1>{campaignId && <Link className="history-button history-button-primary" href="/history"><HistoryIcon name="arrowLeft" />Back to message history</Link>}</div>}
          {panel !== "accounts" && panel !== "history" && panel !== "dashboard" && panel !== "masters" && (
            <h1 className={panel === "customers" ? "text-2xl font-semibold" : "mb-3 text-2xl font-semibold max-md:hidden"}>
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
              <Button
                className="sv-button border-sv-border bg-white text-sv-text"
                onClick={() => {
                  setError("");
                  query.refetch();
                }}
              >
                Try again
              </Button>
            </div>
          )}
          {!campaignId && panel !== "unpaid" && query.isLoading && (
            <div className="flex flex-wrap items-center gap-2" role="status">
              <span className="size-4 rounded-full border-2 border-sv-border border-t-sv-primary motion-safe:animate-spin" />{" "}
              Loading your workspace…
            </div>
          )}
          {panel === "accounts" && !customerMessage && (
            <CustomerAccounts key={searchParams.toString()} masterPage={false} initialSearch={searchParams.get("search") ?? ""} initialAction={searchParams.get("action") ?? ""} initialUnpaid={searchParams.get("filter") === "unpaid"} initialAgent={searchParams.get("agent") ?? ""} />
          )}
          {customerMessage && <CustomerMessagePage />}
          {panel === "masters" && masterSection && <MastersPage key={masterSection} section={masterSection} />}
          {panel === "dashboard" && dashboardNow && <Dashboard initialNow={dashboardNow} />}
          {panel === "unpaid" && <>
            <UnpaidAccounts ready={ready} />
          </>}
          {panel === "customers" && <AgentMessaging ready={ready} />}
          {campaignId && <CampaignDetails id={campaignId} />}
          {panel === "history" && !campaignId && (
            <section className="history-ui history-card">
              <div className="history-card-pad history-card-heading"><div><h2>Message campaigns</h2><p className="history-muted text-sm mt-2">To check Fast2SMS delivery reports, open a campaign with View recipients, then select Refresh delivery reports.</p></div><span className="history-meta"><HistoryIcon name="refresh" />Campaign list updates every 10 seconds</span></div>
              <div className="history-table-wrap"><table className="history-table">
                <thead><tr><th>Campaign</th><th>Created</th><th>Progress</th><th>Actions</th></tr></thead>
                <tbody>{rows.map((r) => <tr key={r.id}>
                  <td><div className="history-campaign"><CampaignIcon title={r.title} /><span>{r.title}</span></div></td>
                  <td>{new Date(r.created_at).toLocaleDateString("en-IN")}</td>
                  <td><StatusBadge status={r.status} /></td>
                  <td><div className="history-actions"><Link className="history-button history-button-primary" href={`/history/${r.id}`}><HistoryIcon name="users" />View recipients</Link><CampaignActions id={r.id} title={r.title} status={r.status} /></div></td>
                </tr>)}</tbody>
              </table></div>
              {!rows.length && <Empty title="Your messages will appear here" text="When a campaign is created, you can follow its progress here." />}
              <div className="history-pagination"><span className="history-muted">Page {page + 1}</span><div className="flex items-center gap-2"><Button className="history-button" disabled={!page} onClick={() => setPage(page - 1)}><HistoryIcon name="chevronLeft" />Previous</Button><Button className="history-button" disabled={rows.length < 50} onClick={() => setPage(page + 1)}>Next<HistoryIcon name="chevronRight" /></Button></div></div>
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
                    <p className="mt-1 text-sm leading-6 text-sv-muted">Active templates from Fast2SMS. <Link className="underline" href="/masters/whatsapp-templates">Configure templates</Link></p>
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
                  <Button
                    className="sv-button mt-5 min-h-10 rounded-lg border-[#e5dbe0] bg-white px-4 text-sv-text"
                    disabled={connection.isFetching}
                    onClick={() => connection.refetch()}
                  >
                    {connection.isFetching ? "Checking…" : "Check again"}
                  </Button>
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
                  <Button
                    className="sv-button mt-5 min-h-10 rounded-lg border-[#e5dbe0] bg-white px-4 text-sv-text"
                    disabled={busy}
                    onClick={() =>
                      action(async () => {
                        await logout.mutateAsync();
                        toast.success("Signed out.");
                        router.replace("/login");
                        router.refresh();
                      })
                    }
                  >
                    Sign out
                  </Button>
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

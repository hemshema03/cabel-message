"use client";
import Button, {ButtonSpinner} from '@/src/components/common/Button';
import Dropdown from '@/src/components/common/Dropdown';
import Input from '@/src/components/common/Input';
import SearchBox from '@/src/components/common/SearchBox';
import toast from "react-hot-toast";
import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import {useFetchCustomers,useSaveCustomerAccounts} from '@/src/queries/customerQueries';
import {useRouter} from "next/navigation";
import {messageSelectionKey} from "@/lib/message-selection";
import TamilNameInput, { TamilSearchMic } from "@/src/components/common/TamilNameInput";
import TemplateMaster from "@/src/screens/masters/TemplateMaster";
import {
  accountForm,
  blankForm,
  columns,
  newCustomerFormSchema,
  selectMainPackage,
  formatInstallationDateInput,
  type Account,
  type Form,
  type Master,
  type Street,
} from "@/lib/customer-profiles";

const masterSections = [
  { kind: "plan", title: "Monthly plans", field: "Plan name" },
  { kind: "channel", title: "Add-on channels", field: "Channel name" },
  { kind: "agent", title: "Collection agents", field: "Agent name" },
  { kind: "street", title: "Streets", field: "Street name" },
] as const;

const tableColumns = [
  ["select", "Select"],
  ["actions", "Actions"],
  ...columns,
  ["channels", "Add-on channels"],
  ["monthly_total", "Monthly total"],
] as const;
type ColumnKey = (typeof tableColumns)[number][0];
const filterKeys = [
  "customer_code", "name", "mobile", "vc", "box", "mso", "street",
  "plan", "agent", "status", "payment_status", "channels", "door",
] as const satisfies readonly (ColumnKey | "payment_status")[];
type FilterKey = (typeof filterKeys)[number];
type Filters = Partial<Record<FilterKey, string>>;
const columnLabels = Object.fromEntries(tableColumns);
const printColumns = [
  ["select", "8%", "select"],
  ["customer_code", "10%", "customer-id"],
  ["name", "27%", "customer-name"],
  ["mobile", "15%", "mobile"],
  ["vc", "18%", "vc-number"],
  ["balance", "12%", "outstanding-amount"],
] as const;

function dropdownOptions(key: FilterKey, accounts: Account[], masters: Master[], streets: Street[]) {
  let values: string[];
  switch (key) {
    case "payment_status":
      return ["Paid", "Unpaid"];
    case "street":
      values = [...streets.map(street => street.name), ...accounts.map(row => row.profile.street ?? "")];
      break;
    case "plan":
    case "agent":
      values = [
        ...masters.filter(item => item.kind === key).map(item => item.name),
        ...accounts.map(row => row.profile[key] ?? ""),
      ];
      break;
    case "channels":
      values = [
        ...masters.filter(item => item.kind === "channel").map(item => item.name),
        ...accounts.flatMap(row => row.profile.channels ?? []),
      ];
      break;
    case "status":
      values = accounts.map(row => row.profile.status || (row.is_active ? "Active" : "Inactive"));
      break;
    default:
      return null;
  }
  return [...new Set(values.map(value => value.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

function Popup({
  title,
  onClose,
  busy = false,
  children,
}: {
  title: string;
  onClose: () => void;
  busy?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={
        title === "Customer details"
          ? "sv-dialog w-[calc(100%-28px)] max-w-[380px] max-h-[90dvh] overflow-y-auto rounded-lg border-0 bg-[#fafafa] shadow-xl"
          : title === "Payment"
            ? "sv-dialog w-[calc(100%-32px)] max-w-[460px] max-h-[calc(100dvh-32px)] overflow-y-auto rounded-xl border border-sv-border shadow-2xl"
          : title === "Edit customer"
          ? "sv-dialog w-[calc(100%-16px)] border-sv-edit-header max-md:inset-0 max-md:m-0 max-md:h-dvh max-md:max-h-dvh max-md:w-full max-md:border-0 lg:w-[84%]"
          : title === "Advanced Filter"
            ? "sv-dialog w-[calc(100%-20px)] border-sv-primary my-1 max-md:inset-y-0 max-md:right-0 max-md:left-auto max-md:my-0 max-md:h-dvh max-md:max-h-dvh max-md:w-[85%] max-md:border-0"
            : "sv-dialog w-[calc(100%-20px)] border-sv-primary my-1 max-md:max-h-[85dvh] max-md:rounded-lg"
      }
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <header
        className={
          title === "Customer details"
            ? "absolute right-1 top-1 z-20 text-slate-500"
            : title === "Edit customer"
            ? "sticky top-0 z-20 flex h-[54px] items-center justify-between bg-sv-edit-header px-4 text-white max-md:bg-[#a82360]"
            : "sticky top-0 z-20 flex items-center justify-between bg-sv-primary px-5 text-white"
        }
      >
        <h2
          className={
            title === "Customer details"
              ? "sr-only"
              : title === "Advanced Filter"
              ? "flex min-h-[70px] items-center text-2xl font-semibold max-md:min-h-[56px] max-md:text-lg"
              : "py-3.5 text-lg font-semibold"
          }
        >
          {title === "Advanced Filter" ? <><span className="md:hidden">Customer Filter &amp; Sort</span><span className="hidden md:inline">{title}</span></> : title}
        </h2>
        <Button
          type="button"
          aria-label="Close dialog"
          disabled={busy}
          className="px-2 text-2xl"
          onClick={onClose}
        >
          &times;
        </Button>
      </header>
      {children}
    </dialog>
  );
}
const optionalColumns = tableColumns.filter(
  ([key]) => key !== "select" && key !== "actions",
);
const configurableColumns = [...optionalColumns, ["actions", "Actions"]] as const;
const columnKeys: ColumnKey[] = configurableColumns.map(([key]) => key);
const defaultColumns: ColumnKey[] = ["customer_code", "name", "mobile", "vc", "balance", "actions"];
const preferenceKey = "cable.customer-directory.columns.v2";

function savedColumns(): ColumnKey[] {
  try {
    const current = window.localStorage.getItem(preferenceKey);
    const legacy = current === null ? window.localStorage.getItem("cable.customer-directory.columns.v1") : null;
    const saved: unknown = JSON.parse(current ?? legacy ?? "null");
    if (Array.isArray(saved)) {
      const valid = columnKeys.filter((key) => saved.includes(key));
      if (legacy !== null) valid.push("actions");
      if (valid.length) return valid;
    }
  } catch {
    /* Use defaults when browser storage is unavailable. */
  }
  return defaultColumns;
}

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
function monthlyRent(base: string | number, channelFee: number, discount: string | number = 0) {
  return (
    Math.max(0, Math.round(Number(base) * 100) + Math.round(Number(channelFee) * 100) - Math.round(Number(discount || 0) * 100)) /
    100
  );
}
const idOrder = new Intl.Collator("en-IN", { numeric: true });
export function Profile({
  form,
  setForm,
  masters,
  streets,
  editing,
  busy,
  onSave,
  onClose,
}: {
  form: Form;
  setForm: (f: Form) => void;
  masters: Master[];
  streets: Street[];
  editing: boolean;
  busy: boolean;
  onSave: () => void;
  onClose: () => void;
}) {
  const change = (key: keyof Form, value: string) =>
    setForm({ ...form, [key]: value });
  const [channelSearch, setChannelSearch] = useState("");
  const pickerRef = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function closeOutside(event: PointerEvent) {
      const picker = pickerRef.current;
      if (
        picker?.open &&
        event.target instanceof Node &&
        !picker.contains(event.target)
      ) {
        picker.open = false;
      }
    }
    document.addEventListener("pointerdown", closeOutside);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
    };
  }, []);
  const channels = masters.filter((item) => item.kind === "channel");
  const channelFee = channels.reduce(
    (sum, item) =>
      form.channels.includes(item.name) ? sum + Number(item.amount) : sum,
    0,
  );
  const matchingChannels = channels.filter((item) =>
    item.name.toLowerCase().includes(channelSearch.trim().toLowerCase()),
  );
  const fieldOrder:Record<string,string[]>={
    'Customer details':['name','customer_code','status','door','street','area','city','mobile','agent'],
    'Connection details':['box','vc','mso','plan','monthly_rent','balance','installation_amount'],
  };
  const requiredFields=new Set(['customer_code','door','street','area','city','mobile','agent','vc','plan','monthly_rent']);
  const canSave=editing||newCustomerFormSchema.safeParse(form).success;
  return (
    <form
      className="bg-white"
      onSubmit={(e) => {
        e.preventDefault();
        onSave();
      }}
    >
      <fieldset disabled={busy} className="min-w-0">
        {editing && <div className="m-3 rounded-md bg-[#505b6c] p-3 text-white md:hidden"><p className="text-lg font-bold"><span className={`mr-2 inline-block size-3 rounded-full ${form.status.toLowerCase() === "active" ? "bg-[#4caf50]" : "bg-gray-400"}`} />{form.name}</p><p>ID : {form.customer_code}</p><p className="break-words text-right text-sm">{[form.door, form.street, form.area, form.city].filter(Boolean).join(", ")}</p></div>}
        <div className="grid items-start gap-[30px] p-4 max-md:bg-[#f7f7f7] md:grid-cols-2 lg:p-[22px]">
          {(["Customer details", "Connection details"] as const).map(
            (section) => (
              <section key={section} className="min-w-0 space-y-3 max-md:rounded-md max-md:bg-white max-md:p-3 max-md:shadow-sm">
                <div className="flex items-center justify-between gap-3"><h3 className="font-bold text-sv-muted uppercase">{section}</h3>{section === "Connection details" && !editing && <span className="text-xs text-sv-muted"><span className="font-bold text-sv-red">*</span> Required field</span>}</div>
                <div
                  className={
                    section === "Connection details"
                      ? "space-y-3 rounded-sv border border-sv-yellow p-4"
                      : "space-y-3"
                  }
                >
                  {section === "Connection details" && (
                    <h4 className="-mx-4 -mt-4 mb-4 bg-sv-yellow px-4 py-3 font-semibold">
                      Connection and package details
                    </h4>
                  )}
                  {columns
                    .filter(([key]) => fieldOrder[section].includes(key))
                    .sort(([first],[second])=>fieldOrder[section].indexOf(first)-fieldOrder[section].indexOf(second))
                    .map(([key, label]) => (
                      <Fragment key={key}>
                        {key === "door" && (
                          <h3 className="font-bold text-sv-muted uppercase">
                            Contact details
                          </h3>
                        )}
                        {key === "street" ? (
                          <div key={key}>
                            <label className="sv-form-row">
                              <span>Street {!editing&&<span className="text-sv-red" aria-hidden="true">*</span>}</span>
                              <Dropdown
                                className="sv-field"
                                disabled={!streets.length}
                                required={!editing}
                                value={form.street_id ?? ""}
                                onChange={(event) => {
                                  const street = streets.find(
                                    (item) => item.id === event.target.value,
                                  );
                                  setForm({
                                    ...form,
                                    street_id: street?.id,
                                    street: street?.name ?? "",
                                    area: street?.area ?? "",
                                    city: street?.city ?? "",
                                  });
                                }}
                              >
                                <option value="">
                                  {form.street && !form.street_id
                                    ? form.street
                                    : "Select a street"}
                                </option>
                                {streets.map((street) => (
                                  <option key={street.id} value={street.id}>
                                    {street.name} — {street.area}, {street.city}
                                  </option>
                                ))}
                              </Dropdown>
                            </label>
                            {!streets.length && (
                              <small>
                                Add streets in Masters to select one here.
                              </small>
                            )}
                          </div>
                        ) : key === "name" ? (
                          <TamilNameInput
                            key={key}
                            value={form.name}
                            onChange={(value) => change("name", value)}
                          />
                        ) : (
                          <label
                            key={key}
                            className={
                              key === "plan"
                                ? "sv-form-row rounded-sv bg-sv-green p-3 text-white"
                                : "sv-form-row"
                            }
                          >
                            <span>{key === "monthly_rent" ? "BASE PLAN AMOUNT" : label}{(!editing&&requiredFields.has(key)||editing&&key==='customer_code')&&<> <span className="text-sv-red" aria-hidden="true">*</span></>}</span>
                            {key === "plan" || key === "agent" ? (
                              <Dropdown
                                className="sv-field"
                                value={form[key]}
                                required={!editing}
                                onChange={(e) => {
                                  const value = e.target.value;
                                  if(key==='plan')setForm(selectMainPackage(form,masters.find(m=>m.kind==='plan'&&m.name===value),editing));
                                  else change(key,value);
                                }}
                              >
                                <option value="">{key==='plan'?'Select main package':'Select collection agent'}</option>
                                {masters
                                  .filter((m) => m.kind === key)
                                  .map((m) => (
                                    <option key={m.name}>{m.name}</option>
                                  ))}
                              </Dropdown>
                            ) : key === "box" ? (
                              <Dropdown className="sv-field" value={form.box} onChange={event=>change('box',event.target.value)}>
                                <option value="">Select HD or SD</option>
                                {editing&&form.box&&!['HD','SD'].includes(form.box)&&<option value={form.box}>{form.box}</option>}
                                <option value="HD">HD</option><option value="SD">SD</option>
                              </Dropdown>
                            ) : key === "status" ? (
                              <Dropdown
                                className="sv-field"
                                value={form.status}
                                onChange={(e) => change(key, e.target.value)}
                              >
                                {[
                                  ...new Set([
                                    "Active",
                                    "Inactive",
                                    form.status,
                                  ]),
                                ].map((v) => (
                                  <option key={v}>{v}</option>
                                ))}
                              </Dropdown>
                            ) : (
                              <Input
                                className="sv-field"
                                required={key === "customer_code" || (editing&&key === "balance") || (!editing&&requiredFields.has(key))}
                                value={form[key]}
                                readOnly={
                                  key === "area" ||
                                  key === "city" ||
                                  (!editing&&key === "monthly_rent")
                                }
                                type={
                                  key === "monthly_rent" || key === "installation_amount" || key === "balance"
                                    ? "number"
                                    : "text"
                                }
                                step="0.01"
                                min={key === "monthly_rent" || key === "installation_amount" ? 0 : undefined}
                                onChange={(e) => change(key, e.target.value)}
                              />
                            )}
                          </label>
                        )}
                        {key === "installation_amount" && <label className="sv-form-row"><span>INSTALLATION DATE</span><Input className="sv-field" type="text" inputMode="numeric" placeholder="DD/MM/YYYY" pattern="[0-9]{2}/[0-9]{2}/[0-9]{4}" maxLength={10} value={form.installation_date} onChange={event=>change('installation_date',formatInstallationDateInput(event.target.value))}/></label>}
                      </Fragment>
                    ))}
                  {section === "Connection details" && <label className="sv-form-row">
                    Monthly discount (INR)
                    <Input className="sv-field" type="number" max="9999999999" step="0.01" value={form.discount} onChange={(event) => change("discount", event.target.value)} />
                  </label>}
                </div>
                {section === "Connection details" && (
                  <>
                    <details
                      ref={pickerRef}
                      onBlur={(event) => {
                        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
                          event.currentTarget.open = false;
                        }
                      }}
                      className="relative rounded-sv border border-sv-border [&_summary]:bg-sv-blue [&_summary]:px-3 [&_summary]:py-2 [&_summary]:text-white [&_summary_span]:ml-2 [&>p]:p-3"
                      onToggle={(event) => {
                        if (!event.currentTarget.open) setChannelSearch("");
                      }}
                      onKeyDown={(event) => {
                        if (
                          event.key === "Escape" &&
                          event.currentTarget.open
                        ) {
                          event.preventDefault();
                          event.stopPropagation();
                          event.currentTarget.open = false;
                          event.currentTarget.querySelector("summary")?.focus();
                        }
                      }}
                    >
                      <summary>
                        Add-on channels{" "}
                        <span>
                          {form.channels.length
                            ? form.channels.join(", ")
                            : "Select channels"}
                        </span>
                      </summary>
                      {channels.length ? (
                        <div className="grid gap-2 p-2">
                          <SearchBox
                            className="sv-field"
                            type="search"
                            aria-label="Search add-on channels"
                            placeholder="Search channels"
                            value={channelSearch}
                            onChange={(event) =>
                              setChannelSearch(event.target.value)
                            }
                            onKeyDown={(event) => {
                              if (event.key === "Enter") event.preventDefault();
                            }}
                          />
                          <div className="max-h-52 overflow-auto">
                            {matchingChannels.map((channel) => (
                              <label className="relative flex items-center gap-2 p-1.5 hover:bg-sv-page" key={channel.name}>
                                <Input
                                  className="peer absolute inset-0 z-10 m-0 size-full cursor-pointer opacity-0"
                                  type="checkbox"
                                  checked={form.channels.includes(channel.name)}
                                  onChange={(event) => {
                                    const selected = event.target.checked
                                      ? [...form.channels, channel.name]
                                      : form.channels.filter(
                                          (name) => name !== channel.name,
                                        );
                                    setForm({ ...form, channels: selected });
                                  }}
                                />
                                <span aria-hidden="true" className="grid size-3.5 shrink-0 place-items-center rounded-[2px] border border-sv-muted text-[11px] leading-none text-transparent peer-checked:border-sv-primary peer-checked:bg-sv-primary peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-sv-primary">✓</span>
                                <span>{channel.name}</span>
                                <small className="ml-auto">{currency.format(channel.amount)}</small>
                              </label>
                            ))}
                            {!matchingChannels.length && (
                              <p>No matching channels.</p>
                            )}
                          </div>
                        </div>
                      ) : (
                        <p>Create channels in Masters to assign them here.</p>
                      )}
                    </details>
                    {editing&&<p aria-live="polite">
                      <strong>
                        Monthly rent{" "}
                        {currency.format(
                          monthlyRent(form.monthly_rent, channelFee, form.discount),
                        )}
                      </strong>
                      {" · "}
                      {currency.format(Number(form.monthly_rent))} base +{" "}
                      {currency.format(channelFee)} add-ons {Number(form.discount || 0) < 0 ? "+" : "−"}{" "}
                      {currency.format(Math.abs(Number(form.discount || 0)))}{" "}
                      {Number(form.discount || 0) < 0 ? "surcharge" : "discount"}
                    </p>}
                  </>
                )}
              </section>
            ),
          )}
        </div>
        <div className="sv-footer">
          <Button className="sv-button bg-sv-primary text-white" loading={busy} disabled={!canSave}>
            Save customer
          </Button>
          <Button
            type="button"
            className="sv-button border-sv-border bg-white text-sv-text"
            onClick={onClose}
          >
            Cancel
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
export default function CustomerAccounts({
  masterPage, initialSearch = "", initialAction = "", initialUnpaid = false, initialAgent = "",
}: {
  masterPage: boolean; initialSearch?: string; initialAction?: string; initialUnpaid?: boolean; initialAgent?: string;
}) {
  const router=useRouter();
  const [category, setCategory] = useState<Master["kind"] | "street" | "templates" | null>(
    null,
  );
  const [shown, setShown] = useState<ColumnKey[]>(savedColumns);
  function showColumns(keys: ColumnKey[]) {
    setShown(keys);
    try {
      window.localStorage.setItem(preferenceKey, JSON.stringify(keys));
    } catch {
      /* The selection still applies for this visit. */
    }
  }
  const cache = useQueryClient();
  const saveAccounts=useSaveCustomerAccounts();
  const query = useFetchCustomers(!masterPage || (category !== null && category !== "templates"));
  const [editor, setEditor] = useState<{ id?: string; form: Form; expectedBalance?: number } | null>(
    initialAction === "add" && !masterPage ? { form: blankForm() } : null,
  );
  const [search, setSearch] = useState(initialSearch);
  const [filters, setFilters] = useState<Filters>({ ...(initialUnpaid ? { payment_status: "unpaid" } : {}), ...(initialAgent ? { agent: initialAgent } : {}) });
  const [draft, setDraft] = useState<Filters | null>(null);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(1000);
  const [descending, setDescending] = useState(false);
  const [draftDescending, setDraftDescending] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [importing, setImporting] = useState(false);
  const [agentEdit, setAgentEdit] = useState<{ original: string; name: string } | null>(null);
  const [mobileDetails, setMobileDetails] = useState<string | null>(null);
  const [payment, setPayment] = useState<{ row: Account; amount: string } | null>(null);
  const [mobileTools, setMobileTools] = useState(false);
  const [mobileSelect, setMobileSelect] = useState(false);
  const [pricedEdit, setPricedEdit] = useState<{ original: string; name: string; amount: string } | null>(null);

  const [error, setError] = useState("");
  const invalidateCustomerData = () => cache.invalidateQueries({ predicate: (query) => ["customer-accounts", "unpaid-accounts", "collection-agents", "campaign-details"].includes(String(query.queryKey[0])) });
  async function save(payload: unknown, done?: () => void) {
    setBusy(true);
    setError("");
    try {
      const result = await saveAccounts.mutateAsync(payload);
      done?.();
      toast.success(result.message);
      void invalidateCustomerData().catch(() => toast.error("Could not refresh customer data. Refresh the page to see the latest balances."));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to save.");
    } finally {
      setBusy(false);
    }
  }
  function addMaster(e: FormEvent<HTMLFormElement>, kind: Master["kind"]) {
    e.preventDefault();
    const form = e.currentTarget;
    const values = new FormData(form);
    void save(
      {
        action: "master",
        kind,
        name: values.get("name"),
        amount: Number(values.get("amount") || 0),
      },
      () => form.reset(),
    );
  }
  function openCategory(next: Master["kind"] | "street" | "templates" | null) {
    setCategory(next);
    setAgentEdit(null);
    setPricedEdit(null);

    setError("");
  }
  if (masterPage && category === null)
    return (
      <nav
        aria-label="Master categories"
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        {masterSections.map((section) => (
          <Button
            key={section.kind}
            type="button"
            className="flex items-center justify-between rounded-sv border border-sv-border border-t-[3px] border-t-sv-primary bg-white px-4 py-5 text-base font-semibold hover:bg-sv-row-alt"
            onClick={() => openCategory(section.kind)}
          >
            {section.title}
            <span aria-hidden="true"> &rarr;</span>
          </Button>
        ))}
        <Button type="button" className="flex items-center justify-between rounded-sv border border-sv-border border-t-[3px] border-t-sv-primary bg-white px-4 py-5 text-base font-semibold hover:bg-sv-row-alt" onClick={() => openCategory("templates")}>WhatsApp templates <span aria-hidden="true"> &rarr;</span></Button>
      </nav>
    );
  const back = masterPage && (
    <Button
      className="sv-button border-sv-border bg-white text-sv-text"
      disabled={busy}
      onClick={() => openCategory(null)}
    >
      &larr; Back to Masters
    </Button>
  );
  if (masterPage && category === "templates") return <div className="space-y-4">{back}<TemplateMaster/></div>;
  if (query.isPending) return <p role="status">Loading customer accounts…</p>;
  if (!query.data)
    return (
      <>
        {back}
        <p
          className="border-l-4 border-sv-red bg-red-50 px-3 py-2 text-red-900"
          role="alert"
        >
          {query.error?.message}{" "}
          <Button onClick={() => query.refetch()}>Retry</Button>
        </p>
      </>
    );
  const { accounts, masters, streets = [], streetsAvailable } = query.data;
  const terms = filterKeys.filter((key) => filters[key]?.trim());
  const filtered = accounts.filter((row) => {
    const searchText = search.trim().toLowerCase();
    if (
      searchText &&
      ![
        row.customer_code,
        row.name,
        row.phone,
        row.area,
        row.profile.agent,
        row.profile.vc,
      ].some((v) => v?.toLowerCase().includes(searchText))
    )
      return false;
    if (!terms.length) return true;
    const values = accountForm(row);
    return terms.every((key) => {
      const term = filters[key]!.trim().toLowerCase();
      if (key === "payment_status")
        return term === "paid" ? Number(row.balance) <= 0 : Number(row.balance) > 0;
      if (key === "channels")
        return values.channels.some(name => name.trim() === filters[key]);
      if (key === "street" || key === "plan" || key === "agent" || key === "status")
        return values[key].trim() === filters[key];
      return values[key].toLowerCase().includes(term);
    });
  });
  filtered.sort((a, b) =>
    descending
      ? idOrder.compare(b.customer_code, a.customer_code)
      : idOrder.compare(a.customer_code, b.customer_code),
  );
  function printCustomers() {
    const frame = document.createElement("iframe");
    frame.style.cssText = "position:fixed;width:0;height:0;border:0";
    document.body.appendChild(frame);
    const doc = frame.contentDocument;
    const printWindow = frame.contentWindow;
    if (!doc || !printWindow) {
      frame.remove();
      toast.error("Unable to open the print preview.");
      return;
    }
    doc.title = "Customers";
    const style = doc.createElement("style");
    style.textContent = `
      @page {
        size: A4 portrait;
        margin: 8mm;
      }
      @media print {
        * { box-sizing: border-box; }
        html, body {
          width: 100%;
          margin: 0;
          padding: 0;
          color: #000;
          font: 10.5pt Arial, sans-serif;
        }
        h1 { margin: 0 0 3mm; }
        table {
          width: 100%;
          table-layout: fixed;
          border-collapse: collapse;
        }
        thead { display: table-header-group; }
        tbody { display: table-row-group; }
        tr { break-inside: avoid; page-break-inside: avoid; }
        th, td {
          border: 1px solid #aaa;
          padding: 1mm 1.2mm;
          text-align: left;
          vertical-align: middle;
          line-height: 1.2;
        }
        th {
          background: #eee;
          font-size: 8.5pt;
          font-weight: bold;
        }
        tbody td { height: 9.3mm; }
        .select {
          text-align: center;
          white-space: nowrap;
          padding-right: 0.2mm;
          padding-left: 0.2mm;
        }
        .print-selection {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 1mm;
          white-space: nowrap;
        }
        .print-checkbox {
          appearance: none;
          width: 3.5mm;
          height: 3.5mm;
          flex: 0 0 auto;
          margin: 0;
          border: 1px solid #000;
        }
        .customer-id { text-align: center; white-space: nowrap; }
        .customer-name {
          text-align: left;
          white-space: normal;
          overflow-wrap: break-word;
          word-break: normal;
        }
        .mobile, .vc-number {
          text-align: left;
          white-space: nowrap;
          word-break: keep-all;
        }
        .outstanding-amount {
          text-align: right;
          white-space: nowrap;
          font-size: 10.5pt;
        }
        th.outstanding-amount {
          text-align: center;
          white-space: normal;
          overflow-wrap: normal;
          word-break: normal;
        }
        .remarks { width: 10%; }
        th.remarks { text-align: center; }
      }
    `;
    doc.head.appendChild(style);
    const heading = doc.createElement("h1");
    heading.textContent = `Customers (${filtered.length})`;
    doc.body.appendChild(heading);
    const table = doc.createElement("table");
    const colgroup = doc.createElement("colgroup");
    for (const [, width] of printColumns) {
      const col = doc.createElement("col");
      col.style.width = width;
      colgroup.appendChild(col);
    }
    const remarksColumn = doc.createElement("col");
    remarksColumn.style.width = "10%";
    colgroup.appendChild(remarksColumn);
    table.appendChild(colgroup);
    const header = table.createTHead().insertRow();
    for (const [key, , className] of printColumns) {
      const cell = doc.createElement("th");
      cell.textContent = columnLabels[key];
      cell.className = className;
      header.appendChild(cell);
    }
    const remarksHeader = doc.createElement("th");
    remarksHeader.textContent = "Remarks";
    remarksHeader.className = "remarks";
    header.appendChild(remarksHeader);
    const body = table.createTBody();
    for (const [index, row] of filtered.entries()) {
      const form = accountForm(row);
      const tableRow = body.insertRow();
      for (const [key, , className] of printColumns) {
        const cell = tableRow.insertCell();
        cell.className = className;
        if (key === "select") {
          const selection = doc.createElement("label");
          selection.className = "print-selection";
          const serial = doc.createElement("span");
          serial.textContent = String(index + 1);
          const checkbox = doc.createElement("input");
          checkbox.type = "checkbox";
          checkbox.setAttribute("aria-label", "Select " + row.customer_code);
          checkbox.className = "print-checkbox";
          selection.append(serial, checkbox);
          cell.appendChild(selection);
          continue;
        }
        const value = key === "balance" ? currency.format(row.balance) : form[key];
        cell.textContent = value || "—";
      }
      tableRow.insertCell().className = "remarks";
    }
    doc.body.appendChild(table);
    printWindow.addEventListener("afterprint", () => frame.remove(), { once: true });
    printWindow.focus();
    printWindow.print();
  }
  async function exportCustomers() {
    try {
      const ExcelJS = await import("exceljs");
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet("Customers");
      const exportColumns = optionalColumns.filter(
        ([key]) => shown.includes(key) || key === "plan" || key === "channels",
      );
      sheet.columns = exportColumns.map(([key, label]) => ({ header: label, key, width: 22 }));
      for (const row of filtered) {
        const form = accountForm(row);
        const values: Record<string, string | number> = {};
        for (const [key] of exportColumns) {
          if (key === "channels") values[key] = form.channels.join(", ");
          else if (key === "monthly_rent" || key === "monthly_total")
            values[key] = monthlyRent(row.monthly_rent, row.channel_fee, row.discount);
          else if (key === "balance" || key === "installation_amount") values[key] = Number(form[key]);
          else if (key !== "select" && key !== "actions") values[key] = form[key] || "?";
        }
        sheet.addRow(values);
      }
      const bytes = await workbook.xlsx.writeBuffer();
      const url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "customers.xlsx";
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Unable to export customers. Please try again.");
    }
  }
  const last = Math.max(0, Math.ceil(filtered.length / pageSize) - 1);
  const current = Math.min(page, last);
  const visible = filtered.slice(current * pageSize, (current + 1) * pageSize);
  const selectedSet = new Set(selected);
  const selectedMatching = filtered.filter((row) => selectedSet.has(row.id)).length;
  const allMatchingSelected = filtered.length > 0 && selectedMatching === filtered.length;
  const eligible = (r: Account) => r.is_active && !r.opted_out && !!r.phone;
  const chosen = accounts.filter((r) => selected.includes(r.id) && eligible(r));
  const payable = accounts.filter(
    (row) => selected.includes(row.id) && Number(row.balance) > 0,
  );
  async function recordSelectedPayments() {
    if (busy || !payable.length) return;
    const total =
      payable.reduce(
        (sum, row) => sum + Math.round(Number(row.balance) * 100),
        0,
      ) / 100;
    if (
      !window.confirm(
        "Record full payment for " +
          payable.length +
          " selected customers, totaling " +
          currency.format(total) +
          "? Their outstanding balances will be set to zero.",
      )
    )
      return;
    setBusy(true);
    setError("");
    const paid = new Set<string>();
    try {
      const groups = new Map<number, string[]>();
      for (const row of payable) {
        const amount = Number(row.balance);
        const group = groups.get(amount);
        if (group) group.push(row.id);
        else groups.set(amount, [row.id]);
      }
      for (const [balance, ids] of groups) {
        for (let i = 0; i < ids.length; i += 100) {
          const result = await saveAccounts.mutateAsync({
            action: "batch-paid",
            ids: ids.slice(i, i + 100),
            balance,
            confirmed: true,
          });
          for (const id of result.paid) paid.add(id);
        }
      }
      if (paid.size < payable.length)
        setError(
          "Some balances changed. Review the remaining selected customers before recording payment.",
        );
    } catch {
      setError(
        "Payment processing was interrupted. Review the refreshed balances before retrying.",
      );
    } finally {
      if (paid.size)
        toast.success("Payment recorded for " + paid.size + " customer(s).");
      setSelected((ids) => ids.filter((id) => !paid.has(id)));
      setBusy(false);
      void invalidateCustomerData().catch(() => toast.error("Could not refresh customer data. Refresh the page to see the latest balances."));
    }
  }
  const feedback = (
    <>
      {error && (
        <p
          role="alert"
          className="border-l-4 border-sv-red bg-red-50 px-3 py-2 text-red-900"
        >
          {error}
        </p>
      )}
    </>
  );
  if (masterPage) {
    if (category === "street")
      return (
        <>
          {back}
          {feedback}
          <section className="sv-panel">
            <h2 className="text-lg font-semibold">Streets</h2>
            {!streetsAvailable ? (
              <p role="status">Street setup is pending for this database.</p>
            ) : (
              <>
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    const form = event.currentTarget;
                    const fields = new FormData(form);
                    void save(
                      {
                        action: "street",
                        name: fields.get("name"),
                        area: fields.get("area"),
                        city: fields.get("city"),
                      },
                      () => form.reset(),
                    );
                  }}
                >
                  <div className="mb-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <label className="sv-label">
                      Street name
                      <Input
                        className="sv-field"
                        name="name"
                        required
                        maxLength={1000}
                      />
                    </label>
                    <label className="sv-label">
                      Area
                      <Input
                        className="sv-field"
                        name="area"
                        required
                        maxLength={1000}
                      />
                    </label>
                    <label className="sv-label">
                      City
                      <Input
                        className="sv-field"
                        name="city"
                        required
                        maxLength={1000}
                      />
                    </label>
                  </div>
                  <Button
                    className="sv-button bg-sv-primary text-white"
                    disabled={busy}
                    loading={busy}
                  >
                    Add street
                  </Button>
                </form>
                {streets.length ? (
                  <div className="min-w-0 max-w-full overflow-auto">
                    <table
                      className="w-full border-separate border-spacing-0"
                      aria-label="Streets"
                    >
                      <thead className="sticky top-0 z-10 bg-sv-primary text-white [&_tr]:bg-sv-primary">
                        <tr>
                          <th className="sv-th">Street</th>
                          <th className="sv-th">Area</th>
                          <th className="sv-th">City</th>
                        </tr>
                      </thead>
                      <tbody className="[&>tr:nth-child(odd)]:bg-sv-row-alt [&>tr:nth-child(even)]:bg-sv-page">
                        {streets.map((street) => (
                          <tr key={street.id}>
                            <td className="sv-td">{street.name}</td>
                            <td className="sv-td">{street.area}</td>
                            <td className="sv-td">{street.city}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p>No streets yet.</p>
                )}
              </>
            )}
          </section>
        </>
      );
    return (
      <>
        {back}
        {feedback}
        {masterSections
          .filter((section) => section.kind !== "street")
          .filter((section) => section.kind === category)
          .map(({ kind, title, field }) => {
            const items = masters.filter((item) => item.kind === kind);
            const priced = kind !== "agent";
            return (
              <section
                className="sv-panel"
                key={kind}
                aria-labelledby={"master-" + kind}
              >
                <h2 className="text-lg font-semibold" id={"master-" + kind}>
                  {title}
                </h2>
                <form onSubmit={(event) => addMaster(event, kind)}>
                  <div className="mb-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <label className="sv-label">
                      {field}
                      <Input
                        className="sv-field"
                        name="name"
                        maxLength={200}
                        required
                      />
                    </label>
                    {priced && (
                      <label className="sv-label">
                        Monthly amount (INR)
                        <Input
                          className="sv-field"
                          name="amount"
                          type="number"
                          min="0"
                          step="0.01"
                          required
                        />
                      </label>
                    )}
                  </div>
                  <Button
                    className="sv-button bg-sv-primary text-white"
                    disabled={busy}
                    loading={busy}
                  >
                    Add {kind}
                  </Button>
                </form>
                {kind === "plan" && <p className="my-2 text-sm">Changing a plan amount applies to future selections; existing customer rents stay unchanged.</p>}
                {kind === "channel" && <p className="my-2 text-sm">Changing a channel amount updates assigned customers’ future charges.</p>}
                {items.length ? (
                  <div className="min-w-0 max-w-full overflow-auto">
                    <table
                      className="w-full border-separate border-spacing-0"
                      aria-label={title}
                    >
                      <thead className="sticky top-0 z-10 bg-sv-primary text-white [&_tr]:bg-sv-primary">
                        <tr>
                          <th className="sv-th">{field}</th>
                          {priced && <th className="sv-th">Monthly amount</th>}
                          <th className="sv-th">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="[&>tr:nth-child(odd)]:bg-sv-row-alt [&>tr:nth-child(even)]:bg-sv-page">
                        {items.map((item) => (
                          <tr key={item.name}>
                            <td className="sv-td">{pricedEdit?.original === item.name && priced ? (
                              <Input className="sv-field" aria-label={field} maxLength={200} value={pricedEdit.name} disabled={busy} onChange={(event) => setPricedEdit({ ...pricedEdit, name: event.target.value })} />
                            ) : agentEdit?.original === item.name && !priced ? (
                              <Input className="sv-field" aria-label="Collection agent name" maxLength={200} required value={agentEdit.name} disabled={busy} onChange={(event) => setAgentEdit({ ...agentEdit, name: event.target.value })} />
                            ) : item.name}</td>
                            {priced && (
                              <td className="sv-td">
                                {pricedEdit?.original === item.name ? <Input className="sv-field" aria-label="Monthly amount (INR)" type="number" min="0" max="9999999999" step="0.01" value={pricedEdit.amount} disabled={busy} onChange={(event) => setPricedEdit({ ...pricedEdit, amount: event.target.value })} /> : currency.format(item.amount)}
                              </td>
                            )}
                            {priced && <td className="sv-td">{pricedEdit?.original === item.name ? (
                              <div className="flex gap-2">
                                <Button type="button" className="sv-button bg-sv-primary text-white" disabled={busy || !pricedEdit.name.trim() || pricedEdit.amount === "" || !Number.isFinite(Number(pricedEdit.amount)) || Number(pricedEdit.amount) < 0} onClick={() => save({ action: "edit-priced-master", kind, oldName: pricedEdit.original, name: pricedEdit.name, amount: Number(pricedEdit.amount) }, () => setPricedEdit(null))}>Save</Button>
                                <Button type="button" className="sv-button border border-sv-border" disabled={busy} onClick={() => setPricedEdit(null)}>Cancel</Button>
                              </div>
                            ) : <div className="flex gap-2">
                              <Button type="button" className="sv-button border border-sv-border" disabled={busy} aria-label={"Edit " + item.name} onClick={() => { setError(""); setPricedEdit({ original: item.name, name: item.name, amount: String(item.amount) }); }}>Edit</Button>
                              <Button type="button" className="sv-button bg-sv-red text-white" disabled={busy} aria-label={"Delete " + item.name} onClick={() => { if (confirm("Delete " + item.name + "? Items assigned to customers cannot be deleted.")) return save({ action: "delete-priced-master", kind, oldName: item.name }); }}>Delete</Button>
                            </div>}</td>}
                            {!priced && <td className="sv-td">
                              {agentEdit?.original === item.name ? (
                                <div className="flex gap-2">
                                  <Button type="button" className="sv-button bg-sv-primary text-white" disabled={busy || !agentEdit.name.trim()} onClick={() => save({ action: "rename-agent", oldName: agentEdit.original, newName: agentEdit.name }, () => setAgentEdit(null))}>Save</Button>
                                  <Button type="button" className="sv-button border border-sv-border" disabled={busy} onClick={() => setAgentEdit(null)}>Cancel</Button>
                                </div>
                              ) : <Button type="button" className="sv-button border border-sv-border" disabled={busy} aria-label={"Edit collection agent " + item.name} onClick={() => { setError(""); setAgentEdit({ original: item.name, name: item.name }); }}>Edit</Button>}
                            </td>}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p>No {title.toLowerCase()} yet.</p>
                )}
              </section>
            );
          })}
      </>
    );
  }
  return (
    <>
      {!editor && feedback}
      {payment && <Popup title="Payment" onClose={() => setPayment(null)} busy={busy}>
        <form className="space-y-5 p-5 sm:p-6" onSubmit={(event) => { event.preventDefault(); const amount = Number(payment.amount); if (!Number.isFinite(amount) || amount <= 0 || amount > Number(payment.row.balance) || !/^\d+(\.\d{1,2})?$/.test(payment.amount)) { setError("Enter a valid payment up to the outstanding balance."); return; } void save({ action: "partial-payment", id: payment.row.id, balance: Number(payment.row.balance), amount }, () => setPayment(null)); }}>
          <div><p className="text-base font-semibold text-sv-text">{payment.row.name}</p><p className="mt-1 text-sm text-sv-muted">Customer ID: {payment.row.customer_code}</p></div>
          <div className="rounded-lg border border-sv-border bg-sv-page p-4"><p className="text-sm text-sv-muted">Current outstanding balance</p><p className="mt-1 text-xl font-bold text-sv-text">{currency.format(Number(payment.row.balance))}</p></div>
          <label className="sv-label gap-2 font-medium">Amount paid<Input className="sv-field h-11 rounded-lg" type="number" min="0.01" max={payment.row.balance} step="0.01" required value={payment.amount} onChange={(event) => setPayment({ ...payment, amount: event.target.value })} /></label>
          <div className="flex items-center justify-between rounded-lg bg-[#fdf1f6] px-4 py-3 text-sm"><span className="text-sv-muted">Remaining balance</span><strong className="text-sv-text">{currency.format(Math.max(0, Number(payment.row.balance) - (Number(payment.amount) || 0)))}</strong></div>
          {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <div className="flex justify-end gap-2 border-t border-sv-border pt-4"><Button type="button" className="sv-button border border-sv-border bg-white text-sv-text" disabled={busy} onClick={() => setPayment(null)}>Cancel</Button><Button className="sv-button bg-sv-primary text-white" disabled={busy} loading={busy}>Confirm payment</Button></div>
        </form>
      </Popup>}
      {mobileDetails && (() => {
        const row = accounts.find((account) => account.id === mobileDetails);
        if (!row) return null;
        const form = accountForm(row);
        return <Popup title="Customer details" onClose={() => setMobileDetails(null)} busy={busy}>
          <div className="px-3 pb-3 pt-3 text-[#222]">
            <div className="flex items-center gap-3 pr-8">
              <span className="grid size-12 shrink-0 place-items-center rounded-full border-2 border-[#4caf50] bg-[#ff9800] text-xl font-bold text-white">{Array.from(row.name)[0]}</span>
              <div className="min-w-0 flex-1"><h3 className="break-words text-base font-bold leading-tight">{row.name}</h3><p className="mt-1 text-xs tracking-wide text-gray-500"><span aria-label={row.is_active ? "Active" : "Inactive"} className={`mr-1 inline-block size-3 rounded-full ${row.is_active ? "bg-green-500" : "bg-gray-400"}`} /> ID : {row.customer_code}</p></div>
              <Button type="button" className="grid size-10 shrink-0 place-items-center rounded-full bg-[#a82360] text-xl text-white shadow" aria-label="Edit customer" onClick={() => { setMobileDetails(null); setError(""); setEditor({ id: row.id, form, expectedBalance: Number(row.balance) }); }}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 16l-1 5 5-1L20 8l-4-4L4 16Zm10-10 4 4" /></svg></Button>
            </div>
            <p className="mt-2 break-words text-sm leading-snug text-gray-500">{[form.door, form.street, row.area, form.city].filter(Boolean).join(", ") || "No address"}</p>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-y border-gray-200 py-3"><span className="mr-auto break-all text-sm">{row.phone || "Not available"}</span>{/^[1-9]\d{10,14}$/.test(row.phone) && <>
              <a href={`https://wa.me/${row.phone}`} target="_blank" rel="noopener noreferrer" aria-label={`Open WhatsApp for ${row.name}`} title="WhatsApp" className="grid size-11 place-items-center rounded-full bg-[#25d366] text-white"><svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20 11.5a8 8 0 0 1-11.7 7.1L4 20l1.4-4.2A8 8 0 1 1 20 11.5Z"/><path d="M9 8c.3-.3.7-.2.9.2l.7 1.3c.1.3-.1.6-.5 1 .5 1.1 1.4 2 2.5 2.5.4-.4.7-.6 1-.5l1.3.7c.4.2.5.6.2.9-.5.7-1.2 1.1-2.1.8-2.4-.7-4.5-2.8-5.2-5.2-.3-.9.1-1.6.8-2.1Z"/></svg></a>
              <a href={`sms:+${row.phone}`} aria-label={`Text ${row.name}`} title="Text message" className="grid size-11 place-items-center rounded-full bg-[#32a9d5] text-white"><svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 5h16v12H9l-5 3V5Z"/><path d="M8 9h8M8 13h6"/></svg></a>
              <a href={`tel:+${row.phone}`} aria-label={`Call ${row.name}`} title="Call" className="grid size-11 place-items-center rounded-full bg-[#404fae] text-white"><svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 3 3.5 5.5C3 6.4 4.4 10 7.7 13.3s6.9 4.7 7.8 4.2L18 16l-3.3-3.1-2.1 1.2a12 12 0 0 1-4.7-4.7l1.2-2.1L6 4Z"/></svg></a>
            </>}</div>
            <details open className="mt-2 overflow-hidden rounded-md border border-gray-200 bg-white shadow-sm">
              <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-3 text-sm font-medium"><span className="grid size-9 place-items-center rounded-full bg-[#566cff] text-white"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="6" width="18" height="14" rx="2"/><path d="m8 2 4 4 4-4M10 10l5 3-5 3z"/></svg></span><span className="flex-1 text-center">Subscription Details</span><span className="text-[#566cff]" aria-hidden="true">&#8963;</span></summary>
              <div className="mx-1 rounded bg-[#4053b5] px-3 py-3 text-center text-sm font-semibold text-white">VC Number : <span className="break-all">{form.vc || "Not available"}</span>{form.vc && <Button type="button" className="ml-2" aria-label="Copy VC number" onClick={() => navigator.clipboard.writeText(form.vc).then(() => toast.success("VC number copied."), () => toast.error("Could not copy VC number."))}><svg aria-hidden="true" className="inline" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="8" y="8" width="11" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h2"/></svg></Button>}</div>
              <table className="my-3 w-full text-left text-xs"><thead className="border-y border-gray-300"><tr><th className="px-2 py-1">Subscription</th><th className="px-2 py-1 text-right">Amount</th></tr></thead><tbody><tr><td className="px-2 py-1">{form.plan || "Main package"}</td><td className="px-2 py-1 text-right">{currency.format(Number(row.monthly_rent))}</td></tr>{form.channels.length > 0 && <tr><td className="px-2 py-1">{form.channels.join(", ")}</td><td className="px-2 py-1 text-right">{currency.format(Number(row.channel_fee))}</td></tr>}{Number(row.discount) !== 0 && <tr><td className="px-2 py-1">{Number(row.discount) < 0 ? "Surcharge" : "Discount"}</td><td className="px-2 py-1 text-right">{currency.format(-Number(row.discount))}</td></tr>}<tr className="border-y border-gray-300 font-semibold"><td className="px-2 py-1">Total</td><td className="px-2 py-1 text-right">{currency.format(monthlyRent(row.monthly_rent, row.channel_fee, row.discount))}</td></tr></tbody></table>
            </details>
            <div className="grid grid-cols-2 gap-2 py-4 text-center"><div><strong className="text-[#ff2675]">{currency.format(monthlyRent(row.monthly_rent, row.channel_fee, row.discount))}</strong><p className="mt-1 text-[10px] tracking-wide text-gray-500">Monthly Subscription</p></div><div><strong className="text-red-500">{currency.format(row.balance)}</strong><p className="mt-1 text-[10px] tracking-wide text-gray-500">Outstanding Amount</p></div></div>
            <div className="flex gap-2"><Button type="button" className="min-h-10 flex-1 rounded-full bg-[#4053b5] text-sm font-semibold text-white shadow disabled:opacity-50" disabled={busy || row.balance <= 0} onClick={() => { setMobileDetails(null); setError(""); setPayment({ row, amount: String(row.balance) }); }}>+ Payment</Button></div>
            <details className="mt-3 text-sm"><summary className="cursor-pointer text-gray-500">More actions</summary><div className="mt-2 flex flex-wrap items-center gap-3"><label className="flex items-center gap-2"><Input type="checkbox" checked={selected.includes(row.id)} disabled={busy} onChange={(event) => { setSelected(event.target.checked ? [...selected, row.id] : selected.filter((id) => id !== row.id)); }} /> Select for bulk actions</label><Button type="button" className="text-red-600 underline" disabled={busy} onClick={() => { if (confirm("Delete " + row.name + " (" + row.customer_code + ") and their bills?")) return save({ action: "delete", id: row.id }, () => setMobileDetails(null)); }}>Delete customer</Button></div></details>
          </div>
        </Popup>;
      })()}
      {editor && (
        <Popup
          title={editor.id ? "Edit customer" : "Add customer"}
          busy={busy}
          onClose={() => setEditor(null)}
        >
          {feedback}
          <Profile
            form={editor.form}
            editing={!!editor.id}
            masters={masters}
            streets={streets}
            busy={busy}
            setForm={(form) => setEditor({ ...editor, form })}
            onClose={() => setEditor(null)}
            onSave={() =>
              save({ action: "save", ...editor }, () => setEditor(null))
            }
          />
        </Popup>
      )}
      {draft && (
        <Popup title="Advanced Filter" onClose={() => setDraft(null)}>
          <form
            className="bg-white"
            onSubmit={(e) => {
              e.preventDefault();
              setFilters(draft);
              setDescending(draftDescending);
              setPage(0);
              setDraft(null);
            }}
          >
            <div className="grid gap-x-[38px] gap-y-[26px] p-5 sm:grid-cols-2 lg:grid-cols-3 max-md:grid-cols-1 max-md:gap-3 max-md:bg-[#f7f7f7] [&_input]:h-11 [&_select]:h-11">
              <div className="md:hidden"><span className="block text-sm text-sv-muted">Sort by customer ID</span><Button type="button" className="min-h-11 text-[#a82360]" onClick={() => setDraftDescending((value) => !value)}>{draftDescending ? "Descending ↓" : "Ascending ↑"}</Button></div>
              {filterKeys.map((key) => {
                const change = (value: string) =>
                  setDraft({ ...draft, [key]: value });
                const options = dropdownOptions(key, accounts, masters, streets);
                return (
                  <label className="sv-label" key={key}>
                    {key === "payment_status" ? "Payment status" : columnLabels[key]}
                    {options ? (
                      <Dropdown
                        className="sv-field"
                        value={draft[key] ?? ""}
                        onChange={(e) => change(e.target.value)}
                      >
                        <option value="">Any</option>
                        {options.map((value) => (
                          <option key={value}>{value}</option>
                        ))}
                      </Dropdown>
                    ) : (
                      <Input
                        className="sv-field"
                        type="text"
                        placeholder="Contains…"
                        value={draft[key] ?? ""}
                        onChange={(e) => change(e.target.value)}
                      />
                    )}
                  </label>
                );
              })}
            </div>
            <div className="sv-footer max-md:flex-nowrap max-md:px-2 max-md:[&_button]:flex-1 [&_button]:min-h-11">
              <Button className="sv-button bg-sv-primary text-white">
                Apply filters
              </Button>
              <Button
                type="button"
                className="sv-button border-sv-border bg-white text-sv-text"
                onClick={() => setDraft({})}
              >
                Clear fields
              </Button>
              <Button
                type="button"
                className="sv-button border-sv-border bg-white text-sv-text"
                onClick={() => setDraft(null)}
              >
                Cancel
              </Button>
            </div>
          </form>
        </Popup>
      )}
      <section
        className="space-y-1.5 bg-sv-page"
        aria-label="Customer directory controls"
      >
        <div className="flex flex-wrap items-center gap-3 md:hidden">
          <Button type="button" className="sv-button border-sv-border bg-white text-sv-text" aria-pressed={mobileSelect} onClick={() => { setMobileSelect(!mobileSelect); if (!mobileSelect) setMobileTools(true); }}>
            {mobileSelect ? "Done selecting" : "Select customers"} ({selected.length})
          </Button>
          {mobileSelect && <label className="flex min-h-11 items-center gap-2"><Input type="checkbox" checked={allMatchingSelected} disabled={busy || (!filtered.length && !selected.length)} ref={(input) => { if (input) input.indeterminate = !allMatchingSelected && selectedMatching > 0; }} onChange={(event) => { setSelected(event.target.checked ? [...new Set([...selected, ...filtered.map((row) => row.id)])] : selected.filter(id => !filtered.some(row => row.id === id))); }} /> Select all matching</label>}
        </div>
        <div className="grid grid-cols-4 gap-1 md:hidden">
          <Button type="button" className="min-h-11 rounded bg-[#a82360] px-1 text-xs font-semibold text-white" onClick={() => setMobileTools(!mobileTools)} aria-expanded={mobileTools}>Actions</Button>
          <Button type="button" className="min-h-11 rounded bg-[#a82360] px-1 text-xs font-semibold text-white" onClick={() => { setDraftDescending(descending); setDraft({ ...filters }); }}>Filters{terms.length > 0 && ` (${terms.length})`}</Button>
          <details className="relative min-w-0">
            <summary className="flex min-h-11 list-none items-center justify-center rounded border border-sv-border bg-white px-1 text-xs font-semibold">Page {current + 1}/{last + 1} <span aria-hidden="true" className="ml-1">▾</span></summary>
            <div className="absolute right-0 top-full z-30 mt-1 w-52 rounded border border-sv-border bg-white p-3 shadow-lg">
              <label className="sv-label">Rows per page<Dropdown className="sv-field mt-1" value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setPage(0); }}>{[50,100,500,1000].map(size => <option key={size} value={size}>{size}</option>)}</Dropdown></label>
              <div className="mt-3 flex items-center justify-between gap-2"><Button type="button" className="min-h-11 rounded border border-sv-border px-2 disabled:opacity-50" disabled={!current} onClick={() => setPage(current - 1)} aria-label="Previous page">‹</Button><span className="text-xs">{current + 1} of {last + 1}</span><Button type="button" className="min-h-11 rounded border border-sv-border px-2 disabled:opacity-50" disabled={current >= last} onClick={() => setPage(current + 1)} aria-label="Next page">›</Button></div>
            </div>
          </details>
          <details id="mobile-columns" className="relative min-w-0">
            <summary className="flex min-h-11 list-none items-center justify-center rounded border border-sv-border bg-white px-1 text-xs font-semibold">Columns <span aria-hidden="true" className="ml-1">▾</span></summary>
            <div className="absolute right-0 top-full z-30 mt-1 max-h-[50dvh] w-56 overflow-auto rounded border border-sv-border bg-white p-3 shadow-lg"><p className="mb-2 text-xs text-sv-muted">Columns apply to the table, export and print.</p><fieldset><legend>Columns to display</legend>{configurableColumns.map(([key,label]) => <label className="flex min-h-9 items-center gap-2" key={key}><Input type="checkbox" checked={shown.includes(key)} disabled={shown.length === 1 && shown[0] === key} onChange={(event) => showColumns(event.target.checked ? [...shown,key] : shown.filter(value => value !== key))} />{label}</label>)}</fieldset><Button type="button" className="sv-button border-sv-border bg-white text-sv-text text-xs" onClick={() => showColumns(columnKeys)}>Show all columns</Button></div>
          </details>
        </div>
        <div className={`flex flex-wrap items-center gap-2 justify-between ${mobileTools ? "" : "max-md:hidden"}`}>
          <div className="flex flex-wrap items-center gap-1">
            <Button type="button" className="sv-button border-sv-border bg-white" aria-pressed={filters.payment_status === "unpaid"} onClick={() => { setFilters({ ...filters, payment_status: filters.payment_status === "unpaid" ? "" : "unpaid" }); setPage(0); }}>Unpaid</Button>
            <Button type="button" className="sv-button bg-sv-blue text-white" onClick={exportCustomers} disabled={!filtered.length}>Export Excel</Button>
            <Button type="button" className="sv-button bg-sv-green text-white" onClick={printCustomers} disabled={!filtered.length}>Print</Button>
            <Button
              className="sv-button bg-sv-orange text-white"
              disabled={busy}
              onClick={() => {
                setError("");
                setEditor({ form: blankForm() });
              }}
              aria-label="Add customer"
            >
              <span aria-hidden="true">+</span> Customer
            </Button>
            <label aria-busy={importing||undefined} className="sv-button bg-sv-blue text-white relative overflow-hidden focus-within:outline-2 [&_input]:absolute [&_input]:inset-0 [&_input]:size-full [&_input]:cursor-pointer [&_input]:opacity-0">
              {importing?<ButtonSpinner/>:<span aria-hidden="true">&uarr;</span>} {importing?'Importing…':'Import Excel'}
              <Input
                className="max-w-full"
                type="file"
                accept=".xlsx"
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  if (
                    !window.confirm(
                      "Import new customer IDs from " +
                        file.name +
                        " with their opening balances?",
                    )
                  )
                    return;
                  const data = new FormData();
                  data.set("file", file);
                  setImporting(true);
                  void save(data).finally(()=>setImporting(false));
                }}
              />
            </label>
          </div>
          <div
            className="flex flex-wrap items-center gap-1"
            role="group"
            aria-label="Selected customer actions"
          >
            <Button
              className="sv-button bg-sv-blue text-white"
              disabled={busy || !payable.length}
              onClick={recordSelectedPayments}
            >
              <span aria-hidden="true">&#10003;</span> Bulk Payment (
              {payable.length})
            </Button>
            <Button
              className="sv-button bg-sv-purple text-white"
              disabled={busy || !chosen.length}
              onClick={() => {
                if(chosen.length>10000){setError('Select up to 10,000 customers per message campaign.');return;}
                try {
                  sessionStorage.setItem(messageSelectionKey,JSON.stringify(chosen.map(customer=>customer.id)));
                  router.push('/accounts/message');
                } catch { setError('Could not open messaging. Please allow browser storage and try again.'); }
              }}
            >
              <span aria-hidden="true">&#9993;</span> WhatsApp ({chosen.length})
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 max-md:hidden">
          <Button
            className="sv-button bg-sv-primary text-white max-md:hidden"
            onClick={() => { setDraftDescending(descending); setDraft({ ...filters }); }}
          >
            <span aria-hidden="true">&#9662;</span> Filters
            {terms.length > 0 && " (" + terms.length + ")"}
          </Button>
          {terms.length > 0 && (
            <Button
              className="cursor-pointer text-sv-primary underline underline-offset-2"
              onClick={() => {
                setFilters({});
                setPage(0);
              }}
            >
              Clear filters
            </Button>
          )}
          <div className="ml-auto flex flex-wrap items-center justify-end gap-2 text-xs [&_label]:flex [&_label]:items-center [&_label]:gap-1 [&_select]:h-7 [&_select]:w-auto [&_button]:rounded-sv [&_button]:border [&_button]:border-sv-border [&_button]:bg-white [&_button]:px-2 [&_button]:py-1">
            <label className="sv-label">
              Rows
              <Dropdown
                className="sv-field"
                aria-label="Rows per page"
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.target.value));
                  setPage(0);
                }}
              >
                {[50, 100, 500, 1000 ,10000].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </Dropdown>
            </label>
            <Button
              disabled={!current}
              onClick={() => setPage(current - 1)}
              aria-label="Previous page"
            >
              Prev
            </Button>
            <span>
              Page {current + 1} of {last + 1}
            </span>
            <Button
              disabled={current >= last}
              onClick={() => setPage(current + 1)}
            >
              Next
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold max-md:hidden">All customers</h1>
          <details className="relative max-md:hidden [&_summary]:rounded-sv [&_summary]:border [&_summary]:border-sv-border [&_summary]:bg-white [&_summary]:px-2 [&_summary]:py-1 [&_label]:flex [&_label]:items-center [&_label]:gap-2 [&_label]:py-1">
            <summary>Columns</summary>
            <div className="absolute left-0 top-full z-30 max-h-[50dvh] w-56 overflow-auto border border-sv-border bg-white p-3">
              <fieldset>
                <legend>Columns to display</legend>
                {configurableColumns.map(([key, label]) => (
                  <label className="sv-label" key={key}>
                    <Input
                      className="size-3.5 shrink-0 accent-sv-primary"
                      type="checkbox"
                      checked={shown.includes(key)}
                      disabled={shown.length === 1 && shown[0] === key}
                      onChange={(event) =>
                        showColumns(
                          event.target.checked
                            ? [...shown, key]
                            : shown.filter((value) => value !== key),
                        )
                      }
                    />
                    {label}
                  </label>
                ))}
              </fieldset>
              <Button
                type="button"
                className="sv-button border-sv-border bg-white text-sv-text text-xs"
                onClick={() => showColumns(columnKeys)}
              >
                Show all columns
              </Button>
            </div>
          </details>
          <div className="flex w-full items-center sm:ml-auto sm:w-[300px]">
            <span
              aria-hidden="true"
              className="grid h-9 w-10 shrink-0 place-items-center border border-r-0 border-sv-border bg-sv-row-alt"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="10" cy="10" r="6" />
                <path d="m15 15 6 6" />
              </svg>
            </span>
            <SearchBox
              className="sv-field h-9 rounded-l-none"
              aria-label="Search all customers"
              placeholder="Search customers or VC number"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
            />
            <TamilSearchMic onChange={(value) => { setSearch(value); setPage(0); }} />
          </div>
        </div>
      </section>
      <section className="min-w-0" aria-label="Customer directory">
        <div className="space-y-1.5 pb-28 md:hidden">
          {visible.map((row, index) => {
            const form = accountForm(row);
            const serial = current * pageSize + index + 1;
            return <div key={row.id} className="flex items-stretch gap-2 rounded-md bg-[#505b6c] text-white shadow-sm">
              {mobileSelect && <label className="flex items-center gap-2 pl-3"><span aria-hidden="true" className="min-w-5 text-right text-xs tabular-nums">{serial}</span><Input type="checkbox" className="size-5" aria-label={"Select " + row.customer_code} disabled={busy} checked={selected.includes(row.id)} onChange={(event) => { setSelected(event.target.checked ? [...selected, row.id] : selected.filter(id => id !== row.id)); }} /></label>}
              <Button type="button" className="block min-h-24 min-w-0 flex-1 p-3 text-left" onClick={() => { const menu = document.getElementById("mobile-columns") as HTMLDetailsElement | null; if (menu) menu.open = false; setMobileDetails(row.id); }}>
              <span className="flex items-start gap-2"><span aria-label={row.is_active ? "Active" : "Inactive"} className={`mt-1.5 size-3 shrink-0 rounded-full ${row.is_active ? "bg-[#4caf50]" : "bg-gray-400"}`} /><strong className="break-words text-lg leading-tight">{row.name}</strong></span>
              <span className="mt-2 flex justify-between gap-2"><span>ID : {row.customer_code}</span><strong className="text-[#ffeb3b]">{currency.format(row.balance)}</strong></span>
              <span className="mt-1 block break-words text-right text-sm text-gray-100">{[form.door, form.street, row.area, form.city].filter(Boolean).join(", ")}</span>
              </Button></div>;
          })}
        </div>
        <div className="min-w-0 max-w-full max-h-[max(40dvh,calc(100dvh-239px))] overflow-auto max-md:hidden">
          <table className="w-full border-separate border-spacing-0">
            <thead className="sticky top-0 z-10 bg-sv-primary text-white [&_tr]:bg-sv-primary">
              <tr>
                <th className="sv-th" scope="col">
                  <label className="inline-flex items-center justify-center gap-2">
                    <Input type="checkbox" className="size-4 accent-sv-primary" aria-label="Select all matching customers; uncheck to clear selection" ref={(input) => { if (input) input.indeterminate = !allMatchingSelected && selected.length > 0; }} checked={allMatchingSelected} disabled={busy || (!filtered.length && !selected.length)} onChange={(event) => { setSelected(event.target.checked && filtered.length ? [...new Set([...selected, ...filtered.map((row) => row.id)])] : []); }} />
                    Select
                  </label>
                </th>
                {optionalColumns
                  .filter(([key]) => shown.includes(key))
                  .map(([key, label]) =>
                    key === "customer_code" ? (
                      <th
                        className="sv-th"
                        key={key}
                        scope="col"
                        aria-sort={descending ? "descending" : "ascending"}
                      >
                        <Button
                          type="button"
                          className="inline-flex items-center gap-1 uppercase"
                          aria-label={
                            "Sort by Customer ID " +
                            (descending ? "ascending" : "descending")
                          }
                          onClick={() => {
                            setDescending((value) => !value);
                            setPage(0);
                          }}
                        >
                          {label}
                          <span aria-hidden="true">
                            {descending ? "\u2193" : "\u2191"}
                          </span>
                        </Button>
                      </th>
                    ) : (
                      <th className="sv-th" key={key} scope="col">
                        {label}
                      </th>
                    ),
                  )}
                {shown.includes("actions") && <th
                  scope="col"
                  className="sv-th sticky right-0 bg-inherit text-center"
                >
                  Actions
                </th>}
              </tr>
            </thead>
            <tbody className="[&>tr:nth-child(odd)]:bg-sv-row-alt [&>tr:nth-child(even)]:bg-sv-page">
              {visible.map((row, index) => {
                const f = accountForm(row);
                const serial = current * pageSize + index + 1;
                return (
                  <tr key={row.id}>
                    <td className="sv-td">
                      <label className="inline-flex items-center justify-center gap-2">
                        <span aria-hidden="true" className="min-w-5 text-right text-xs tabular-nums">{serial}</span>
                        <Input
                          className="size-3.5 shrink-0 accent-sv-primary"
                          type="checkbox"
                          aria-label={"Select " + row.customer_code}
                          disabled={busy}
                          checked={selected.includes(row.id)}
                          onChange={(e) => {
                            setSelected(
                              e.target.checked
                                ? [...selected, row.id]
                                : selected.filter((id) => id !== row.id),
                            );
                          }}
                        />
                      </label>
                    </td>
                    {columns
                      .filter(([key]) => shown.includes(key))
                      .map(([key]) => (
                        <td
                          key={key}
                          className={
                            key === "name"
                              ? "sv-td min-w-52 font-bold text-[15px] text-sv-primary"
                              : "sv-td whitespace-nowrap"
                          }
                        >
                          {key === "customer_code" && row.is_active && (
                            <span
                              aria-hidden="true"
                              className="mr-1 inline-block size-3 rounded-full bg-sv-green"
                            />
                          )}
                          {key === "monthly_rent"
                            ? currency.format(
                                monthlyRent(row.monthly_rent, row.channel_fee, row.discount),
                              )
                            : key === "installation_amount" ? currency.format(Number(f[key]))
                            : key === "balance"
                              ? currency.format(Number(f[key]))
                              : f[key] || "—"}
                        </td>
                      ))}
                    {shown.includes("channels") && (
                      <td className="sv-td">{f.channels.join(", ") || "—"}</td>
                    )}
                    {shown.includes("monthly_total") && (
                      <td className="sv-td">
                        {currency.format(
                          monthlyRent(row.monthly_rent, row.channel_fee, row.discount),
                        )}
                      </td>
                    )}
                    {shown.includes("actions") && <td className="sv-td sticky right-0 bg-inherit text-center">
                      <div className="flex justify-center gap-1 [&_button]:grid [&_button]:h-6 [&_button]:w-7 [&_button]:place-items-center [&_button]:rounded-sv [&_button]:text-white [&_button:first-child]:bg-sv-yellow [&_button:nth-child(2)]:bg-sv-blue [&_button:last-child]:bg-sv-red [&_svg]:size-4">
                        <Button
                          type="button"
                          title="Edit customer"
                          aria-label={"Edit customer " + row.customer_code}
                          disabled={busy}
                          onClick={() => {
                            setError("");
                            setEditor({ id: row.id, form: f, expectedBalance: Number(row.balance) });
                          }}
                        >
                          <svg
                            aria-hidden="true"
                            width="20"
                            height="20"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M4 16l-1 5 5-1L20 8l-4-4L4 16Zm10-10 4 4" />
                          </svg>
                        </Button>
                        <Button
                          type="button"
                          title="Payment"
                          aria-label={"Payment " + row.customer_code}
                          disabled={busy || row.balance <= 0}
                          onClick={() => { setError(""); setPayment({ row, amount: String(row.balance) }); }}
                        >
                          <svg
                            aria-hidden="true"
                            width="20"
                            height="20"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M3 12l6 6L21 6" />
                          </svg>
                        </Button>
                        <Button
                          type="button"
                          title="Delete customer"
                          aria-label={"Delete customer " + row.customer_code}
                          disabled={busy}
                          onClick={() => {
                            if (
                              confirm(
                                "Delete " +
                                  row.name +
                                  " (" +
                                  row.customer_code +
                                  ") and their bills?",
                              )
                            )
                              return save({ action: "delete", id: row.id }, () =>
                                setEditor(null),
                              );
                          }}
                        >
                          <svg
                            aria-hidden="true"
                            width="20"
                            height="20"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7" />
                          </svg>
                        </Button>
                      </div>
                    </td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!visible.length && <p className="p-3">No matching customers.</p>}
        <p className="border border-sv-grid-border bg-white px-3 py-2.5 max-md:hidden">
          Total customers: <strong>{filtered.length}</strong>
        </p>
        <Button type="button" aria-label="Add customer" disabled={busy} className="fixed bottom-[82px] right-4 z-20 grid size-14 place-items-center rounded-full bg-[#ff2675] text-3xl text-white shadow-lg md:hidden" onClick={() => { setError(""); setEditor({ form: blankForm() }); }}>+</Button>
        <div className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-2 bg-gradient-to-r from-[#ed1460] to-[#6335a7] pb-[env(safe-area-inset-bottom)] text-center text-white shadow-lg md:hidden"><div className="p-2"><strong className="block text-lg">{filtered.length}</strong><span className="text-xs">Customers</span></div><div className="border-l border-white/30 p-2"><strong className="block text-lg">{currency.format(filtered.reduce((sum, row) => sum + Number(row.balance), 0))}</strong><span className="text-xs">Outstanding</span></div></div>
      </section>

    </>
  );
}

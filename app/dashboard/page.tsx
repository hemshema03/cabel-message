import { redirect } from "next/navigation";
import { authorized } from "@/lib/db";
import Workspace from "@/components/workspace";
import QueueContinuation from "@/components/queue-continuation";

export default async function DashboardPage() {
  try { await authorized(); } catch { redirect("/login"); }
  return <><QueueContinuation /><Workspace panelOverride="dashboard" /></>;
}

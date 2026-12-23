import { redirect } from "next/navigation";
import { authorized } from "@/lib/db";
import Workspace from "@/src/components/layout/Workspace";
import QueueContinuation from "@/src/components/layout/QueueContinuation";

export default async function DashboardPage() {
  try {
    await authorized();
  } catch {
    redirect("/login");
  }
  return (
    <>
      <QueueContinuation />
      <Workspace panelOverride="dashboard" />
    </>
  );
}

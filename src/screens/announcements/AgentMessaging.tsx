"use client";
import Button from '@/src/components/common/Button';
import Dropdown from '@/src/components/common/Dropdown';
import { useState } from "react";
import {useFetchCollectionAgents,useFetchAnnouncementRecipients} from '@/src/queries/customerQueries';
import type {Recipient} from '@/src/types/customerTypes';
import ImportRecipients from "@/src/screens/messaging/ImportRecipients";
export default function AgentMessaging({ ready }: { ready: boolean }) {
  const [agent, setAgent] = useState("");
  const [audience, setAudience] = useState<{
    agent: string;
    rows: Recipient[];
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const agents = useFetchCollectionAgents();
  const recipients=useFetchAnnouncementRecipients();
  return (
    <>
      <section className="sv-panel">
        <div className="flex flex-wrap items-center gap-2 items-end">
          <label className="sv-label w-full sm:max-w-md">
            <span>Choose customers</span>
            
            <Dropdown className="sv-field"
              disabled={busy || agents.isLoading}
              value={agent}
              onChange={(e) => {
                setAgent(e.target.value);
                setAudience(null);
                setError("");
              }}
            >
              <option value="">
                All customers
              </option>
              {agents.data?.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </Dropdown>
          </label>
          <Button
            className="sv-button bg-sv-primary text-white"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setAudience(null);
              setError("");
              try {
                const rows = await recipients.mutateAsync(agent);
                setAudience({ agent, rows });
              } catch (e) {
                setError(e instanceof Error ? e.message : "Please try again.");
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Loading customers…" : "Choose recipients & template"}
          </Button>
        </div>
        {agents.error && (
          <p className="border-l-4 border-sv-red bg-red-50 px-3 py-2 text-red-900" role="alert">
            Could not load agents.{" "}
            <Button className="cursor-pointer text-sv-primary underline underline-offset-2" onClick={() => agents.refetch()}>
              Try again
            </Button>
          </p>
        )}
        {agents.data?.length === 0 && (
          <p>
            No collection agents found. You can still select all customers.
          </p>
        )}
        {error && (
          <p className="border-l-4 border-sv-red bg-red-50 px-3 py-2 text-red-900" role="alert">
            {error}
          </p>
        )}
        {audience && !audience.rows.length && (
          <p className="border-l-4 border-sv-yellow bg-amber-50 px-3 py-2 text-amber-950">
            {audience.agent ? `No customers are assigned to ${audience.agent}.` : "No customers found."}
          </p>
        )}
      </section>
      {audience && audience.rows.length > 0 && (
        <ImportRecipients
          key={audience.agent}
          rows={audience.rows}
          unpaid={false}
          ready={ready}
          targetAgent={audience.agent}
          announcement
        />
      )}
    </>
  );
}

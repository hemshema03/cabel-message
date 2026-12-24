"use client";
import { HistoryIcon } from './HistoryUI';
import Button from '@/src/components/common/Button';
import toast from "react-hot-toast";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { canStopCampaign } from "@/lib/message-history";
import {useResumeCampaign,useStopCampaign} from '@/src/queries/campaignQueries';
export default function CampaignActions({
  id,
  status,
  title,
  detail = false,
}: {
  id: string;
  status: string;
  title: string;
  detail?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const cache = useQueryClient();
  const router = useRouter();
  const resumeCampaign=useResumeCampaign(),stopCampaign=useStopCampaign();
  async function resume() {
    setBusy(true);
    setError("");
    try {
      const data = await resumeCampaign.mutateAsync(id);
      if (data.busy) toast("Queue is already processing.");
      else
        toast.success(
          `${data.processed} message(s) processed. Remaining queued messages continue through the scheduled processor.`,
        );
      await cache.invalidateQueries();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to resume queue.");
    } finally {
      setBusy(false);
    }
  }
  async function act(remove: boolean) {
    if (busy) return;
    if (
      remove &&
      !window.confirm(
        `Delete "${title}" from message history and stop its remaining queued messages? Messages already sent cannot be recalled.`,
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      await stopCampaign.mutateAsync({id,remove});
      await cache.invalidateQueries();
      toast.success(
        remove
          ? "Campaign history deleted."
          : "Queue stopped. A message already being sent may still arrive.",
      );
      if (remove && detail) router.replace("/history");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {["QUEUED", "RUNNING"].includes(status) && (
          <Button
            className="sv-button border-sv-border bg-white text-sv-text text-xs"
            disabled={busy}
            onClick={resume}
          >
            Resume queue
          </Button>
        )}
        {canStopCampaign(status) && (
          <Button
            className="sv-button border-sv-border bg-white text-sv-text text-xs"
            disabled={busy}
            onClick={() => act(false)}
          >
            Stop queued messages
          </Button>
        )}
        <Button
          className={detail ? "history-button" : "history-button history-button-icon"}
          aria-label="Delete history"
          title="Delete history"
          disabled={busy}
          onClick={() => act(true)}
        >
          <HistoryIcon name="trash" />{detail && "Delete history"}
        </Button>
      </div>
      {error && (
        <p className="border-l-4 border-sv-red bg-red-50 px-3 py-2 text-red-900" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

import type { DeliveryResult } from "@/lib/message-history";
export type CampaignDetail = {
  campaign: { id: string; title: string; status: string; created_at: string };
  rows: DeliveryResult[];
};
export type QueueResult = {
  recipient_count: number;
  skipped_count: number;
  message: string;
};

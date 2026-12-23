import { task } from "@trigger.dev/sdk/v3";
import { getConvexClient, internal } from "../../server/utils/convexClient";
import type { TrackingWrite } from "../../server/utils/convexEmailTracker";

// Provider delivery has already finished. This task has no code path to resend mail.
export const retryEmailTracking = task({
  id: "retry-email-tracking",
  retry: { maxAttempts: 9, minTimeoutInMs: 5000, maxTimeoutInMs: 180000, factor: 2, randomize: true },
  run: async (write: TrackingWrite) => {
    const client = getConvexClient();
    if (!client) throw new Error("Tracking unavailable");
    if (write.kind === "batch") await client.mutation(internal.emailTracking.trackEmailBatch, write.args);
    else if (write.kind === "complete")
      await client.mutation(internal.emailTracking.completeEmailCampaign, write.args);
    else await client.mutation(internal.emailTracking.initEmailCampaign, write.args);
  },
});

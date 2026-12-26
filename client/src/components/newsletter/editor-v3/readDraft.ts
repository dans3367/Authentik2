import { v3EventSchema, v3ResultSchema, v3StreamType, type ImageProgress, type V3Stage } from "@shared/newsletterV3";

export async function readDraft(response: Response, onStage: (stage: V3Stage) => void, onImages?: (event: ImageProgress) => void) {
  if (!response.headers.get("Content-Type")?.startsWith(v3StreamType)) {
    return v3ResultSchema.parse(await response.json());
  }
  if (!response.body) throw new Error("Empty response");

  // Network chunks can split both UTF-8 characters and JSON lines.
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      const lines = (pending + (value ?? "")).split("\n");
      pending = done ? "" : lines.pop()!;
      for (const line of lines) {
        if (!line.trim()) continue;
        const event = v3EventSchema.parse(JSON.parse(line));
        if ("draft" in event) return event.draft;
        if ("message" in event) throw Object.assign(new Error(event.message), { data: event });
        if ("images" in event) onImages?.(event.images);
        else onStage(event.stage);
      }
      if (done) throw new Error("Missing draft");
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}

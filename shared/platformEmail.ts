import { readFileSync } from "node:fs";
import { renderTaskyEmail, type TaskyEmailOptions } from "./taskyEmail";

// The worker ships the source PNGs. A standalone server build has Vite's public copy.
function readHeaderImages() {
  for (const root of ["client/public", "dist/public"]) {
    try {
      return ["zipp", "letter"].map(name => ({
        filename: `${name}.png`,
        content: readFileSync(`${root}/images/account/${name}.png`, "base64"),
        contentType: "image/png",
        contentId: `account-${name}`,
      }));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }
  // Missing artwork must never prevent delivery.
  return undefined;
}

let artwork: ReturnType<typeof readHeaderImages>;

/** Keep inline artwork and the corresponding CID references together for all platform sends. */
export function renderPlatformEmail(template: TaskyEmailOptions, text: string) {
  const attachments = template.appName === "ZIPP" ? (artwork ??= readHeaderImages()) : undefined;
  const headerImages = attachments && {
    logo: `cid:${attachments[0].contentId}`,
    letter: `cid:${attachments[1].contentId}`,
  };
  return {
    html: renderTaskyEmail({ ...template, headerImages }),
    text,
    attachments,
  };
}

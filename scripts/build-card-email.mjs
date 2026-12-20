import { readFile, writeFile } from "node:fs/promises";
import mjml2html from "mjml";

const source = new URL("../shared/cardEmail.mjml", import.meta.url);
const target = new URL("../shared/cardEmail.generated.ts", import.meta.url);
const { html } = await mjml2html(await readFile(source, "utf8"), {
  validationLevel: "strict",
  fonts: {},
});

// MJML requires a literal color. Replace the frame swatch everywhere, including
// in Outlook's conditional table, before inserting any editor or contact data.
const template = html.trim()
  .replaceAll("#f1eff9", "__COLOR__")
  .replace(/^[ \t]+|[ \t]+$/gm, "")
  .replace(/\n+/g, "\n")
  .replace(/[\\`$]/g, "\\$&");

// Check in the result so the designer, server and tests can all render synchronously.
const output = `// Generated from cardEmail.mjml by npm run build:cards. Do not edit.
export const cardEmailTemplate = \`${template}\`;
`;
if (process.argv.includes("--check")) {
  if (await readFile(target, "utf8") !== output) throw new Error("Run npm run build:cards to update the card template.");
} else {
  await writeFile(target, output);
}

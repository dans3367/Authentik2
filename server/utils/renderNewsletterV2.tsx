import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { newsletterLayouts } from "../../shared/newsletterLayouts";
import { letterBlocks, v2DocumentSchema, type NewsletterV2 } from "../../shared/newsletterV2";
import { renderNewsletterV1 } from "./newsletterV1";

export async function renderNewsletterV2(input: NewsletterV2) {
  const letter = v2DocumentSchema.parse(input);
  const { Layout } = newsletterLayouts[letter.theme ?? "basic"];
  // Keep uncustomized Basic drafts on their original email renderer.
  if ((letter.theme ?? "basic") === "basic" && !letter.design) return renderNewsletterV1(letterBlocks(letter));
  // React may prepend image preloads. Email bodies should contain only the table.
  return renderToStaticMarkup(<Layout letter={letter} />).replace(/<link\b[^>]*>/gi, "");
}

import { z } from "zod";
import { cleanNewsletterHtml, safeV3Document } from "./newsletterHtml";
import { v2DocumentSchema } from "../../shared/newsletterV2";
import React from "react";
import { Button, Column, Heading, Hr, Img, Link, Row, Section, Text } from "@react-email/components";
import { renderToHtml } from "@authentik/newsletter-renderer";
import { blockTypes, designKeys, designSlot, documentSchema, unsplashReferral, type Block, type NewsletterV1, type Props } from "../../shared/newsletterV1";

function lines(text = "") {
  return text.split("\n").map((line, i) => <React.Fragment key={i}>{i > 0 && <br />}{line}</React.Fragment>);
}

function paragraphs(p: Props) {
  if (!p.rich) return lines(p.text);
  const tags = { bold: "strong", italic: "em", underline: "u", strike: "s" } as const;
  return p.rich.content.map((paragraph, i) => <React.Fragment key={i}>
    {i > 0 && <br />}
    {paragraph.content?.map((part, j) => {
      let value: React.ReactNode = part.type === "hardBreak" ? <br /> : part.text;
      for (const mark of part.marks ?? []) {
        value = mark.type === "link"
          ? <Link href={mark.attrs.href} style={{ color: "inherit", textDecoration: "underline" }}>{value}</Link>
          : React.createElement(tags[mark.type], null, value);
      }
      return <React.Fragment key={j}>{value}</React.Fragment>;
    })}
  </React.Fragment>);
}

function blockContent({ type, props: p }: Block) {
  const style: React.CSSProperties = {
    margin: 0, fontSize: p.size ?? 16, textAlign: p.align ?? "left",
    color: p.color ?? "#202133", lineHeight: type === "Heading" ? "1.2" : "1.55",
    overflowWrap: "anywhere",
  };
  switch (type) {
    case "Heading": return <Heading as="h2" style={style}>{lines(p.text)}</Heading>;
    case "Text": return <Text style={style}>{paragraphs(p)}</Text>;
    case "Button": return <Button href={p.href || undefined} style={{ ...style, backgroundColor: p.fill, padding: "12px 22px", borderRadius: 8, fontWeight: 700 }}>{p.text}</Button>;
    case "Image": {
      if (!p.src) return null;
      const image = <Img alt={p.alt || ""} src={p.src} width="100%" style={{ maxWidth: "100%", height: "auto" }} />;
      if (p.photoCredit) return <>
        {image}
        <Text style={{ margin: "6px 0 0", fontSize: 12, color: "#696b7e" }}>
          Photo by <Link href={p.photoCredit.profileUrl}>{p.photoCredit.name}</Link> on <Link href={unsplashReferral}>Unsplash</Link>
        </Text>
      </>;
      return p.href ? <Link href={p.href}>{image}</Link> : image;
    }
    case "Columns": return <Row>
      <Column width="50%" valign="top" style={{ ...style, paddingRight: 10 }}>{lines(p.text)}</Column>
      <Column width="50%" valign="top" style={{ ...style, paddingLeft: 10 }}>{lines(p.detail)}</Column>
    </Row>;
    case "Product": return <Row>
      {p.src && <Column width="34%" style={{ paddingRight: 16 }}><Img alt={p.alt || ""} src={p.src} width="100%" style={{ height: "auto" }} /></Column>}
      <Column style={style}>
        <strong>{p.href ? <Link href={p.href} style={{ color: style.color }}>{p.text}</Link> : p.text}</strong>
        <Text style={{ ...style, fontSize: 15, margin: "4px 0" }}>{lines(p.detail)}</Text>
        <strong style={{ fontSize: 16 }}>{p.price}</strong>
      </Column>
    </Row>;
    case "ProductGrid": return <Row style={{ tableLayout: "fixed", width: "100%" }}>
      {p.products?.map((item, i) => {
        const image = item.src && <Img src={item.src} alt={item.alt || item.text || ""} width="100%" style={{
          width: "100%", maxWidth: "100%", height: "auto", aspectRatio: "4 / 3", objectFit: "cover", borderRadius: "11px 11px 0 0",
        }} />;
        const linked = (value: React.ReactNode) => item.href
          ? <Link href={item.href} style={{ color: style.color, textDecoration: "none" }}>{value}</Link>
          : value;
        // The table keeps three columns even in clients without flex support.
        // A height on the cell lets its content stretch to the tallest sibling.
        return <Column key={i} width="33.33%" valign="top" style={{
          height: 1, paddingLeft: (i * 0.8) + "%", paddingRight: ((2 - i) * 0.8) + "%",
        }}>
          <div style={{
            ...style, lineHeight: "1.35", border: "1px solid #e5e5ed", borderRadius: 12,
            display: "flex", flexDirection: "column", height: "100%", boxSizing: "border-box",
          }}>
            {image && linked(image)}
            <div style={{ padding: "10px 6%", display: "flex", flexDirection: "column", flexGrow: 1 }}>
              <strong>{linked(lines(item.text))}</strong>
              {item.detail && <div style={{ fontSize: 13, marginTop: 5, opacity: 0.78 }}>{lines(item.detail)}</div>}
              {item.price && <strong style={{ display: "block", fontSize: 15, marginTop: "auto", paddingTop: 9 }}>{item.price}</strong>}
            </div>
          </div>
        </Column>;
      })}
    </Row>;
    case "Divider": return <Hr style={{ margin: 0, borderTop: "1px solid " + (p.color || "#e1e3ea") }} />;
    case "Spacer": return <div style={{ height: p.padding, lineHeight: (p.padding || 0) + "px" }}>&nbsp;</div>;
  }
}

function EmailBlock({ element }: { element: Block }) {
  const p = element.props;
  return <Section style={{
    textAlign: p.align ?? "left", backgroundColor: p.background,
    padding: element.type === "Spacer" ? 0 : (p.padding ?? 10) + (element.type === "ProductGrid" ? "px 0" : "px 16px"),
  }}>{blockContent(element)}</Section>;
}

const registry = Object.fromEntries(blockTypes.map(type => [type, EmailBlock]));

// Recheck the HTML at every server entry point, including direct API saves.
export const safeV1Document = documentSchema.transform((doc, ctx) => {
  for (const key of doc.order) {
    const block = doc.elements[key];
    if (block.type !== "Design") continue;
    const source = block.props.html!;
    const keys = designKeys(source);
    const slots: string[] = [];
    const html = cleanNewsletterHtml(source, (tag, attrs) => {
      if (tag === "div" && "data-v1-block" in attrs) slots.push(attrs["data-v1-block"]);
    }, true);
    // Only substitute exact, empty slots that survived sanitization. A user
    // may remove the last paragraph while still working on a draft.
    if (!/^<[a-z]/i.test(html) || html.length > 64_000 ||
        slots.length !== keys.length || slots.some((id, i) => id !== keys[i]) ||
        designKeys(html).join(",") !== keys.join(",")) {
      ctx.addIssue({ code: "custom", message: "Invalid imported newsletter design" });
      return z.NEVER;
    }
    block.props.html = html;
  }
  return doc;
});

export async function renderNewsletterV1(input: NewsletterV1) {
  const { order, elements } = safeV1Document.parse(input);
  // Wrapping the design in a React Email Section changes widths and styles.
  // Render adjacent native blocks in groups and keep the design in place.
  const parts: string[] = [];
  let group: NewsletterV1["order"] = [];
  async function flush() {
    if (!group.length && order.length) return;
    parts.push(await renderBlocks(group, elements));
    group = [];
  }
  for (const key of order) {
    const block = elements[key];
    if (block.type === "Design") {
      await flush();
      const html = block.props.html!;
      const children = new Map<string, string>();
      for (const child of designKeys(html)) children.set(child, await renderBlocks([child], elements));
      parts.push(html.replace(designSlot, (_, id) => children.get(id)!));
    } else group.push(key);
  }
  await flush();
  return parts.join("");
}

async function renderBlocks(order: string[], elements: NewsletterV1["elements"]) {
  // The tenant wrapper owns the document, header, footer, and unsubscribe link.
  // Render a presentation table with inline styles so its body also works on the blog.
  const html = await renderToHtml({
    root: "body",
    elements: { ...elements, body: { type: "Section", props: {}, children: order } },
  }, { registry });
  return html.replace(/^<!DOCTYPE[^>]*>/i, "").replace(/<link\b[^>]*>/gi, "").trim();
}

export function readEditorDocument(data?: string) {
  if (!data) return;
  let parsed;
  try { parsed = JSON.parse(data); } catch { return; }
  if (parsed?.editor === "v3") return safeV3Document.parse(parsed);
  if (parsed?.editor === "v2") return v2DocumentSchema.parse(parsed);
  if (parsed?.editor === "v1") return safeV1Document.parse(parsed);
}

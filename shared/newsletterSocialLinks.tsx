import React from "react";
import { newsletterAssetUrl } from "./newsletterArtwork";
import type { Block } from "./newsletterV1";
import { typography } from "./newsletterV1Styles";
import { platformNames, socialIcon } from "./socialLinks";

// Keep the canvas inert and emit ordinary links with absolute PNG URLs in email.
// Inline blocks wrap between platforms even in clients without flex support.
export function NewsletterSocialLinks({ block, editing = false }: { block: Block; editing?: boolean }) {
  const { socialLinks = [], socialDisplay = "icons", iconSize = 32 } = block.props;
  const labels = socialDisplay !== "icons";
  const icons = socialDisplay !== "labels";
  const Tag = editing ? "span" : "a";
  return <div style={{ ...typography(block), lineHeight: 0 }}>
    {socialLinks.map(({ platform, href }) => {
      if (!editing && !href) return null;
      const name = platformNames[platform];
      return <Tag key={platform} {...(editing ? {} : { href, target: "_blank", rel: "noopener noreferrer" })}
        style={{ display: "inline-block", margin: "4px 6px", maxWidth: "100%", verticalAlign: "middle",
          color: block.props.color ?? "#202133", textDecoration: icons ? "none" : "underline",
          lineHeight: labels ? (block.props.lineHeight ?? 155) / 100 : 0 }}>
        {icons && <img src={newsletterAssetUrl(socialIcon(platform))} alt={labels ? "" : name} draggable={false}
          width={iconSize} height={iconSize} style={{ display: "inline-block", verticalAlign: "middle", border: 0,
            width: iconSize, height: iconSize, marginRight: labels ? 6 : 0 }} />}
        {labels && <span style={{ verticalAlign: "middle" }}>{name}</span>}
      </Tag>;
    })}
  </div>;
}

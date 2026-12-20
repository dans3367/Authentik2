import React from "react";
import { unsplashReferral } from "./newsletterV1";
import type { Draft, NewsletterPhoto } from "./newsletterV2";

export interface PhotoStyles {
  image?: React.CSSProperties;
  credit?: React.CSSProperties;
}

export interface LetterLayoutProps {
  letter: Draft["letter"];
  renderPhoto?: (photo: NewsletterPhoto, styles?: PhotoStyles) => React.ReactNode;
}

export function emailPhoto(photo: NewsletterPhoto, styles?: PhotoStyles) {
  return <>
    <img src={photo.src} alt={photo.alt} width="100%" style={{
      display: "block", width: "100%", maxWidth: "100%", height: "auto", ...styles?.image,
    }} />
    <p style={{ margin: "6px 0 0", color: "#666", fontSize: 12, lineHeight: "18px", ...styles?.credit }}>
      Photo by <a style={{ color: styles?.credit?.color ?? "#555" }} href={photo.credit.profileUrl}>{photo.credit.name}</a>
      {" on "}<a style={{ color: styles?.credit?.color ?? "#555" }} href={unsplashReferral}>Unsplash</a>
    </p>
  </>;
}

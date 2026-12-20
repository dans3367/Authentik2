import React from "react";
import type { Draft, NewsletterPhoto } from "./newsletterV2";

export interface PhotoStyles {
  image?: React.CSSProperties;
}

export interface LetterLayoutProps {
  letter: Draft["letter"];
  renderPhoto?: (photo: NewsletterPhoto, styles?: PhotoStyles) => React.ReactNode;
}

export function emailPhoto(photo: NewsletterPhoto, styles?: PhotoStyles) {
  return <img src={photo.src} alt={photo.alt} width="100%" style={{
    display: "block", width: "100%", maxWidth: "100%", height: "auto", ...styles?.image,
  }} />;
}

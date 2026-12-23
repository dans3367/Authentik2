import type { CSSProperties } from "react";
import { fonts, type Block, type GridProduct, type Props } from "./newsletterV1";

// Use the same dimensions for the editable canvas and inline email styles.
export function typography({ type, props: p }: Block): CSSProperties {
  return {
    fontFamily: fonts[p.font ?? "Arial"], fontSize: p.size ?? 16, textAlign: p.align ?? "left",
    color: p.color ?? "#202133", overflowWrap: "anywhere",
    lineHeight: (p.lineHeight ?? (type === "Heading" ? 120 : type === "ProductGrid" ? 135 : 155)) / 100,
  };
}

export function blockSpacing({ type, props: p }: Block): CSSProperties {
  const x = p.paddingX ?? (type === "ProductGrid" ? 0 : 16);
  return { backgroundColor: p.background, padding: type === "Spacer" ? 0 : (p.padding ?? 10) + "px " + x + "px" };
}

export function alignedWidth(width = 100, align: Props["align"] = "left"): CSSProperties {
  return { width: width + "%", maxWidth: "100%", marginLeft: align === "left" ? 0 : "auto", marginRight: align === "right" ? 0 : "auto" };
}

export function photoStyle(item: GridProduct, align: Props["align"], grid = false): CSSProperties {
  const ratio = item.imageRatio ?? (grid ? "4/3" : "auto");
  return {
    ...alignedWidth(item.imageWidth, align), display: "block", height: "auto",
    aspectRatio: ratio === "auto" ? undefined : ratio, objectFit: ratio === "auto" ? undefined : item.imageFit ?? "cover",
    borderRadius: item.imageRadius ?? (grid ? "11px 11px 0 0" : 0),
  };
}

export function buttonStyle(p: Props): CSSProperties {
  return {
    backgroundColor: p.fill ?? "#6644ca", padding: (p.buttonY ?? 12) + "px " + (p.buttonX ?? 22) + "px",
    borderRadius: p.buttonRadius ?? 8, fontWeight: 700, maxWidth: "100%", boxSizing: "border-box",
    display: p.fullWidth ? "block" : "inline-block", textAlign: p.fullWidth ? p.align ?? "center" : "center",
  };
}

export function dividerStyle(p: Props): CSSProperties {
  return {
    margin: 0, ...alignedWidth(p.lineWidth, p.align),
    borderTop: (p.thickness ?? 1) + "px " + (p.lineStyle ?? "solid") + " " + (p.color ?? "#e1e3ea"),
  };
}

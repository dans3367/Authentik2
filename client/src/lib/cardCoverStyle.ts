import { CARD_COVER_HEIGHT, CARD_COVER_WIDTH, coverLayout, type CoverPlacement } from "@shared/cardCover";

export function cardCoverStyle(source: { width: number; height: number }, placement: CoverPlacement) {
  const { width, height, left, top } = coverLayout(source, placement);
  return {
    position: "absolute" as const,
    maxWidth: "none",
    width: width / CARD_COVER_WIDTH * 100 + "%",
    height: height / CARD_COVER_HEIGHT * 100 + "%",
    left: left / CARD_COVER_WIDTH * 100 + "%",
    top: top / CARD_COVER_HEIGHT * 100 + "%",
  };
}

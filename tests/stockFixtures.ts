import type { TestContext } from "node:test";
import { R2_CONFIG } from "../server/config/r2";

export function pexelsPhoto(id: number, alt = "Bookshop") {
  const url = `https://images.pexels.com/photos/${id}/photo.jpeg`;
  return { id, alt, photographer: "Studio Photographer", photographer_url: "https://www.pexels.com/@studio",
    src: { large2x: url, medium: url } };
}

export function configurePhotos(t: TestContext, key: string, both = false) {
  const original = { ...R2_CONFIG };
  const vars = {
    VITE_PEXELS_KEY: key, VITE_PIXABAY_KEY: both ? "pixabay-" + key : "", R2_PUBLIC_URL: "https://stock.example.org",
  };
  for (const [name, value] of Object.entries(vars)) {
    const previous = process.env[name];
    process.env[name] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[name];
      else process.env[name] = previous;
    });
  }
  Object.assign(R2_CONFIG, { publicUrl: vars.R2_PUBLIC_URL, isConfigured: true });
  t.after(() => { Object.assign(R2_CONFIG, original); });
}

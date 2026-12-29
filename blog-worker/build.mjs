import { build } from "esbuild";
import { cp, mkdir, rename } from "node:fs/promises";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL(".", import.meta.url)));
await build({
  absWorkingDir: process.cwd(), entryPoints: ["worker.tsx"], outfile: "dist/worker.js",
  bundle: true, format: "esm", minify: true, jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  external: ["/fonts/*", "/images/*"],
});
await mkdir("dist/assets/images", { recursive: true });
await rename("dist/worker.css", "dist/assets/blog.css");
await cp("../client/public/fonts/jakarta", "dist/assets/fonts/jakarta", { recursive: true });
await cp("../client/public/images/blog-journal-lake.webp", "dist/assets/images/blog-journal-lake.webp");

import { defineConfig } from "vite";
import { resolve } from "node:path";
import { readFileSync } from "node:fs";
import { renderEdition } from "./src/site-pages.ts";

export default defineConfig({
  base: "./",
  plugins: [
    {
      name: "portfolio-editions",
      transformIndexHtml: {
        order: "pre",
        handler(html, context) {
          const entry = context.path.split("/").pop();
          if (
            !["index.html", "work.html", "life.html", ""].includes(entry ?? "")
          )
            return html;
          const source = readFileSync(
            resolve(import.meta.dirname, "index.html"),
            "utf8",
          );
          return renderEdition(
            source,
            entry === "life.html" ? "life" : "career",
            (path) =>
              `data:image/webp;base64,${readFileSync(resolve(import.meta.dirname, "public", path)).toString("base64")}`,
          );
        },
      },
    },
  ],
  build: {
    rollupOptions: {
      input: {
        home: resolve(import.meta.dirname, "index.html"),
        work: resolve(import.meta.dirname, "work.html"),
        life: resolve(import.meta.dirname, "life.html"),
        hisense: resolve(import.meta.dirname, "cases/hisense.html"),
        aigc: resolve(import.meta.dirname, "cases/aigc.html"),
        usage: resolve(import.meta.dirname, "cases/usage-platform.html"),
        usageDemo: resolve(import.meta.dirname, "demo/usage-platform.html"),
        park: resolve(import.meta.dirname, "cases/pocket-park.html"),
        weibo: resolve(import.meta.dirname, "cases/weibo.html"),
        photography: resolve(import.meta.dirname, "cases/photography.html"),
      },
    },
  },
});

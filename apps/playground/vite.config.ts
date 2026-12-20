import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataRoot = path.resolve(__dirname, "../../packages/data");
const coreSrc = path.resolve(__dirname, "../../packages/core/src/index.ts");
const reactSrc = path.resolve(__dirname, "../../packages/react/src/index.ts");
const manifestPath = path.resolve(__dirname, "../../packages/data/manifest.json");
const SITE_ORIGIN = process.env.VITE_SITE_ORIGIN ?? "https://il-address.netlify.app";

function sitemapLastmodPlugin(): Plugin {
  return {
    name: "sitemap-lastmod",
    closeBundle() {
      if (!fs.existsSync(manifestPath)) return;
      const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as {
        built: { generatedAt: string };
      };
      const lastmod = manifest.built.generatedAt.slice(0, 10);
      const base = SITE_ORIGIN;
      const paths = [
        "/",
        "/react.html",
        "/vanilla.html",
        "/changes.html",
        "/regions.html",
        "/councils.html",
        "/settlement-types.html",
        "/catalog.html",
        "/city.html",
        "/street.html",
        "/export.html",
        "/developers.html",
      ];
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths
  .map(
    (loc) => `  <url>
    <loc>${base}${loc}</loc>
    <lastmod>${lastmod}</lastmod>
  </url>`,
  )
  .join("\n")}
</urlset>
`;
      const distDir = path.resolve(__dirname, "dist");
      fs.writeFileSync(path.join(distDir, "sitemap.xml"), xml);
      fs.writeFileSync(path.join(__dirname, "public/sitemap.xml"), xml);
    },
  };
}

export default defineConfig({
  plugins: [react(), sitemapLastmodPlugin()],
  server: {
    port: 5176,
    strictPort: true,
    headers: {
      // Avoid stale entry HTML/TS when the dev graph lags (e.g. export.html → main.ts).
      "Cache-Control": "no-store",
    },
    fs: {
      allow: [path.resolve(__dirname, "../..")],
    },
  },
  preview: {
    port: 4176,
    strictPort: false,
    headers: {
      // Avoid stale hashed chunks when iterating on export UI via `pnpm preview`.
      "Cache-Control": "no-store",
    },
  },
  build: {
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, "index.html"),
        react: path.resolve(__dirname, "react.html"),
        vanilla: path.resolve(__dirname, "vanilla.html"),
        changes: path.resolve(__dirname, "changes.html"),
        regions: path.resolve(__dirname, "regions.html"),
        councils: path.resolve(__dirname, "councils.html"),
        settlementTypes: path.resolve(__dirname, "settlement-types.html"),
        catalog: path.resolve(__dirname, "catalog.html"),
        city: path.resolve(__dirname, "city.html"),
        street: path.resolve(__dirname, "street.html"),
        export: path.resolve(__dirname, "export.html"),
        developers: path.resolve(__dirname, "developers.html"),
      },
    },
  },
  resolve: {
    alias: [
      {
        find: "@il-address/data/cities.json",
        replacement: path.join(dataRoot, "generated/cities.json"),
      },
      {
        find: "@il-address/data/manifest.json",
        replacement: path.join(dataRoot, "manifest.json"),
      },
      {
        find: /^@il-address\/site-data\/(.+)$/,
        replacement: path.join(dataRoot, "site/$1"),
      },
      {
        find: "@il-address/data/loader",
        replacement: path.join(dataRoot, "generated/street-loader.js"),
      },
      {
        find: /^@il-address\/data\/streets\/(.+)$/,
        replacement: path.join(dataRoot, "generated/streets/$1"),
      },
      {
        find: "@il-address/core",
        replacement: coreSrc,
      },
      {
        find: "@il-address/react",
        replacement: reactSrc,
      },
    ],
  },
  optimizeDeps: {
    exclude: ["@il-address/core", "@il-address/react", "@il-address/data"],
  },
});

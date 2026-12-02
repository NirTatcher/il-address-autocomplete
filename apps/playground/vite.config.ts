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

function googleSiteVerificationPlugin(): Plugin {
  const token = process.env.VITE_GOOGLE_SITE_VERIFICATION?.trim();
  return {
    name: "google-site-verification",
    transformIndexHtml(html) {
      if (!token) return html;
      if (html.includes("google-site-verification")) return html;
      const escaped = token.replace(/"/g, "&quot;");
      return html.replace(
        "</head>",
        `    <meta name="google-site-verification" content="${escaped}" />\n  </head>`,
      );
    },
  };
}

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
      const paths = ["/", "/vanilla.html", "/data.html", "/changes.html"];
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
  plugins: [react(), googleSiteVerificationPlugin(), sitemapLastmodPlugin()],
  server: {
    port: 5173,
    fs: {
      allow: [path.resolve(__dirname, "../..")],
    },
  },
  build: {
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, "index.html"),
        vanilla: path.resolve(__dirname, "vanilla.html"),
        data: path.resolve(__dirname, "data.html"),
        changes: path.resolve(__dirname, "changes.html"),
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
        find: "@il-address/data/CHANGELOG.md",
        replacement: path.join(dataRoot, "CHANGELOG.md"),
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

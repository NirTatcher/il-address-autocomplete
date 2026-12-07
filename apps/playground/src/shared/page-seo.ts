import { absoluteUrl, SITE_NAME, SITE_ORIGIN } from "./site-meta";

/** Strip HTML for schema.org Answer.text (visible FAQ may keep links). */
export function plainTextForJsonLd(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function upsertMeta(attr: "name" | "property", key: string, content: string): void {
  let el = document.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function upsertCanonical(href: string): void {
  let el = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement("link");
    el.rel = "canonical";
    document.head.appendChild(el);
  }
  el.href = href;
}

export function setPageSeo(options: {
  title: string;
  description: string;
  canonicalPath: string;
}): void {
  const url = absoluteUrl(options.canonicalPath);
  document.title = options.title;
  upsertMeta("name", "description", options.description);
  upsertMeta("property", "og:title", options.title);
  upsertMeta("property", "og:description", options.description);
  upsertMeta("property", "og:url", url);
  upsertMeta("property", "og:type", "website");
  upsertMeta("property", "og:locale", "he_IL");
  upsertMeta("property", "og:site_name", SITE_NAME);
  upsertMeta("name", "twitter:card", "summary");
  upsertMeta("name", "twitter:title", options.title);
  upsertMeta("name", "twitter:description", options.description);
  upsertCanonical(url);
}

export function injectJsonLd(graph: object | object[]): void {
  const payload = Array.isArray(graph)
    ? { "@context": "https://schema.org", "@graph": graph }
    : graph;
  const script = document.createElement("script");
  script.type = "application/ld+json";
  script.textContent = JSON.stringify(payload);
  document.head.append(script);
}

export { SITE_NAME, SITE_ORIGIN };
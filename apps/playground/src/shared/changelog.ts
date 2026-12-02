export interface ChangelogEntry {
  /** Section title, e.g. 01-11-2026 */
  date: string;
  body: string;
}

export function parseChangelog(markdown: string): ChangelogEntry[] {
  const lines = markdown.split("\n");
  const entries: ChangelogEntry[] = [];
  let current: ChangelogEntry | null = null;
  const bodyLines: string[] = [];

  const flush = () => {
    if (!current) return;
    current.body = bodyLines.join("\n").trim();
    entries.push(current);
    bodyLines.length = 0;
  };

  for (const line of lines) {
    const heading = line.match(/^## (.+)$/);
    if (heading) {
      flush();
      current = { date: heading[1]!.trim(), body: "" };
      continue;
    }
    if (current && !line.startsWith("# ")) {
      bodyLines.push(line);
    }
  }
  flush();

  return entries;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

import { localizeChangelogBody } from "./changelog-he";

/** Minimal markdown for automated changelog bullets (no full MD parser). */
export function renderChangelogBody(body: string): string {
  body = localizeChangelogBody(body);
  const parts: string[] = [];
  let inList = false;

  const closeList = () => {
    if (inList) {
      parts.push("</ul>");
      inList = false;
    }
  };

  for (const line of body.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) {
      closeList();
      continue;
    }
    if (trimmed.startsWith("### ")) {
      closeList();
      parts.push(`<h3>${escapeHtml(trimmed.slice(4))}</h3>`);
      continue;
    }
    if (trimmed.startsWith("- ")) {
      if (!inList) {
        parts.push("<ul>");
        inList = true;
      }
      parts.push(`<li>${escapeHtml(trimmed.slice(2))}</li>`);
      continue;
    }
    if (trimmed.startsWith("_") && trimmed.endsWith("_")) {
      closeList();
      parts.push(`<p class="changelog-note"><em>${escapeHtml(trimmed.slice(1, -1))}</em></p>`);
      continue;
    }
    closeList();
    parts.push(`<p>${escapeHtml(trimmed)}</p>`);
  }
  closeList();
  return parts.join("\n");
}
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

import { localizeChangelogBody } from "./changelog-he";
import {
  renderChangelogBodyRich,
  renderChangelogSummaryKpis as renderChangelogSummaryKpisRich,
  type ChangelogRenderOptions,
} from "./changelog-render";

export type { ChangelogRenderOptions };

/** Rich Hebrew layout for automated changelog entries (KPIs + delta tables). */
export function renderChangelogBody(body: string, options?: ChangelogRenderOptions): string {
  return renderChangelogBodyRich(localizeChangelogBody(body), options);
}

export function renderChangelogSummaryKpis(body: string): string {
  return renderChangelogSummaryKpisRich(localizeChangelogBody(body));
}
import { fixGovHebrewParens } from "@il-address/core";

/** Logical Hebrew for display/URLs (gov often stores RTL parentheticals as )text()). */
export function displayHebrew(value: string): string {
  return fixGovHebrewParens(value);
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** HTML for a Hebrew label in tables/links — bidi-safe + gov paren fix. */
export function hebrewLabelHtml(value: string): string {
  return `<bdi class="hebrew-label" dir="auto">${escapeHtml(displayHebrew(value))}</bdi>`;
}

export function regionQueryMatches(stored: string, query: string): boolean {
  const a = displayHebrew(stored);
  const b = displayHebrew(query);
  return a === b;
}
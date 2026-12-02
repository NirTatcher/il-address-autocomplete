import { normalizeHebrew } from "@il-address/core";

/** Client-side filter + pagination for a pre-rendered HTML table body. */
export function mountTableListControls(options: {
  table: HTMLTableElement;
  pageSize: number;
  searchInput?: HTMLInputElement;
  statusEl?: HTMLElement;
  prevBtn: HTMLButtonElement;
  nextBtn: HTMLButtonElement;
  matchRow?: (row: HTMLTableRowElement, query: string) => boolean;
}): void {
  const allRows = [...options.table.querySelectorAll<HTMLTableRowElement>("tbody tr")];

  const defaultMatch = (row: HTMLTableRowElement, query: string) => {
    const q = query.trim();
    if (!q) return true;
    const raw = row.textContent ?? "";
    if (raw.includes(q)) return true;
    const nq = normalizeHebrew(q);
    if (!nq) return true;
    return normalizeHebrew(raw).includes(nq);
  };

  const matchRow = options.matchRow ?? defaultMatch;
  let query = options.searchInput?.value.trim() ?? "";
  let page = 1;

  const filteredRows = () => allRows.filter((row) => matchRow(row, query));

  const render = () => {
    const rows = filteredRows();
    const totalPages = Math.max(1, Math.ceil(rows.length / options.pageSize));
    if (page > totalPages) page = totalPages;

    allRows.forEach((row) => row.classList.add("hidden"));
    const start = (page - 1) * options.pageSize;
    rows.slice(start, start + options.pageSize).forEach((row) => row.classList.remove("hidden"));

    options.prevBtn.disabled = page <= 1;
    options.nextBtn.disabled = page >= totalPages;

    if (options.statusEl) {
      const total = rows.length;
      const showing = Math.min(options.pageSize, Math.max(0, total - start));
      const filterNote = query ? ` · סינון «${query}»` : "";
      options.statusEl.textContent =
        total === 0
          ? `אין תוצאות${filterNote}`
          : `${total.toLocaleString("he-IL")} שורות${filterNote} · מוצגות ${showing} · עמוד ${page} מתוך ${totalPages}`;
    }
  };

  options.prevBtn.addEventListener("click", () => {
    page -= 1;
    render();
  });
  options.nextBtn.addEventListener("click", () => {
    page += 1;
    render();
  });

  options.searchInput?.addEventListener("input", () => {
    query = options.searchInput!.value.trim();
    page = 1;
    render();
  });

  render();
}

/** @deprecated Use mountTableListControls */
export function mountPaginatedTable(
  options: Parameters<typeof mountTableListControls>[0],
): void {
  mountTableListControls(options);
}
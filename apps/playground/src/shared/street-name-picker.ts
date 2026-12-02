import { formatNumber } from "./dataset-insights";
import { hebrewLabelHtml } from "./hebrew-display";
import {
  searchStreetNames,
  type StreetNameIndexEntry,
  type StreetNameIndexFile,
} from "./street-name-index";

export type StreetNamePickerOptions = {
  input: HTMLInputElement;
  list: HTMLUListElement;
  index: StreetNameIndexFile;
  onSelect: (entry: StreetNameIndexEntry | null) => void;
  limit?: number;
};

export function mountStreetNamePicker({
  input,
  list,
  index,
  onSelect,
  limit = 12,
}: StreetNamePickerOptions): {
  getSelected: () => StreetNameIndexEntry | null;
  refreshSuggestions: () => void;
  clearSelection: () => void;
} {
  let selected: StreetNameIndexEntry | null = null;
  let items: StreetNameIndexEntry[] = [];
  let highlight = -1;

  const hide = () => {
    list.classList.add("hidden");
    highlight = -1;
    input.setAttribute("aria-expanded", "false");
  };

  const show = () => {
    list.classList.remove("hidden");
    input.setAttribute("aria-expanded", "true");
  };

  const render = () => {
    if (items.length === 0) {
      list.innerHTML = `<li class="suggestion suggestion--empty" role="option">אין התאמה במאגר — נסו חיפוש אחר</li>`;
      show();
      return;
    }

    list.innerHTML = items
      .map(
        (entry, i) =>
          `<li class="suggestion${i === highlight ? " suggestion--active" : ""}" data-index="${i}" role="option">
        <strong>${hebrewLabelHtml(entry.nameHe)}</strong>
        <span class="suggestion__meta">${formatNumber(entry.localityCount)} יישובים</span>
      </li>`,
      )
      .join("");
    show();
  };

  const refreshSuggestions = () => {
    items = searchStreetNames(index, input.value, limit);
    highlight = items.length > 0 ? 0 : -1;
    render();
  };

  const pick = (entry: StreetNameIndexEntry) => {
    selected = entry;
    input.value = entry.nameHe;
    hide();
    onSelect(entry);
  };

  input.setAttribute("role", "combobox");
  input.setAttribute("aria-autocomplete", "list");
  input.setAttribute("aria-expanded", "false");
  input.setAttribute("aria-controls", list.id || "street-search-suggestions");

  input.addEventListener("focus", () => refreshSuggestions());

  list.addEventListener("mousedown", (e) => {
    e.preventDefault();
  });

  input.addEventListener("input", () => {
    selected = null;
    onSelect(null);
    refreshSuggestions();
  });

  input.addEventListener("keydown", (event) => {
    if (list.classList.contains("hidden") || !items.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      highlight = Math.min(highlight + 1, items.length - 1);
      render();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      highlight = Math.max(highlight - 1, 0);
      render();
    } else if (event.key === "Enter" && highlight >= 0) {
      event.preventDefault();
      pick(items[highlight]!);
    } else if (event.key === "Escape") {
      hide();
    }
  });

  list.addEventListener("click", (event) => {
    const li = (event.target as HTMLElement).closest("li[data-index]");
    if (!li) return;
    const row = items[Number(li.getAttribute("data-index"))];
    if (row) pick(row);
  });

  document.addEventListener("click", (event) => {
    if (!list.contains(event.target as Node) && event.target !== input) hide();
  });

  return {
    getSelected: () => selected,
    refreshSuggestions,
    clearSelection: () => {
      selected = null;
      onSelect(null);
    },
  };
}
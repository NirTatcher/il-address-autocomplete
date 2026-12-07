import type { City } from "@il-address/core";
import { searchSiteCities } from "../shared/site-cities";

export type CityPickerOptions = {
  input: HTMLInputElement;
  list: HTMLUListElement;
  onSelect: (city: City | null) => void;
  placeholder?: string;
  /** Override search; empty query may return a default list (e.g. cities in a region). */
  search?: (query: string) => City[];
};

export function mountCityPicker({
  input,
  list,
  onSelect,
  placeholder,
  search,
}: CityPickerOptions): {
  setCity: (city: City | null) => void;
  getCity: () => City | null;
  refreshSuggestions: () => void;
} {
  let selected: City | null = null;
  let items: City[] = [];
  let highlight = -1;

  if (placeholder) input.placeholder = placeholder;

  const runSearch = (query: string): City[] => {
    const q = query.trim();
    if (search) return search(q);
    if (!q) return [];
    return searchSiteCities(q, { limit: 10 });
  };

  const hide = () => {
    list.classList.add("hidden");
    highlight = -1;
  };

  const show = () => list.classList.remove("hidden");

  const render = () => {
    list.innerHTML = items
      .map(
        (city, index) =>
          `<li class="suggestion${index === highlight ? " suggestion--active" : ""}" data-index="${index}" role="option">
        <strong>${city.nameHe}</strong>
        <span class="suggestion__meta">מחוז ${city.regionName || "—"} (${city.regionCode}) · ישוב ${city.code}</span>
      </li>`,
      )
      .join("");
    if (items.length) show();
    else hide();
  };

  const refreshSuggestions = () => {
    items = runSearch(input.value);
    highlight = items.length > 0 ? 0 : -1;
    render();
  };

  const pick = (city: City) => {
    selected = city;
    input.value = city.nameHe;
    hide();
    onSelect(city);
  };

  input.addEventListener("focus", () => {
    refreshSuggestions();
  });

  list.addEventListener("mousedown", (event) => {
    event.preventDefault();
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
    const index = Number(li.getAttribute("data-index"));
    const city = items[index];
    if (city) pick(city);
  });

  document.addEventListener("click", (event) => {
    if (!list.contains(event.target as Node) && event.target !== input) hide();
  });

  return {
    setCity(city: City | null) {
      selected = city;
      input.value = city?.nameHe ?? "";
      if (city) onSelect(city);
    },
    getCity() {
      return selected;
    },
    refreshSuggestions,
  };
}
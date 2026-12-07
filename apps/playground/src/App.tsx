import { useAddressAutocomplete } from "@il-address/react";
import type { City, Street } from "@il-address/core";
import { SiteChromeFooter, SiteChromeNav } from "./SiteChrome";
import { trackDemoAddressComplete } from "./shared/analytics";
import { DEVELOPERS_PATH } from "./shared/site-meta";

function SuggestionList<T extends City | Street>({
  items,
  highlightedIndex,
  getItemProps,
  listboxProps,
  isOpen,
  emptyMessage,
}: {
  items: T[];
  highlightedIndex: number;
  getItemProps: (index: number) => Record<string, unknown>;
  listboxProps: { id: string; role: "listbox" };
  isOpen: boolean;
  emptyMessage: string;
}) {
  if (!isOpen) return null;

  return (
    <ul className="suggestions" {...listboxProps}>
      {items.length === 0 ? (
        <li className="suggestion suggestion--empty">{emptyMessage}</li>
      ) : (
        items.map((item, index) => (
          <li
            key={"code" in item ? item.code : index}
            className={`suggestion${highlightedIndex === index ? " suggestion--active" : ""}`}
            {...getItemProps(index)}
          >
            {item.nameHe}
            {"nameEn" in item && item.nameEn ? (
              <span className="suggestion__meta">{item.nameEn}</span>
            ) : null}
          </li>
        ))
      )}
    </ul>
  );
}

export function App() {
  const address = useAddressAutocomplete({
    searchOptions: { limit: 8 },
    onAddressChange: ({ city, street }) => {
      if (city && street) {
        trackDemoAddressComplete("react", city.code, street.code);
      }
    },
  });

  return (
    <main className="page page--wide">
      <SiteChromeNav active="react" />

      <header className="hero hero--compact">
        <p className="eyebrow">דמו · @il-address/react</p>
        <h1>השלמה ליישוב ורחוב</h1>
        <p className="subtitle">
          רכיבי headless עם מקלדת ועברית — כמו בטופס אמיתי.
          <a href={DEVELOPERS_PATH}> חזרה לעמוד למפתחים</a>
        </p>
      </header>

      <article className="page-stack">
        <section className="card">
          <label className="field">
            <span className="label">יישוב</span>
            <input className="input" {...address.city.inputProps} placeholder="הקלד שם יישוב" />
            <SuggestionList
              items={address.city.cities}
              highlightedIndex={address.city.highlightedIndex}
              getItemProps={address.city.getItemProps}
              listboxProps={address.city.listboxProps}
              isOpen={address.city.isOpen}
              emptyMessage="לא נמצאו יישובים"
            />
          </label>

          <label className="field">
            <span className="label">רחוב</span>
            <input className="input" {...address.street.inputProps} />
            <SuggestionList
              items={address.street.streets}
              highlightedIndex={address.street.highlightedIndex}
              getItemProps={address.street.getItemProps}
              listboxProps={address.street.listboxProps}
              isOpen={address.street.isOpen && !address.street.isDisabled}
              emptyMessage={address.street.loading ? "טוען…" : "לא נמצאו רחובות"}
            />
          </label>

          <div className="selection">
            <h2>בחירה נוכחית</h2>
            <pre>
              {JSON.stringify(
                {
                  city: address.selectedCity,
                  street: address.selectedStreet,
                },
                null,
                2,
              )}
            </pre>
          </div>
        </section>
      </article>

      <SiteChromeFooter active="react" />
    </main>
  );
}
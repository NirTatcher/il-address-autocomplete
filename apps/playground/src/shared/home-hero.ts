import { DEVELOPERS_PATH, REACT_DEMO_PATH } from "./site-meta";
import { CKAN_CATALOG } from "./sources";

export function renderHomeHero(): string {
  return `<header class="hero home-hero">
    <p class="eyebrow">מאגר פתוח + ספריית קוד</p>
    <h1>מחוזות, ערים ורחובות בישראל</h1>
    <p class="subtitle">
      נתונים רשמיים מ־<a href="${CKAN_CATALOG}" target="_blank" rel="noreferrer">data.gov.il</a>,
      מסונכרנים אוטומטית — לעיון, לייצוא ולהטמעה ב־<code dir="ltr">@il-address/core</code>.
    </p>
  </header>
  <section class="home-hero__actions card" aria-labelledby="home-actions-heading">
    <h2 id="home-actions-heading" class="visually-hidden">פעולות מהירות</h2>
    <form class="home-hero__search" id="home-search-form" action="/catalog.html" method="get" role="search">
      <label class="home-hero__search-label" for="home-search-input">חיפוש יישוב</label>
      <div class="home-hero__search-row">
        <input
          type="search"
          id="home-search-input"
          name="q"
          class="input home-hero__search-input"
          placeholder="שם ישוב, קוד או מחוז…"
          autocomplete="off"
        />
        <button type="submit" class="btn btn--primary">חיפוש</button>
      </div>
    </form>
    <div class="home-hero__ctas">
      <a class="home-hero__cta home-hero__cta--dev" href="${DEVELOPERS_PATH}">
        <span class="home-hero__cta-kicker">למפתחים</span>
        <span class="home-hero__cta-title">התקנה ודמו</span>
        <span class="home-hero__cta-hint">npm · React · Vanilla</span>
      </a>
      <a class="home-hero__cta" href="${REACT_DEMO_PATH}">
        <span class="home-hero__cta-kicker">דמו חי</span>
        <span class="home-hero__cta-title">השלמה לכתובת</span>
        <span class="home-hero__cta-hint">נסו מקלדת ועברית</span>
      </a>
    </div>
  </section>`;
}
import { DATA_OVERVIEW_PATH, DEVELOPERS_PATH, SITE_TITLE_HE } from "./site-meta";

export type DemoTab =
  | "react"
  | "vanilla"
  | "developers"
  | "data"
  | "changes"
  | "regions"
  | "councils"
  | "settlement-types"
  | "catalog"
  | "streets"
  | "export";

type NavLink = {
  id: DemoTab;
  href: string;
  label: string;
  title: string;
};

const PRIMARY_NAV: NavLink[] = [
  { id: "data", href: DATA_OVERVIEW_PATH, label: "סקירה", title: "סקירת מאגר — מספרים, מחוזות, שאלות נפוצות" },
  { id: "catalog", href: "/catalog.html", label: "יישובים", title: "רשימת יישובים — חיפוש, סינון, סיכום" },
  { id: "regions", href: "/regions.html", label: "מחוזות", title: "מחוזות — סיכום ויישובים לפי מחוז" },
];

const MORE_NAV: NavLink[] = [
  {
    id: "developers",
    href: DEVELOPERS_PATH,
    label: "למפתחים",
    title: "התקנה, דמו וספריית autocomplete — @il-address/core",
  },
  {
    id: "councils",
    href: "/councils.html",
    label: "מועצות",
    title: "מועצות אזוריות — שיוך מרשימת הישובים",
  },
  {
    id: "settlement-types",
    href: "/settlement-types.html",
    label: "סוגי יישוב",
    title: "סיווג הלמ״ס — עירייה, קיבוץ, מושב",
  },
  { id: "streets", href: "/street.html", label: "שם רחוב", title: "דירוג שמות רחוב לפי מספר יישובים" },
  { id: "export", href: "/export.html", label: "ייצוא", title: "הורדת CSV או JSON" },
  { id: "changes", href: "/changes.html", label: "שינויים", title: "יומן עדכונים מהסנכרון" },
];

const MORE_TAB_IDS = new Set<DemoTab>(MORE_NAV.map((l) => l.id));

const BRAND_HREF = DATA_OVERVIEW_PATH;
const BRAND_LABEL = SITE_TITLE_HE;
const TAGLINE = "יישובים ורחובות בישראל — מסונכרן מ־data.gov.il";

function renderNavLink(link: NavLink, active: DemoTab): string {
  const linkActive = link.id === active;
  return `<a href="${link.href}" class="site-nav__link${linkActive ? " site-nav__link--active" : ""}" title="${link.title}"${linkActive ? ' aria-current="page"' : ""}>${link.label}</a>`;
}

export type DemoNavOptions = {
  /** Less chrome on city / region / street detail pages */
  compact?: boolean;
};

const ALL_NAV: NavLink[] = [...PRIMARY_NAV, ...MORE_NAV];

let siteNavBound = false;

function closeMobileDrawer(): void {
  for (const drawer of document.querySelectorAll<HTMLElement>(".site-nav__drawer--open")) {
    drawer.classList.remove("site-nav__drawer--open");
  }
  for (const toggle of document.querySelectorAll<HTMLButtonElement>(".site-nav__toggle")) {
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "פתיחת תפריט ניווט");
  }
}

function closeMoreMenu(): void {
  for (const details of document.querySelectorAll<HTMLDetailsElement>(".site-nav__more[open]")) {
    details.open = false;
  }
}

function toggleMobileDrawerFromButton(toggle: HTMLButtonElement): void {
  const drawer = toggle.closest(".site-header")?.querySelector<HTMLElement>(".site-nav__drawer");
  if (!drawer) return;
  const willOpen = !drawer.classList.contains("site-nav__drawer--open");
  closeMobileDrawer();
  closeMoreMenu();
  if (willOpen) {
    drawer.classList.add("site-nav__drawer--open");
    toggle.setAttribute("aria-expanded", "true");
    toggle.setAttribute("aria-label", "סגירת תפריט ניווט");
  }
}

/** Desktop «עוד» + mobile drawer (delegated — works on first click after nav HTML is injected). */
export function initSiteNavMoreMenu(): void {
  if (siteNavBound) return;
  siteNavBound = true;

  document.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const toggle = target.closest<HTMLButtonElement>(".site-nav__toggle");
    if (toggle) {
      event.preventDefault();
      toggleMobileDrawerFromButton(toggle);
      return;
    }

    if (target.closest(".site-nav__drawer a[href]")) {
      closeMobileDrawer();
      return;
    }

    const details = target.closest<HTMLDetailsElement>(".site-nav__more");
    const openDetails = document.querySelector<HTMLDetailsElement>(".site-nav__more[open]");
    if (openDetails) {
      if (target.closest(".site-nav__more-panel a[href]")) {
        openDetails.open = false;
        return;
      }
      if (details !== openDetails && !openDetails.contains(target)) openDetails.open = false;
    }

    if (target.closest(".site-nav__drawer--open") || target.closest(".site-nav__toggle")) return;
    closeMobileDrawer();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    const hadDrawer = document.querySelector(".site-nav__drawer--open");
    const details = document.querySelector<HTMLDetailsElement>(".site-nav__more[open]");
    if (hadDrawer) {
      closeMobileDrawer();
      document.querySelector<HTMLButtonElement>(".site-nav__toggle")?.focus();
      return;
    }
    if (!details) return;
    details.open = false;
    details.querySelector<HTMLElement>("summary")?.focus();
  });
}

export function renderDemoNav(active: DemoTab, options?: DemoNavOptions): string {
  const primary = PRIMARY_NAV.map((link) => renderNavLink(link, active)).join("\n      ");
  const moreLinks = MORE_NAV.map((link) => renderNavLink(link, active)).join("\n          ");
  const moreActive = MORE_TAB_IDS.has(active);
  const compactClass = options?.compact ? " site-header--compact" : "";

  const mobileLinks = ALL_NAV.map((link) => renderNavLink(link, active)).join("\n        ");

  return `<header class="site-header${compactClass}">
  <div class="site-header__row">
    <div class="site-header__mast">
      <a class="site-header__brand" href="${BRAND_HREF}">${BRAND_LABEL}</a>
      <button type="button" class="site-nav__toggle" aria-expanded="false" aria-controls="site-nav-drawer" aria-label="פתיחת תפריט ניווט">
        <span class="site-nav__toggle-icon" aria-hidden="true"></span>
      </button>
    </div>
    <nav class="site-nav" aria-label="ניווט ראשי">
      <div class="site-nav__drawer" id="site-nav-drawer" role="navigation" aria-label="תפריט מובייל">
        <div class="site-nav__links site-nav__links--mobile">
          ${mobileLinks}
        </div>
      </div>
      <div class="site-nav__bar site-nav__bar--desktop">
        <div class="site-nav__links site-nav__links--primary">
          ${primary}
        </div>
        <details class="site-nav__more">
          <summary class="site-nav__more-summary${moreActive ? " site-nav__more-summary--active" : ""}" aria-label="עוד דפים">עוד</summary>
          <div class="site-nav__more-panel">
            ${moreLinks}
          </div>
        </details>
      </div>
    </nav>
  </div>
  <p class="site-header__tagline">${TAGLINE}</p>
</header>`;
}
import type { DemoTab } from "./shared/demo-nav";
import { DATA_OVERVIEW_PATH } from "./shared/site-meta";

const PRIMARY_NAV: { id: DemoTab; href: string; label: string; title: string }[] = [
  { id: "data", href: DATA_OVERVIEW_PATH, label: "סקירה", title: "מצב המאגר וסטטיסטיקות" },
  { id: "catalog", href: "/catalog.html", label: "יישובים", title: "חיפוש ישוב ורשימת רחובות" },
  { id: "regions", href: "/regions.html", label: "מחוזות", title: "פירוט לפי מחוז" },
  { id: "streets", href: "/street.html", label: "שם רחוב", title: "כמה יישובים משתמשים באותו שם" },
  { id: "export", href: "/export.html", label: "ייצוא", title: "הורדת CSV או JSON" },
  { id: "changes", href: "/changes.html", label: "שינויים", title: "יומן עדכונים מהסנכרון" },
];

const BRAND_HREF = DATA_OVERVIEW_PATH;
const BRAND_LABEL = "מחוזות ערים ורחובות בישראל";
const TAGLINE = "נתוני יישובים ורחובות מסונכרנים מ-data.gov.il";

export function DemoNav({ active }: { active: DemoTab }) {
  return (
    <header className="site-header">
      <div className="site-header__lead">
        <a className="site-header__brand" href={BRAND_HREF}>
          {BRAND_LABEL}
        </a>
        <p className="site-header__tagline">{TAGLINE}</p>
      </div>
      <nav className="site-nav" aria-label="ניווט ראשי">
        <div className="site-nav__links site-nav__links--primary">
          {PRIMARY_NAV.map((tab) => (
            <a
              key={tab.href}
              href={tab.href}
              title={tab.title}
              className={`site-nav__link${active === tab.id ? " site-nav__link--active" : ""}`}
              aria-current={active === tab.id ? "page" : undefined}
            >
              {tab.label}
            </a>
          ))}
        </div>
      </nav>
    </header>
  );
}

export type { DemoTab };
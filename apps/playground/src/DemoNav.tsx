import type { DemoTab } from "./shared/demo-nav";

const DEMO_TABS: { id: DemoTab; href: string; label: string }[] = [
  { id: "react", href: "/", label: "React" },
  { id: "vanilla", href: "/vanilla.html", label: "Vanilla JS" },
];

const DATA_TABS: { id: DemoTab; href: string; label: string }[] = [
  { id: "data", href: "/data.html", label: "נתונים" },
  { id: "changes", href: "/changes.html", label: "שינויים" },
];

const BRAND_HREF = "/data.html";
const BRAND_LABEL = "כתובות בישראל";

function NavLink({ tab, active }: { tab: (typeof DEMO_TABS)[number]; active: DemoTab }) {
  const isActive = active === tab.id;
  return (
    <a
      href={tab.href}
      className={`site-nav__link${isActive ? " site-nav__link--active" : ""}`}
      aria-current={isActive ? "page" : undefined}
    >
      {tab.label}
    </a>
  );
}

function NavGroup({
  label,
  tabs,
  active,
}: {
  label: string;
  tabs: typeof DEMO_TABS;
  active: DemoTab;
}) {
  return (
    <div className="site-nav__group" role="group" aria-label={label}>
      <span className="site-nav__label">{label}</span>
      <div className="site-nav__links">
        {tabs.map((tab) => (
          <NavLink key={tab.id} tab={tab} active={active} />
        ))}
      </div>
    </div>
  );
}

export function DemoNav({ active }: { active: DemoTab }) {
  return (
    <header className="site-header">
      <a className="site-header__brand" href={BRAND_HREF}>
        {BRAND_LABEL}
      </a>
      <nav className="site-nav" aria-label="ניווט ראשי">
        <NavGroup label="הדגמות" tabs={DEMO_TABS} active={active} />
        <span className="site-nav__divider" aria-hidden="true" />
        <NavGroup label="מאגר" tabs={DATA_TABS} active={active} />
      </nav>
    </header>
  );
}

export type { DemoTab };
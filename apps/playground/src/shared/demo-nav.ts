export type DemoTab = "react" | "vanilla" | "data" | "changes";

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

function renderNavLink(tab: { id: DemoTab; href: string; label: string }, active: DemoTab): string {
  const isActive = active === tab.id;
  return `<a href="${tab.href}" class="site-nav__link${isActive ? " site-nav__link--active" : ""}"${isActive ? ' aria-current="page"' : ""}>${tab.label}</a>`;
}

function renderLinkGroup(
  label: string,
  tabs: { id: DemoTab; href: string; label: string }[],
  active: DemoTab,
): string {
  const links = tabs.map((tab) => renderNavLink(tab, active)).join("\n        ");
  return `<div class="site-nav__group" role="group" aria-label="${label}">
      <span class="site-nav__label">${label}</span>
      <div class="site-nav__links">
        ${links}
      </div>
    </div>`;
}

export function renderDemoNav(active: DemoTab): string {
  return `<header class="site-header">
  <a class="site-header__brand" href="${BRAND_HREF}">${BRAND_LABEL}</a>
  <nav class="site-nav" aria-label="ניווט ראשי">
    ${renderLinkGroup("הדגמות", DEMO_TABS, active)}
    <span class="site-nav__divider" aria-hidden="true"></span>
    ${renderLinkGroup("מאגר", DATA_TABS, active)}
  </nav>
</header>`;
}
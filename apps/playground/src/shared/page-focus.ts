/** Detail drill-down pages: scroll past the site header to breadcrumbs / content. */
export function isDataDetailPage(): boolean {
  const path = location.pathname.replace(/\/$/, "");
  const params = new URLSearchParams(location.search);
  if (path.endsWith("/city.html")) {
    const code = Number(params.get("code"));
    return Number.isFinite(code) && code > 0;
  }
  if (path.endsWith("/regions.html")) return Boolean(params.get("region")?.trim());
  if (path.endsWith("/street.html")) return Boolean(params.get("street")?.trim());
  return false;
}

/** Jump to `#id` after client-rendered HTML (native hash scroll runs too early). */
export function scrollToLocationHash(options?: { behavior?: ScrollBehavior }): void {
  const id = location.hash.replace(/^#/, "");
  if (!id) return;
  requestAnimationFrame(() => {
    document.getElementById(id)?.scrollIntoView({
      behavior: options?.behavior ?? "instant",
      block: "start",
    });
  });
}

export function focusDataPageContent(root: ParentNode = document): void {
  if (!isDataDetailPage()) return;
  if (location.hash) return;

  const target =
    root.querySelector<HTMLElement>(".page-stack .breadcrumb") ??
    root.querySelector<HTMLElement>(".page-stack");

  if (!target) return;

  requestAnimationFrame(() => {
    target.scrollIntoView({ block: "start" });
  });
}
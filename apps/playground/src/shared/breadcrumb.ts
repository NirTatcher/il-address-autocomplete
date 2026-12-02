export function renderBreadcrumb(
  items: { href?: string; label: string }[],
): string {
  const parts = items.map((item, index) => {
    const isLast = index === items.length - 1;
    if (item.href && !isLast) {
      return `<a href="${item.href}">${item.label}</a>`;
    }
    return `<span${isLast ? ' aria-current="page"' : ""}>${item.label}</span>`;
  });
  return `<nav class="breadcrumb" aria-label="מיקום בעמוד">${parts.join('<span class="breadcrumb__sep" aria-hidden="true">/</span>')}</nav>`;
}
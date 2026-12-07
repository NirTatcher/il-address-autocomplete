import { useEffect, useRef } from "react";
import { renderDemoNav, type DemoTab } from "./shared/demo-nav";
import { renderSiteFooter, type SiteFooterActive } from "./shared/site-footer";

export function SiteChromeNav({ active }: { active: DemoTab }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.innerHTML = renderDemoNav(active);
  }, [active]);
  return <div ref={ref} />;
}

export function SiteChromeFooter({ active }: { active?: SiteFooterActive }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.innerHTML = renderSiteFooter(active);
  }, [active]);
  return <div ref={ref} />;
}
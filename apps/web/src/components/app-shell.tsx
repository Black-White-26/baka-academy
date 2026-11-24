import Link from "next/link";
import type { ReactNode } from "react";
import { ServiceWorkerRegistrar } from "@/client/service-worker-registrar";
import { ThemeToggle } from "@/client/theme-toggle";
import { UserMenu } from "@/client/user-menu";

const NAV = [
  { label: "Today", href: "/" },
  { label: "Learn", href: null },
  { label: "Calendar", href: null },
  { label: "Practice", href: null },
  { label: "Progress", href: null },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <ServiceWorkerRegistrar />
      <header className="topbar">
        <Link className="brand" href="/">
          Baka English Academy
        </Link>
        <span className="topbar-actions">
          <ThemeToggle />
          <UserMenu />
        </span>
      </header>
      <nav aria-label="Main">
        <ul className="nav">
          {NAV.map((item) => (
            <li key={item.label}>
              {item.href ? (
                <Link href={item.href} aria-current={item.href === "/" ? "page" : undefined}>
                  {item.label}
                </Link>
              ) : (
                <span aria-disabled="true">{item.label} (soon)</span>
              )}
            </li>
          ))}
        </ul>
      </nav>
      <main id="main" className="main">
        {children}
      </main>
    </div>
  );
}

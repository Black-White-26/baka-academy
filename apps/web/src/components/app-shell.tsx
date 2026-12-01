import Link from "next/link";
import type { ReactNode } from "react";
import { MainNav } from "@/client/main-nav";
import { ServiceWorkerRegistrar } from "@/client/service-worker-registrar";
import { ThemeToggle } from "@/client/theme-toggle";
import { UserMenu } from "@/client/user-menu";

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
      <MainNav />
      <main id="main" className="main">
        {children}
      </main>
    </div>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { label: "Today", href: "/" },
  { label: "Learn", href: "/learn" },
  { label: "Mistakes", href: "/mistakes" },
  { label: "Calendar", href: null },
  { label: "Progress", href: null },
] as const;

export function MainNav() {
  const pathname = usePathname();
  const isCurrent = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  return (
    <nav aria-label="Main">
      <ul className="nav">
        {NAV.map((item) => (
          <li key={item.label}>
            {item.href ? (
              <Link href={item.href} aria-current={isCurrent(item.href) ? "page" : undefined}>
                {item.label}
              </Link>
            ) : (
              <span aria-disabled="true">{item.label} (soon)</span>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "./auth-client";

export function UserMenu() {
  const router = useRouter();
  const { data } = authClient.useSession();
  if (!data)
    return (
      <Link className="btn" href="/login" style={{ display: "inline-flex", alignItems: "center" }}>
        Sign in
      </Link>
    );
  return (
    <span className="usermenu">
      <Link href="/settings">Settings</Link>
      <button
        type="button"
        className="btn"
        onClick={async () => {
          await authClient.signOut();
          router.push("/login");
          router.refresh();
        }}
      >
        Sign out
      </button>
    </span>
  );
}

import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { profileRepo } from "./repos/profile-repo";
import { countUsers } from "./repos/user-repo";
import { getServices } from "./container";

export async function getCurrentSession() {
  return getServices().auth.api.getSession({ headers: await headers() });
}

/** Page guard: redirects to /login when signed out. The API routes enforce their own checks independently. */
export async function requireUser() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");
  const profile = await profileRepo(getServices().db, session.user.id).get();
  return { user: session.user, profile };
}

export async function getAuthState() {
  const s = getServices();
  const hasUsers = (await countUsers(s.db)) > 0;
  // The very first account is always allowed (owner setup, US-018).
  return { hasUsers, registrationOpen: s.registrationEnabled || !hasUsers };
}

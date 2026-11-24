import { redirect } from "next/navigation";
import { LoginForm } from "@/client/login-form";
import { getAuthState, getCurrentSession } from "@/server/page-session";

export const metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await getCurrentSession()) redirect("/");
  const state = await getAuthState();
  return <LoginForm hasUsers={state.hasUsers} registrationOpen={state.registrationOpen} />;
}

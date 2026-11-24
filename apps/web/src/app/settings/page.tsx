import { redirect } from "next/navigation";
import { RecoveryCodesPanel } from "@/client/recovery-codes-panel";
import { SettingsForm } from "@/client/settings-form";
import { requireUser } from "@/server/page-session";

export const metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const { profile } = await requireUser();
  if (!profile) redirect("/login");
  return (
    <>
      <h1>Settings</h1>
      <SettingsForm initial={profile} />
      <RecoveryCodesPanel />
    </>
  );
}

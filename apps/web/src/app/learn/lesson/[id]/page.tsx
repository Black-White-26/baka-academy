import { notFound } from "next/navigation";
import { LessonPlayer } from "@/client/lesson-player";
import { getLesson } from "@/server/learning";
import { getServices } from "@/server/container";
import { requireUser } from "@/server/page-session";

export const dynamic = "force-dynamic";

export default async function LessonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user } = await requireUser();
  const data = await getLesson(getServices(), user.id, id);
  if (!data) notFound();
  const resume = data.progress.status === "completed" ? 0 : data.progress.blocksDone;
  return <LessonPlayer lesson={data.lesson} startBlock={resume} />;
}

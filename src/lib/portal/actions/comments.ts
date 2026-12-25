"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { requireProjectView, requireUser } from "../access";
import { postComment } from "../client-ops";
import { db, schema } from "../db";
import { localeOf, str, uuid, type FormState } from "../form";

export async function addComment(_prev: FormState, form: FormData): Promise<FormState> {
  const locale = localeOf(form);
  const user = await requireUser(locale);
  const targetId = uuid(form, "targetId");

  let target: Parameters<typeof postComment>[1];
  if (str(form, "kind") === "task") {
    const [item] = await db.select().from(schema.task).where(eq(schema.task.id, targetId));
    if (!item) return { error: "generic" };
    target = { kind: "task", item };
  } else {
    const [item] = await db.select().from(schema.request).where(eq(schema.request.id, targetId));
    if (!item) return { error: "generic" };
    target = { kind: "request", item };
  }
  await requireProjectView(user, target.item.projectId);

  const [project] = await db.select().from(schema.project).where(eq(schema.project.id, target.item.projectId));
  const res = await postComment(user, target, project, form);
  if ("error" in res) return res;
  revalidatePath("/[locale]/portal", "layout");
  return { ok: "sent" };
}

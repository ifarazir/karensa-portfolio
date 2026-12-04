import "server-only";
import { db, schema } from "./db";
import type { EventKind, EventMeta } from "./db/schema";

export async function addEvent(e: {
  projectId: string;
  requestId?: string | null;
  taskId?: string | null;
  actorId: string;
  kind: EventKind;
  body?: string | null;
  meta?: EventMeta;
  internal?: boolean;
}) {
  const [row] = await db
    .insert(schema.event)
    .values({
      projectId: e.projectId,
      requestId: e.requestId ?? null,
      taskId: e.taskId ?? null,
      actorId: e.actorId,
      kind: e.kind,
      body: e.body ?? null,
      meta: e.meta ?? null,
      internal: e.internal ?? false,
    })
    .returning();
  return row;
}

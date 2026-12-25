"use server";

import { asLocale, requireProjectView, requireUser } from "../access";
import { UUID_RE } from "../form";
import { tidyDescription, titleFromDescription, type AiResult } from "../request-ai";

export type { AiResult };

async function guard(locale: string, projectId: string) {
  if (!UUID_RE.test(projectId)) throw new Error("invalid projectId");
  const user = await requireUser(asLocale(locale));
  await requireProjectView(user, projectId);
  return user.id;
}

/** A short title for a request, from its description and the project's own description. */
export async function suggestRequestTitle(input: {
  locale: string;
  projectId: string;
  type: string;
  description: string;
}): Promise<AiResult> {
  const userId = await guard(input.locale, input.projectId);
  return titleFromDescription({ userId, projectId: input.projectId, type: input.type, description: input.description });
}

/** Rewrites a description in clean, standard prose and keeps its meaning, structure and images. */
export async function rewriteRequestDescription(input: {
  locale: string;
  projectId: string;
  description: string;
}): Promise<AiResult> {
  const userId = await guard(input.locale, input.projectId);
  return tidyDescription({ userId, description: input.description });
}

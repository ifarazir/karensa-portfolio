"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { auth } from "../auth";
import { db, schema } from "../db";
import { localeOf, str, type FormState } from "../form";
import { findOpenInvitation } from "../invitations";

export async function acceptInvitation(_prev: FormState, form: FormData): Promise<FormState> {
  const locale = localeOf(form);
  const token = str(form, "token", 128);
  const name = str(form, "name", 120);
  const password = str(form, "password", 128);

  const inv = await findOpenInvitation(token);
  if (!inv) return { error: "inviteInvalid" };
  if (password.length < 8) return { error: "weak_password" };

  const [existing] = await db
    .select({ id: schema.user.id })
    .from(schema.user)
    .where(eq(schema.user.email, inv.email));
  if (existing) return { error: "inviteInvalid" };

  const ctx = await auth.$context;
  // createUser runs the user.create hooks in auth.ts, which apply the invitation's role and projects.
  const user = await ctx.internalAdapter.createUser(
    {
      email: inv.email,
      name: name || inv.name || inv.email.split("@")[0],
      emailVerified: true,
    },
    { method: "email-password" },
  );
  await ctx.internalAdapter.linkAccount({
    userId: user.id,
    providerId: "credential",
    accountId: user.id,
    password: await ctx.password.hash(password),
  });

  try {
    await auth.api.signInEmail({ body: { email: inv.email, password }, headers: await headers() });
  } catch {
    return { error: "generic" };
  }

  redirect(`/${locale}/portal`);
}

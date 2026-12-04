import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { APIError } from "better-auth/api";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db, schema } from "./db";
import { sendEmail, siteUrl } from "./email";

export function adminEmails(): string[] {
  return (process.env.PORTAL_ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

async function pendingInvitations(email: string) {
  return db
    .select()
    .from(schema.invitation)
    .where(
      and(
        eq(schema.invitation.email, email.toLowerCase()),
        isNull(schema.invitation.acceptedAt),
        isNull(schema.invitation.revokedAt),
        gt(schema.invitation.expiresAt, new Date()),
      ),
    )
    .orderBy(schema.invitation.createdAt);
}

const google =
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ? {
        google: {
          clientId: process.env.GOOGLE_CLIENT_ID,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          prompt: "select_account" as const,
        },
      }
    : undefined;

export const googleEnabled = Boolean(google);

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  user: {
    additionalFields: {
      role: { type: "string", input: false, defaultValue: "client" },
      active: { type: "boolean", input: false, defaultValue: true },
      locale: { type: "string", input: false, defaultValue: "fa" },
    },
  },
  emailAndPassword: {
    enabled: true,
    // Accounts are created only through invitations (see acceptInvitation).
    disableSignUp: true,
    minPasswordLength: 8,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, token }) => {
      const locale = (user as { locale?: string }).locale === "en" ? "en" : "fa";
      const url = siteUrl(`/${locale}/portal/reset-password?token=${token}`);
      const fa = locale === "fa";
      await sendEmail(user.email, fa ? "بازیابی رمز عبور پنل کارنسا" : "Reset your Karensa portal password", {
        locale,
        heading: fa ? "بازیابی رمز عبور" : "Reset your password",
        paragraphs: [
          fa
            ? `${user.name} عزیز، برای حساب شما در پنل مشتریان کارنسا درخواست تغییر رمز ثبت شده است. با دکمه‌ی زیر رمز تازه بگذارید.`
            : `Hi ${user.name}, someone asked to reset the password for your Karensa portal account. Use the button below to choose a new one.`,
        ],
        cta: { label: fa ? "گذاشتن رمز تازه" : "Choose a new password", url },
        footnote: fa
          ? "این لینک تا یک ساعت کار می‌کند. اگر این درخواست را شما نداده‌اید، این ایمیل را نادیده بگیرید."
          : "This link works for one hour. If you didn't ask for this, you can ignore this email.",
      });
    },
  },
  socialProviders: google,
  account: {
    accountLinking: {
      enabled: true,
      // An invited user who first set a password can later use Google with the same address.
      trustedProviders: ["google"],
    },
  },
  databaseHooks: {
    user: {
      create: {
        // Invite-only: a user row is created only for an invited email or a bootstrap admin.
        before: async (user) => {
          const email = user.email.toLowerCase();
          if (adminEmails().includes(email)) {
            return { data: { ...user, email, role: "admin" } };
          }
          const invites = await pendingInvitations(email);
          const inv = invites.at(-1);
          if (!inv) {
            throw new APIError("FORBIDDEN", { message: "not_invited", code: "NOT_INVITED" });
          }
          return {
            data: {
              ...user,
              email,
              name: user.name || inv.name || email.split("@")[0],
              role: inv.role,
              locale: inv.locale,
            },
          };
        },
        after: async (user) => {
          const invites = await pendingInvitations(user.email);
          if (invites.length === 0) return;
          const projectIds = [...new Set(invites.flatMap((i) => i.projectIds))];
          if (projectIds.length > 0) {
            await db
              .insert(schema.projectMember)
              .values(projectIds.map((projectId) => ({ projectId, userId: user.id })))
              .onConflictDoNothing();
          }
          await db
            .update(schema.invitation)
            .set({ acceptedAt: new Date() })
            .where(eq(schema.invitation.email, user.email.toLowerCase()));
        },
      },
    },
    session: {
      create: {
        // Deactivated users cannot sign in.
        before: async (session) => {
          const [u] = await db
            .select({ active: schema.user.active })
            .from(schema.user)
            .where(eq(schema.user.id, session.userId));
          if (!u?.active) {
            throw new APIError("FORBIDDEN", { message: "account_disabled", code: "ACCOUNT_DISABLED" });
          }
        },
      },
    },
  },
  plugins: [nextCookies()],
});

import {
  type AnyPgColumn,
  pgTable,
  text,
  timestamp,
  boolean,
  integer,
  bigint,
  jsonb,
  uuid,
  serial,
  primaryKey,
  index,
  uniqueIndex,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

/* ------------------------------------------------------------------ */
/* Better Auth tables. Field names follow Better Auth's core schema.   */
/* ------------------------------------------------------------------ */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  // admin: Karensa admin, staff: Karensa employee, client: customer representative
  role: text("role").$type<UserRole>().notNull().default("client"),
  active: boolean("active").notNull().default(true),
  locale: text("locale").$type<"fa" | "en">().notNull().default("fa"),
  // Private chat with the portal's Telegram bot, set by /start <token> (lib/portal/telegram-link.ts).
  telegramChatId: text("telegram_chat_id"),
  telegramUsername: text("telegram_username"),
  telegramLinkedAt: timestamp("telegram_linked_at"),
  // One-time token behind the t.me/<bot>?start=… link; cleared once used.
  telegramLinkToken: text("telegram_link_token").unique(),
  telegramLinkExpiresAt: timestamp("telegram_link_expires_at"),
  // Same for the Bale bot (lib/portal/bale-link.ts), via ble.ir/<bot>?start=….
  baleChatId: text("bale_chat_id"),
  baleUsername: text("bale_username"),
  baleLinkedAt: timestamp("bale_linked_at"),
  baleLinkToken: text("bale_link_token").unique(),
  baleLinkExpiresAt: timestamp("bale_link_expires_at"),
  // Email topics the user switched off on the account page (EMAIL_TOPICS). Empty: every email.
  emailOff: text("email_off").array().$type<EmailTopic[]>().notNull().default(sql`'{}'::text[]`),
  /**
   * Set on people who act through a connected platform (lib/portal/integrations/magnet.ts),
   * e.g. "magnet:12:5". They only put a name on what they send: inactive, no
   * account, no membership, so they can't sign in and get no notifications.
   */
  externalId: text("external_id").unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("account_user_idx").on(t.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

/* ------------------------------------------------------------------ */
/* Portal tables                                                       */
/* ------------------------------------------------------------------ */

export const USER_ROLES = ["admin", "staff", "client"] as const;
export type UserRole = (typeof USER_ROLES)[number];

/**
 * Kinds of notification email a user can turn off. Invitations and password
 * resets are not among them: those always go out.
 */
export const EMAIL_TOPICS = ["project", "request", "questions", "task", "assigned", "comment", "billing"] as const;
/** Topics only admins get (service renewals, low wallet balances). */
export const ADMIN_EMAIL_TOPICS: readonly EmailTopic[] = ["billing"];
export type EmailTopic = (typeof EMAIL_TOPICS)[number];

export const PROJECT_STATUSES = ["active", "paused", "archived"] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const REQUEST_TYPES = ["feature", "bug", "change", "question"] as const;
export type RequestType = (typeof REQUEST_TYPES)[number];

export const REQUEST_STATUSES = [
  "submitted",
  "in_review",
  "needs_info",
  "converted",
  "rejected",
  "withdrawn",
  /** Folded into another request (mergedIntoId); kept so its history stays readable. */
  "merged",
] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const TASK_STATUSES = [
  "todo",
  "in_progress",
  "ready_for_test",
  "done",
  "on_hold",
] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const PRIORITIES = ["low", "normal", "high", "urgent"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const QUESTION_KINDS = [
  "short",
  "long",
  "single",
  "multi",
  "yesno",
  "file",
] as const;
export type QuestionKind = (typeof QUESTION_KINDS)[number];

export type Question = {
  id: string;
  kind: QuestionKind;
  label: string;
  help?: string;
  options?: string[];
  required: boolean;
};

/** Answer per question id: text, chosen option(s), "yes"/"no", or attachment ids. */
export type Answers = Record<string, string | string[]>;

/**
 * A client company (e.g. one employer with several projects). Brands group
 * projects for the Karensa team; client representatives still see only the
 * projects they are members of. `notes` is internal to the team.
 */
export const brand = pgTable("brand", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  legalName: text("legal_name"),
  phone: text("phone"),
  email: text("email"),
  website: text("website"),
  address: text("address"),
  notes: text("notes"),
  /** Logo file under UPLOAD_DIR, served by /api/portal/brands/[id]/logo. */
  logoKey: text("logo_key"),
  logoType: text("logo_type"),
  /** The connected platform whose customers become projects of this brand, e.g. "magnet". */
  externalId: text("external_id").unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/**
 * The standing team of a brand fed by a connected platform: staff who are made
 * members of every project the platform creates in it.
 */
export const brandStaff = pgTable(
  "brand_staff",
  {
    brandId: uuid("brand_id")
      .notNull()
      .references(() => brand.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.brandId, t.userId] })],
);

export const project = pgTable("project", {
  id: uuid("id").primaryKey().defaultRandom(),
  brandId: uuid("brand_id").references(() => brand.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  description: text("description"),
  status: text("status").$type<ProjectStatus>().notNull().default("active"),
  /** Icon file under UPLOAD_DIR, served by /api/portal/projects/[id]/icon. */
  iconKey: text("icon_key"),
  iconType: text("icon_type"),
  /**
   * The Telegram group shared with the client, where the bot also posts the
   * project's client-visible notifications. Linked with a one-time
   * t.me/<bot>?startgroup=<token> link; see telegram-group.ts.
   */
  telegramGroupChatId: text("telegram_group_chat_id"),
  telegramGroupTitle: text("telegram_group_title"),
  telegramGroupLocale: text("telegram_group_locale").$type<"fa" | "en">(),
  telegramGroupLinkedAt: timestamp("telegram_group_linked_at"),
  telegramGroupLinkToken: text("telegram_group_link_token").unique(),
  telegramGroupLinkExpiresAt: timestamp("telegram_group_link_expires_at"),
  /** Language for the group a pending link will add; becomes telegramGroupLocale once used. */
  telegramGroupLinkLocale: text("telegram_group_link_locale").$type<"fa" | "en">(),
  /** Set on projects a connected platform created for one of its customers, e.g. "magnet:12". */
  externalId: text("external_id").unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/**
 * Who can see a project. A client member is a customer representative; a
 * staff member is a Karensa employee acting as Karensa's representative and
 * manages the project's requests and tasks. Admins see every project without
 * a membership row.
 */
export const projectMember = pgTable(
  "project_member",
  {
    projectId: uuid("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.projectId, t.userId] }),
    index("project_member_user_idx").on(t.userId),
  ],
);

export const invitation = pgTable(
  "invitation",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    name: text("name"),
    role: text("role").$type<UserRole>().notNull().default("client"),
    projectIds: jsonb("project_ids").$type<string[]>().notNull().default([]),
    token: text("token").notNull().unique(),
    locale: text("locale").$type<"fa" | "en">().notNull().default("fa"),
    invitedById: text("invited_by_id").references(() => user.id, {
      onDelete: "set null",
    }),
    expiresAt: timestamp("expires_at").notNull(),
    acceptedAt: timestamp("accepted_at"),
    revokedAt: timestamp("revoked_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("invitation_email_idx").on(t.email)],
);

export const request = pgTable(
  "request",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    number: serial("number").notNull(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    type: text("type").$type<RequestType>().notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    priority: text("priority").$type<Priority>().notNull().default("normal"),
    status: text("status").$type<RequestStatus>().notNull().default("submitted"),
    createdById: text("created_by_id").references(() => user.id, {
      onDelete: "set null",
    }),
    assigneeId: text("assignee_id").references(() => user.id, {
      onDelete: "set null",
    }),
    /** Set when status is "merged": the request this one was folded into. */
    mergedIntoId: uuid("merged_into_id").references((): AnyPgColumn => request.id, {
      onDelete: "set null",
    }),
    /** The sending form's id on a connected platform, so a retried submit can't file it twice. */
    externalId: text("external_id").unique(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("request_number_idx").on(t.number),
    index("request_project_idx").on(t.projectId),
    index("request_assignee_idx").on(t.assigneeId),
  ],
);

/**
 * One back-and-forth round on a request: the team sends a set of questions,
 * the client answers them. A request can have any number of rounds.
 */
export const requestRound = pgTable(
  "request_round",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    requestId: uuid("request_id")
      .notNull()
      .references(() => request.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    message: text("message"),
    questions: jsonb("questions").$type<Question[]>().notNull(),
    answers: jsonb("answers").$type<Answers>(),
    sentById: text("sent_by_id").references(() => user.id, {
      onDelete: "set null",
    }),
    sentAt: timestamp("sent_at").notNull().defaultNow(),
    answeredById: text("answered_by_id").references(() => user.id, {
      onDelete: "set null",
    }),
    answeredAt: timestamp("answered_at"),
  },
  (t) => [index("request_round_request_idx").on(t.requestId)],
);

export const task = pgTable(
  "task",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    number: serial("number").notNull(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    requestId: uuid("request_id").references(() => request.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    description: text("description"),
    status: text("status").$type<TaskStatus>().notNull().default("todo"),
    priority: text("priority").$type<Priority>().notNull().default("normal"),
    assigneeId: text("assignee_id").references(() => user.id, {
      onDelete: "set null",
    }),
    dueDate: timestamp("due_date"),
    createdById: text("created_by_id").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
    completedAt: timestamp("completed_at"),
  },
  (t) => [
    uniqueIndex("task_number_idx").on(t.number),
    index("task_project_idx").on(t.projectId),
    index("task_assignee_idx").on(t.assigneeId),
    index("task_request_idx").on(t.requestId),
  ],
);

export const EVENT_KINDS = [
  "created",
  "comment",
  "status",
  "assigned",
  "round_sent",
  "round_answered",
  "converted",
  /** A client accepted a task that was ready for test. */
  "approved",
  /** A client sent a task back from ready for test, with what to fix in the body (rich text). */
  "changes_requested",
  /** The team edited a request's fields; meta.changes holds before and after, the body the reason. */
  "edited",
  /** On the kept request: another request (meta.requestNumber) was merged into it. */
  "merged_in",
  /** On the folded request: it was merged into meta.requestId. */
  "merged",
] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

export const EDITABLE_REQUEST_FIELDS = ["title", "type", "priority", "description"] as const;
export type EditableRequestField = (typeof EDITABLE_REQUEST_FIELDS)[number];

/** One edited field. Values are stored raw: an enum key, a title, or description HTML. */
export type FieldChange = { field: EditableRequestField; from: string; to: string };

export type EventMeta = {
  changes?: FieldChange[];
  /** The other request of a merge. */
  requestId?: string;
  requestNumber?: number;
  requestTitle?: string;
  from?: string;
  to?: string;
  assigneeId?: string | null;
  roundId?: string;
  taskId?: string;
  taskNumber?: number;
};

/** Timeline of a request or a task: comments plus system events. */
export const event = pgTable(
  "event",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    requestId: uuid("request_id").references(() => request.id, {
      onDelete: "cascade",
    }),
    taskId: uuid("task_id").references(() => task.id, { onDelete: "cascade" }),
    actorId: text("actor_id").references(() => user.id, {
      onDelete: "set null",
    }),
    kind: text("kind").$type<EventKind>().notNull(),
    body: text("body"),
    meta: jsonb("meta").$type<EventMeta>(),
    // Internal events are visible to admins and staff only.
    internal: boolean("internal").notNull().default(false),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("event_request_idx").on(t.requestId),
    index("event_task_idx").on(t.taskId),
  ],
);

/**
 * A browser that turned on web push for a user (account page). One user can
 * have many: a phone, a laptop, a second browser. The endpoint is unique per
 * browser profile, so signing in as someone else there moves it to them.
 */
export const pushSubscription = pgTable(
  "push_subscription",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    endpoint: text("endpoint").notNull().unique(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    /** "Chrome · macOS", from the user agent when it subscribed. */
    label: text("label").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    lastSuccessAt: timestamp("last_success_at"),
  },
  (t) => [index("push_subscription_user_idx").on(t.userId)],
);

/**
 * "Sign in with Telegram": the login page opens the bot with `token`, the
 * bot asks the linked user to confirm, and the page (which holds the secret
 * behind `secretHash`) then gets a session. Short-lived; see telegram-login.ts.
 */
export const telegramLogin = pgTable("telegram_login", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** In the t.me deep link. */
  token: text("token").notNull().unique(),
  /** sha256 of the secret only the browser that started it knows. */
  secretHash: text("secret_hash").notNull().unique(),
  /** Shown on the page and in the bot so the person can match them. */
  code: text("code").notNull(),
  /** pending → waiting (bot asked) → approved → used, or denied / unknown (chat not linked). */
  status: text("status").notNull().default("pending"),
  userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
  chatId: text("chat_id"),
  device: text("device").notNull(),
  locale: text("locale").notNull().default("fa"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  expiresAt: timestamp("expires_at").notNull(),
});

/** Files stored on the server disk under UPLOAD_DIR. */
export const attachment = pgTable(
  "attachment",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    requestId: uuid("request_id").references(() => request.id, {
      onDelete: "cascade",
    }),
    taskId: uuid("task_id").references(() => task.id, { onDelete: "cascade" }),
    eventId: uuid("event_id").references(() => event.id, {
      onDelete: "cascade",
    }),
    roundId: uuid("round_id").references(() => requestRound.id, {
      onDelete: "cascade",
    }),
    uploadedById: text("uploaded_by_id").references(() => user.id, {
      onDelete: "set null",
    }),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    size: integer("size").notNull(),
    storageKey: text("storage_key").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("attachment_request_idx").on(t.requestId),
    index("attachment_task_idx").on(t.taskId),
    index("attachment_event_idx").on(t.eventId),
    index("attachment_round_idx").on(t.roundId),
  ],
);

export const RESOURCE_KINDS = ["repo", "site", "design", "docs", "access", "file", "other"] as const;
export type ResourceKind = (typeof RESOURCE_KINDS)[number];

/**
 * A link or file people keep coming back to: a git repository, the live or
 * staging site, a design file, docs, brand assets. It belongs to one project,
 * or to one brand and then shows on every project of that brand. Internal
 * resources are for the team only.
 */
export const resource = pgTable(
  "resource",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id").references(() => project.id, { onDelete: "cascade" }),
    brandId: uuid("brand_id").references(() => brand.id, { onDelete: "cascade" }),
    kind: text("kind").$type<ResourceKind>().notNull(),
    title: text("title").notNull(),
    url: text("url"),
    /** What it is to the project, e.g. "Backend" for a repo or "Staging" for a site. */
    label: text("label"),
    note: text("note"),
    /** An uploaded file under UPLOAD_DIR/resources, served by /api/portal/resources/[id]/file. */
    fileKey: text("file_key"),
    fileName: text("file_name"),
    fileType: text("file_type"),
    fileSize: integer("file_size"),
    internal: boolean("internal").notNull().default(false),
    /**
     * A 1Password item (kind "access"). Only its ids are kept here, never a
     * secret: people get a short-lived 1Password share link made on request.
     */
    opVaultId: text("op_vault_id"),
    opItemId: text("op_item_id"),
    opCategory: text("op_category"),
    /** Who last asked for a share link, and when. */
    opSharedAt: timestamp("op_shared_at"),
    opSharedById: text("op_shared_by_id").references(() => user.id, { onDelete: "set null" }),
    createdById: text("created_by_id").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("resource_project_idx").on(t.projectId),
    index("resource_brand_idx").on(t.brandId),
    check("resource_owner_check", sql`(${t.projectId} is null) <> (${t.brandId} is null)`),
  ],
);

export const SERVICE_KINDS = ["host", "domain", "ssl", "server", "email", "license", "other"] as const;
export type ServiceKind = (typeof SERVICE_KINDS)[number];

/**
 * Something a brand pays for that runs out on a date: hosting, a domain, an
 * SSL certificate. Admins get a reminder 30, 7 and 1 day before it expires
 * and on the day; `remindedAt` is the lead (in days) of the last reminder
 * sent, so each one goes out once. Changing the date starts over.
 *
 * A service read from a connected account (`walletId`, e.g. ParsPack's domains
 * and hosts) is kept in step with it on every read: its dates follow renewals,
 * `unpaid` says the renewal invoice is open, and it goes when the account
 * stops listing it. `sourceId` is its id on that account.
 */
export const brandService = pgTable(
  "brand_service",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    brandId: uuid("brand_id")
      .notNull()
      .references(() => brand.id, { onDelete: "cascade" }),
    kind: text("kind").$type<ServiceKind>().notNull(),
    title: text("title").notNull(),
    /** The company it's bought from, and a link to it (its panel or the plan's page). */
    provider: text("provider"),
    url: text("url"),
    startsAt: timestamp("starts_at"),
    expiresAt: timestamp("expires_at").notNull(),
    note: text("note"),
    remindedAt: integer("reminded_at"),
    walletId: uuid("wallet_id").references((): AnyPgColumn => brandWallet.id, { onDelete: "cascade" }),
    sourceId: text("source_id"),
    unpaid: boolean("unpaid").notNull().default(false),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("brand_service_brand_idx").on(t.brandId),
    index("brand_service_expires_idx").on(t.expiresAt),
    uniqueIndex("brand_service_source_idx").on(t.walletId, t.sourceId),
  ],
);

export const WALLET_PROVIDERS = ["kavenegar", "arvan", "ehrazino", "liara", "parspack"] as const;
export type WalletProvider = (typeof WALLET_PROVIDERS)[number];

/**
 * A brand's account on a service with a prepaid wallet. The portal reads its
 * balance with the account's API key (kept encrypted, see secrets.ts) and
 * warns admins when it drops below `minBalance`. Amounts are in Toman.
 */
export const brandWallet = pgTable(
  "brand_wallet",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    brandId: uuid("brand_id")
      .notNull()
      .references(() => brand.id, { onDelete: "cascade" }),
    provider: text("provider").$type<WalletProvider>().notNull(),
    label: text("label"),
    /** The API key, AES-GCM encrypted with SECRETS_KEY. Never sent to the browser. */
    secret: text("secret").notNull(),
    /** Last four characters of the key, to tell keys apart in the panel. */
    secretHint: text("secret_hint"),
    /** Liara team id, for a team account. */
    accountId: text("account_id"),
    minBalance: bigint("min_balance", { mode: "number" }),
    /** What the account spends a day, as the admin put it. Keeps the balance above MIN_DAYS of it. */
    dailyCost: bigint("daily_cost", { mode: "number" }),
    /**
     * A balance the admin read off the service's panel, and when, for a service
     * whose API gives none (ParsPack). Counted down by `dailyCost` from `manualAt`.
     */
    manualBalance: bigint("manual_balance", { mode: "number" }),
    manualAt: timestamp("manual_at"),
    balance: bigint("balance", { mode: "number" }),
    /** `balance` is worked out from `manualBalance`, not read from the service. */
    balanceEstimated: boolean("balance_estimated").notNull().default(false),
    checkedAt: timestamp("checked_at"),
    /** Why the last read failed (an error code), or null. */
    error: text("error"),
    /** When admins were last warned that it is low; cleared once it is topped up. */
    alertedAt: timestamp("alerted_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("brand_wallet_brand_idx").on(t.brandId)],
);

export type User = typeof user.$inferSelect;
export type Project = typeof project.$inferSelect;
export type Request = typeof request.$inferSelect;
export type RequestRound = typeof requestRound.$inferSelect;
export type Task = typeof task.$inferSelect;
export type Event = typeof event.$inferSelect;
export type Attachment = typeof attachment.$inferSelect;
export type Invitation = typeof invitation.$inferSelect;
export type Brand = typeof brand.$inferSelect;
export type PushSubscription = typeof pushSubscription.$inferSelect;
export type TelegramLogin = typeof telegramLogin.$inferSelect;
export type Resource = typeof resource.$inferSelect;
export type BrandService = typeof brandService.$inferSelect;
export type BrandWallet = typeof brandWallet.$inferSelect;

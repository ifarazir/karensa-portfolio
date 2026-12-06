ALTER TABLE "project" ADD COLUMN "telegram_group_chat_id" text;--> statement-breakpoint
ALTER TABLE "project" ADD COLUMN "telegram_group_title" text;--> statement-breakpoint
ALTER TABLE "project" ADD COLUMN "telegram_group_locale" text;--> statement-breakpoint
ALTER TABLE "project" ADD COLUMN "telegram_group_linked_at" timestamp;--> statement-breakpoint
ALTER TABLE "project" ADD COLUMN "telegram_group_link_token" text;--> statement-breakpoint
ALTER TABLE "project" ADD COLUMN "telegram_group_link_expires_at" timestamp;--> statement-breakpoint
ALTER TABLE "project" ADD CONSTRAINT "project_telegram_group_link_token_unique" UNIQUE("telegram_group_link_token");
ALTER TABLE "user" ADD COLUMN "telegram_chat_id" text;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "telegram_username" text;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "telegram_linked_at" timestamp;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "telegram_link_token" text;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "telegram_link_expires_at" timestamp;--> statement-breakpoint
ALTER TABLE "user" ADD CONSTRAINT "user_telegram_link_token_unique" UNIQUE("telegram_link_token");
ALTER TABLE "user" ADD COLUMN "bale_chat_id" text;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "bale_username" text;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "bale_linked_at" timestamp;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "bale_link_token" text;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "bale_link_expires_at" timestamp;--> statement-breakpoint
ALTER TABLE "user" ADD CONSTRAINT "user_bale_link_token_unique" UNIQUE("bale_link_token");
ALTER TABLE "brand_wallet" ADD COLUMN "daily_cost" bigint;--> statement-breakpoint
ALTER TABLE "brand_wallet" ADD COLUMN "manual_balance" bigint;--> statement-breakpoint
ALTER TABLE "brand_wallet" ADD COLUMN "manual_at" timestamp;--> statement-breakpoint
ALTER TABLE "brand_wallet" ADD COLUMN "balance_estimated" boolean DEFAULT false NOT NULL;
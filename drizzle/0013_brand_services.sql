CREATE TABLE "brand_service" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"brand_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"provider" text,
	"url" text,
	"starts_at" timestamp,
	"expires_at" timestamp NOT NULL,
	"note" text,
	"reminded_at" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "brand_wallet" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"brand_id" uuid NOT NULL,
	"provider" text NOT NULL,
	"label" text,
	"secret" text NOT NULL,
	"secret_hint" text,
	"account_id" text,
	"min_balance" bigint,
	"balance" bigint,
	"checked_at" timestamp,
	"error" text,
	"alerted_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "brand_service" ADD CONSTRAINT "brand_service_brand_id_brand_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brand"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "brand_wallet" ADD CONSTRAINT "brand_wallet_brand_id_brand_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brand"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "brand_service_brand_idx" ON "brand_service" USING btree ("brand_id");--> statement-breakpoint
CREATE INDEX "brand_service_expires_idx" ON "brand_service" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "brand_wallet_brand_idx" ON "brand_wallet" USING btree ("brand_id");
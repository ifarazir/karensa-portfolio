ALTER TABLE "brand_service" ADD COLUMN "wallet_id" uuid;--> statement-breakpoint
ALTER TABLE "brand_service" ADD COLUMN "source_id" text;--> statement-breakpoint
ALTER TABLE "brand_service" ADD COLUMN "unpaid" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "brand_service" ADD CONSTRAINT "brand_service_wallet_id_brand_wallet_id_fk" FOREIGN KEY ("wallet_id") REFERENCES "public"."brand_wallet"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "brand_service_source_idx" ON "brand_service" USING btree ("wallet_id","source_id");
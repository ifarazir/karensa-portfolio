ALTER TABLE "resource" ADD COLUMN "op_vault_id" text;--> statement-breakpoint
ALTER TABLE "resource" ADD COLUMN "op_item_id" text;--> statement-breakpoint
ALTER TABLE "resource" ADD COLUMN "op_category" text;--> statement-breakpoint
ALTER TABLE "resource" ADD COLUMN "op_shared_at" timestamp;--> statement-breakpoint
ALTER TABLE "resource" ADD COLUMN "op_shared_by_id" text;--> statement-breakpoint
ALTER TABLE "resource" ADD CONSTRAINT "resource_op_shared_by_id_user_id_fk" FOREIGN KEY ("op_shared_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
CREATE TABLE "resource" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid,
	"brand_id" uuid,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"url" text,
	"label" text,
	"note" text,
	"file_key" text,
	"file_name" text,
	"file_type" text,
	"file_size" integer,
	"internal" boolean DEFAULT false NOT NULL,
	"created_by_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "resource_owner_check" CHECK (("resource"."project_id" is null) <> ("resource"."brand_id" is null))
);
--> statement-breakpoint
ALTER TABLE "resource" ADD CONSTRAINT "resource_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resource" ADD CONSTRAINT "resource_brand_id_brand_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brand"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resource" ADD CONSTRAINT "resource_created_by_id_user_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "resource_project_idx" ON "resource" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "resource_brand_idx" ON "resource" USING btree ("brand_id");
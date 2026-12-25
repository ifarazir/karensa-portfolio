CREATE TABLE "brand_staff" (
	"brand_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "brand_staff_brand_id_user_id_pk" PRIMARY KEY("brand_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "brand" ADD COLUMN "external_id" text;--> statement-breakpoint
ALTER TABLE "project" ADD COLUMN "external_id" text;--> statement-breakpoint
ALTER TABLE "request" ADD COLUMN "external_id" text;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "external_id" text;--> statement-breakpoint
ALTER TABLE "brand_staff" ADD CONSTRAINT "brand_staff_brand_id_brand_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brand"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "brand_staff" ADD CONSTRAINT "brand_staff_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "brand" ADD CONSTRAINT "brand_external_id_unique" UNIQUE("external_id");--> statement-breakpoint
ALTER TABLE "project" ADD CONSTRAINT "project_external_id_unique" UNIQUE("external_id");--> statement-breakpoint
ALTER TABLE "request" ADD CONSTRAINT "request_external_id_unique" UNIQUE("external_id");--> statement-breakpoint
ALTER TABLE "user" ADD CONSTRAINT "user_external_id_unique" UNIQUE("external_id");
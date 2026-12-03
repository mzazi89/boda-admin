CREATE TYPE "public"."quote_status" AS ENUM('PENDING', 'ACCEPTED', 'DECLINED', 'WITHDRAWN', 'EXPIRED');--> statement-breakpoint
CREATE TABLE "booking_quotes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"booking_id" uuid NOT NULL,
	"rider_id" uuid NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"note" text,
	"status" "quote_status" DEFAULT 'PENDING' NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"responded_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "platform_settings" ALTER COLUMN "commission_value" SET DEFAULT '1';--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "agreed_fare" numeric(12, 2);--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "quote_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "platform_settings" ADD COLUMN "support_whatsapp" varchar(20);--> statement-breakpoint
ALTER TABLE "platform_settings" ADD COLUMN "max_outstanding_commission" numeric(12, 2) DEFAULT '200' NOT NULL;--> statement-breakpoint
ALTER TABLE "rider_wallets" ADD COLUMN "outstanding_commission" numeric(12, 2) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "booking_quotes" ADD CONSTRAINT "booking_quotes_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking_quotes" ADD CONSTRAINT "booking_quotes_rider_id_users_id_fk" FOREIGN KEY ("rider_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "booking_quotes_booking_rider_unique" ON "booking_quotes" USING btree ("booking_id","rider_id");--> statement-breakpoint
CREATE INDEX "booking_quotes_booking_idx" ON "booking_quotes" USING btree ("booking_id","status");--> statement-breakpoint
CREATE INDEX "booking_quotes_rider_idx" ON "booking_quotes" USING btree ("rider_id","status");
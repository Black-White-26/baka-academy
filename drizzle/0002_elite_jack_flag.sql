CREATE TABLE "exercise_attempt" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"exercise_id" text NOT NULL,
	"lesson_id" text NOT NULL,
	"content_version" text NOT NULL,
	"skill" text NOT NULL,
	"level" text NOT NULL,
	"correct" boolean NOT NULL,
	"score" real NOT NULL,
	"error_type" text,
	"response" jsonb NOT NULL,
	"time_ms" integer,
	"client_event_id" text NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "exercise_attempt_user_event_uq" UNIQUE("user_id","client_event_id")
);
--> statement-breakpoint
CREATE TABLE "lesson_progress" (
	"user_id" text NOT NULL,
	"lesson_id" text NOT NULL,
	"status" text NOT NULL,
	"blocks_done" integer NOT NULL,
	"content_version" text NOT NULL,
	"completed_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lesson_progress_user_id_lesson_id_pk" PRIMARY KEY("user_id","lesson_id")
);
--> statement-breakpoint
ALTER TABLE "exercise_attempt" ADD CONSTRAINT "exercise_attempt_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson_progress" ADD CONSTRAINT "lesson_progress_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "exercise_attempt_user_time_idx" ON "exercise_attempt" USING btree ("user_id","occurred_at");--> statement-breakpoint
CREATE INDEX "exercise_attempt_user_exercise_idx" ON "exercise_attempt" USING btree ("user_id","exercise_id");
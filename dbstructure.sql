CREATE SCHEMA IF NOT EXISTS "public";

CREATE TABLE IF NOT EXISTS "attendees" (
    "id" serial PRIMARY KEY,
    "meeting_id" integer UNIQUE,
    "user_id" integer UNIQUE,
    "external_name" varchar(100),
    "external_id" varchar(100),
    CONSTRAINT "unique_meeting_user" UNIQUE("meeting_id","user_id")
);

CREATE TABLE IF NOT EXISTS "meetings" (
    "id" serial PRIMARY KEY,
    "title" varchar(200) NOT NULL,
    "agenda" text,
    "created_by" integer,
    "team_id" integer,
    "meeting_date" date,
    "meeting_time" time
);

CREATE TABLE IF NOT EXISTS "minutes" (
    "id" serial PRIMARY KEY,
    "meeting_id" integer UNIQUE,
    "transcript_text" text,
    "summary_text" text
);

CREATE TABLE IF NOT EXISTS "tasks" (
    "id" serial PRIMARY KEY,
    "meeting_id" integer,
    "assigned_by" integer,
    "assigned_to" integer,
    "task_description" text,
    "status" varchar(50)
);

CREATE TABLE IF NOT EXISTS "teams" (
    "id" serial PRIMARY KEY,
    "team_name" varchar(100) NOT NULL
);

CREATE TABLE IF NOT EXISTS "users" (
    "id" serial PRIMARY KEY,
    "username" varchar(100) NOT NULL,
    "email" varchar(150) NOT NULL UNIQUE,
    "password_hash" text NOT NULL,
    "role" varchar(50),
    "team_id" integer,
    "created_at" timestamp DEFAULT CURRENT_TIMESTAMP
);

-- Indexes
CREATE UNIQUE INDEX IF NOT EXISTS "attendees_pkey" ON "attendees" ("id");
CREATE INDEX IF NOT EXISTS "idx_attendees_meeting_id" ON "attendees" ("meeting_id");
CREATE INDEX IF NOT EXISTS "idx_attendees_user_id" ON "attendees" ("user_id");
CREATE UNIQUE INDEX IF NOT EXISTS "unique_meeting_user" ON "attendees" ("meeting_id","user_id");

CREATE INDEX IF NOT EXISTS "idx_meetings_created_by" ON "meetings" ("created_by");
CREATE INDEX IF NOT EXISTS "idx_meetings_team_id" ON "meetings" ("team_id");
CREATE UNIQUE INDEX IF NOT EXISTS "meetings_pkey" ON "meetings" ("id");

CREATE UNIQUE INDEX IF NOT EXISTS "minutes_meeting_id_key" ON "minutes" ("meeting_id");
CREATE UNIQUE INDEX IF NOT EXISTS "minutes_pkey" ON "minutes" ("id");

CREATE INDEX IF NOT EXISTS "idx_tasks_assigned_to" ON "tasks" ("assigned_to");
CREATE INDEX IF NOT EXISTS "idx_tasks_meeting_id" ON "tasks" ("meeting_id");
CREATE UNIQUE INDEX IF NOT EXISTS "tasks_pkey" ON "tasks" ("id");

CREATE UNIQUE INDEX IF NOT EXISTS "teams_pkey" ON "teams" ("id");

CREATE INDEX IF NOT EXISTS "idx_users_team_id" ON "users" ("team_id");
CREATE UNIQUE INDEX IF NOT EXISTS "users_email_key" ON "users" ("email");
CREATE UNIQUE INDEX IF NOT EXISTS "users_pkey" ON "users" ("id");

-- Foreign keys (PostgreSQL 13+ supports IF NOT EXISTS)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'attendees_meeting_id_fkey'
    ) THEN
        ALTER TABLE "attendees" ADD CONSTRAINT "attendees_meeting_id_fkey" 
            FOREIGN KEY ("meeting_id") REFERENCES "meetings"("id") ON DELETE CASCADE;
    END IF;
    
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'attendees_user_id_fkey'
    ) THEN
        ALTER TABLE "attendees" ADD CONSTRAINT "attendees_user_id_fkey" 
            FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;
    END IF;
    
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'meetings_created_by_fkey'
    ) THEN
        ALTER TABLE "meetings" ADD CONSTRAINT "meetings_created_by_fkey" 
            FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE CASCADE;
    END IF;
    
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'meetings_team_id_fkey'
    ) THEN
        ALTER TABLE "meetings" ADD CONSTRAINT "meetings_team_id_fkey" 
            FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE CASCADE;
    END IF;
    
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'minutes_meeting_id_fkey'
    ) THEN
        ALTER TABLE "minutes" ADD CONSTRAINT "minutes_meeting_id_fkey" 
            FOREIGN KEY ("meeting_id") REFERENCES "meetings"("id") ON DELETE CASCADE;
    END IF;
    
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'tasks_meeting_id_fkey'
    ) THEN
        ALTER TABLE "tasks" ADD CONSTRAINT "tasks_meeting_id_fkey" 
            FOREIGN KEY ("meeting_id") REFERENCES "meetings"("id") ON DELETE CASCADE;
    END IF;
    
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'tasks_assigned_by_fkey'
    ) THEN
        ALTER TABLE "tasks" ADD CONSTRAINT "tasks_assigned_by_fkey" 
            FOREIGN KEY ("assigned_by") REFERENCES "users"("id");
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'tasks_assigned_to_fkey'
    ) THEN
        ALTER TABLE "tasks" ADD CONSTRAINT "tasks_assigned_to_fkey" 
            FOREIGN KEY ("assigned_to") REFERENCES "users"("id");
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'users_team_id_fkey'
    ) THEN
        ALTER TABLE "users" ADD CONSTRAINT "users_team_id_fkey" 
            FOREIGN KEY ("team_id") REFERENCES "teams"("id");
    END IF;
END $$;
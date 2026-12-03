CREATE TABLE infl_members (
  subject TEXT PRIMARY KEY NOT NULL,
  provider TEXT NOT NULL,
  display_name TEXT NOT NULL,
  joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_login_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  admin_note TEXT NOT NULL DEFAULT '' CHECK(length(admin_note) <= 300),
  note_version INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE INDEX infl_members_login ON infl_members(last_login_at DESC, subject);

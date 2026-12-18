-- Additive: preserve existing creator/business records and referral constraints.
CREATE TABLE infl_place_profiles (
  subject TEXT PRIMARY KEY NOT NULL REFERENCES infl_member_profiles(subject),
  nickname TEXT NOT NULL CHECK(length(nickname) BETWEEN 1 AND 20),
  profile_url TEXT NOT NULL DEFAULT '' CHECK(length(profile_url)<=2048),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TRIGGER infl_place_creator_only BEFORE INSERT ON infl_place_profiles
WHEN NOT EXISTS (SELECT 1 FROM infl_member_profiles p WHERE p.subject=NEW.subject AND p.role='creator' AND p.status='active')
BEGIN SELECT RAISE(ABORT,'Active creator required'); END;

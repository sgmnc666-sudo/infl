CREATE TABLE infl_member_profiles (
  subject TEXT PRIMARY KEY NOT NULL REFERENCES infl_members(subject),
  role TEXT NOT NULL CHECK(role IN ('creator','business')),
  status TEXT NOT NULL CHECK(status IN ('active','pending','approved','rejected')),
  name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 100),
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  region TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  instagram TEXT NOT NULL DEFAULT '',
  blog TEXT NOT NULL DEFAULT '',
  business_number TEXT,
  certificate_type TEXT,
  certificate_base64 TEXT,
  rejection_reason TEXT NOT NULL DEFAULT '' CHECK(length(rejection_reason)<=300),
  revision INTEGER NOT NULL DEFAULT 0,
  reviewed_by TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ((role='creator' AND status='active' AND business_number IS NULL AND certificate_base64 IS NULL
          AND (length(instagram)>0 OR length(blog)>0))
    OR (role='business' AND status IN ('pending','approved','rejected')
          AND business_number IS NOT NULL AND length(business_number)=10
          AND ((status='pending' AND certificate_type IS NOT NULL AND certificate_type IN ('image/jpeg','image/png')
            AND certificate_base64 IS NOT NULL AND length(certificate_base64) BETWEEN 1 AND 1048576)
            OR (status IN ('approved','rejected') AND certificate_type IS NULL AND certificate_base64 IS NULL))))
);
--> statement-breakpoint
CREATE UNIQUE INDEX infl_business_number_active ON infl_member_profiles(business_number)
  WHERE role='business' AND status IN ('pending','approved');
--> statement-breakpoint
CREATE INDEX infl_business_review ON infl_member_profiles(role,status,updated_at,subject);

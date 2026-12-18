BEGIN;
CREATE TABLE IF NOT EXISTS infl_campaign_details (
  campaign_id text PRIMARY KEY REFERENCES infl_campaigns(id),
  owner_subject text NOT NULL CHECK (length(owner_subject)>0),
  review_status text NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending','approved','rejected')),
  revision integer NOT NULL DEFAULT 0 CHECK (revision>=0),
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 100),
  area text NOT NULL CHECK (length(area) BETWEEN 1 AND 100),
  region text NOT NULL CHECK (length(region) BETWEEN 1 AND 100),
  address text NOT NULL CHECK (length(address) BETWEEN 1 AND 200),
  hours text NOT NULL CHECK (length(hours) BETWEEN 1 AND 200),
  category text NOT NULL CHECK (category IN ('맛집','카페·디저트','술집·바','뷰티','라이프')),
  channel text NOT NULL CHECK (channel IN ('인스타그램','블로그')),
  benefit text NOT NULL CHECK (length(benefit) BETWEEN 1 AND 300),
  description text NOT NULL CHECK (length(description) BETWEEN 1 AND 2000),
  mission text NOT NULL CHECK (length(mission) BETWEEN 1 AND 2000),
  image_type text NOT NULL CHECK (image_type IN ('image/jpeg','image/png')),
  image_base64 text NOT NULL CHECK (length(image_base64) BETWEEN 1 AND 699052),
  starts_at timestamptz NOT NULL,
  selection_at timestamptz NOT NULL,
  visit_starts_at timestamptz NOT NULL,
  visit_ends_at timestamptz NOT NULL,
  review_due_at timestamptz NOT NULL,
  review_reason text NOT NULL DEFAULT '' CHECK (length(review_reason)<=300),
  reviewed_by text,
  reviewed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (starts_at < selection_at AND selection_at <= visit_starts_at
    AND visit_starts_at < visit_ends_at AND visit_ends_at <= review_due_at),
  CHECK ((review_status='pending' AND reviewed_by IS NULL AND reviewed_at IS NULL)
      OR (review_status IN ('approved','rejected') AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS infl_campaign_details_owner ON infl_campaign_details(owner_subject, updated_at DESC);
CREATE INDEX IF NOT EXISTS infl_campaign_details_review ON infl_campaign_details(review_status, created_at);
COMMIT;

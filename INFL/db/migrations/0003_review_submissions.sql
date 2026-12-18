BEGIN;
ALTER TABLE infl_applications ADD COLUMN IF NOT EXISTS review_revision integer NOT NULL DEFAULT 0 CHECK(review_revision>=0);
ALTER TABLE infl_applications ADD COLUMN IF NOT EXISTS review_resubmit_due_at timestamptz;
CREATE TABLE infl_review_submissions (
  application_id uuid NOT NULL REFERENCES infl_applications(id),
  revision integer NOT NULL CHECK (revision>0),
  submitted_by text NOT NULL,
  channel text NOT NULL CHECK(channel IN ('인스타그램','블로그','기존')),
  post_url text NOT NULL CHECK(length(post_url) BETWEEN 1 AND 2048),
  post_key text,
  image_type text,
  image_base64 text,
  image_sha256 text,
  mission_confirmed boolean NOT NULL DEFAULT false,
  disclosure_confirmed boolean NOT NULL DEFAULT false,
  public_confirmed boolean NOT NULL DEFAULT false,
  legacy boolean NOT NULL DEFAULT false,
  state text NOT NULL CHECK(state IN ('pending','approved','revision')),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  decided_by text,
  decided_at timestamptz,
  decision_note text CHECK(decision_note IS NULL OR length(decision_note)<=300),
  duplicate_ack boolean NOT NULL DEFAULT false,
  PRIMARY KEY(application_id,revision),
  CHECK ((image_type IS NULL AND image_base64 IS NULL AND image_sha256 IS NULL)
      OR (image_type IS NOT NULL AND image_type IN ('image/jpeg','image/png') AND image_base64 IS NOT NULL
          AND length(image_base64) BETWEEN 1 AND 699052 AND image_sha256 IS NOT NULL AND image_sha256 ~ '^[0-9a-f]{64}$')),
  CHECK (legacy OR (channel IN ('인스타그램','블로그') AND post_key IS NOT NULL
    AND mission_confirmed AND disclosure_confirmed AND public_confirmed AND (channel<>'인스타그램' OR image_sha256 IS NOT NULL))),
  CHECK(legacy OR (state='pending' AND decided_by IS NULL AND decided_at IS NULL)
      OR (state IN ('approved','revision') AND decided_by IS NOT NULL AND decided_at IS NOT NULL))
);
CREATE INDEX infl_review_post_key ON infl_review_submissions(post_key) WHERE post_key IS NOT NULL;
CREATE INDEX infl_review_image_hash ON infl_review_submissions(image_sha256) WHERE image_sha256 IS NOT NULL;
CREATE INDEX infl_review_pending ON infl_review_submissions(state,submitted_at);
-- Preserve existing URLs and statuses without claiming that historical checklists or dates were verified.
INSERT INTO infl_review_submissions(application_id,revision,submitted_by,channel,post_url,legacy,state,decision_note,submitted_at)
SELECT a.id,1,a.subject,COALESCE(d.channel,'기존'),a.review_url,true,
  CASE a.status WHEN 'complete' THEN 'approved' WHEN 'revision' THEN 'revision' ELSE 'pending' END,
  left(a.review_note,300),a.created_at
FROM infl_applications a LEFT JOIN infl_campaign_details d ON d.campaign_id=a.campaign_id
WHERE a.status IN ('submitted','complete','revision') AND a.review_url IS NOT NULL AND length(a.review_url) BETWEEN 1 AND 2048;
UPDATE infl_applications a SET review_revision=1
  WHERE EXISTS(SELECT 1 FROM infl_review_submissions r WHERE r.application_id=a.id AND r.revision=1);
COMMIT;

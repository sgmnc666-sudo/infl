BEGIN;
CREATE TABLE IF NOT EXISTS infl_campaigns (
  id text PRIMARY KEY,
  capacity integer NOT NULL CHECK (capacity > 0),
  closes_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS infl_operators (
  subject text NOT NULL,
  campaign_id text NOT NULL REFERENCES infl_campaigns(id),
  PRIMARY KEY(subject, campaign_id)
);
CREATE TABLE IF NOT EXISTS infl_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id text NOT NULL REFERENCES infl_campaigns(id),
  subject text NOT NULL,
  nickname text NOT NULL,
  channel_url text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','selected','requested','confirmed','visited','submitted','revision','complete')),
  visit_at timestamptz,
  review_url text,
  review_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(campaign_id,subject)
);
CREATE INDEX IF NOT EXISTS infl_applications_subject ON infl_applications(subject, created_at DESC);
CREATE OR REPLACE FUNCTION infl_select(p_operator text, p_app uuid) RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE
  v_campaign text;
  v_capacity integer;
BEGIN
  SELECT a.campaign_id INTO v_campaign FROM infl_applications a
    JOIN infl_operators o ON o.campaign_id = a.campaign_id AND o.subject=p_operator
    WHERE a.id=p_app AND a.status='pending';
  IF NOT FOUND THEN RETURN false; END IF;
  SELECT capacity INTO v_capacity FROM infl_campaigns WHERE id=v_campaign FOR UPDATE;
  IF (SELECT count(*) FROM infl_applications WHERE campaign_id=v_campaign AND status<>'pending') >= v_capacity THEN RETURN false; END IF;
  UPDATE infl_applications SET status='selected' WHERE id=p_app AND status='pending'
    AND EXISTS (SELECT 1 FROM infl_operators WHERE subject=p_operator AND campaign_id=v_campaign);
  RETURN FOUND;
END;
$$;
COMMIT;

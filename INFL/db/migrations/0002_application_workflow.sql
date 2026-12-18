BEGIN;
ALTER TABLE infl_applications ADD COLUMN IF NOT EXISTS motivation text;
ALTER TABLE infl_applications ADD COLUMN IF NOT EXISTS content_plan text;
ALTER TABLE infl_applications ADD COLUMN IF NOT EXISTS visit_preferences timestamptz[] NOT NULL DEFAULT '{}';
ALTER TABLE infl_applications ADD COLUMN IF NOT EXISTS companions integer NOT NULL DEFAULT 0;
ALTER TABLE infl_applications ADD COLUMN IF NOT EXISTS visit_note text;
ALTER TABLE infl_applications ADD COLUMN IF NOT EXISTS selected_at timestamptz;
ALTER TABLE infl_campaigns ADD COLUMN IF NOT EXISTS selection_finalized_at timestamptz;

ALTER TABLE infl_applications DROP CONSTRAINT IF EXISTS infl_applications_status_check;
ALTER TABLE infl_applications ADD CONSTRAINT infl_applications_status_check
  CHECK (status IN ('pending','selected','requested','confirmed','visited','submitted','revision','complete','not_selected','cancelled'));
ALTER TABLE infl_applications ADD CONSTRAINT infl_application_motivation_check CHECK (motivation IS NULL OR length(motivation) BETWEEN 50 AND 300);
ALTER TABLE infl_applications ADD CONSTRAINT infl_application_plan_check CHECK (content_plan IS NULL OR length(content_plan) BETWEEN 50 AND 500);
ALTER TABLE infl_applications ADD CONSTRAINT infl_application_preferences_check CHECK (cardinality(visit_preferences) BETWEEN 0 AND 3);
ALTER TABLE infl_applications ADD CONSTRAINT infl_application_companions_check CHECK (companions BETWEEN 0 AND 3);
ALTER TABLE infl_applications ADD CONSTRAINT infl_application_visit_note_check CHECK (visit_note IS NULL OR length(visit_note)<=300);

-- Serialize all selections and finalization on the same campaign row.
CREATE OR REPLACE FUNCTION infl_select(p_operator text, p_app uuid) RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE
  v_campaign text;
  v_capacity integer;
  v_ready boolean;
BEGIN
  SELECT a.campaign_id INTO v_campaign FROM infl_applications a
    JOIN infl_operators o ON o.campaign_id=a.campaign_id AND o.subject=p_operator
    WHERE a.id=p_app AND a.status='pending';
  IF NOT FOUND THEN RETURN false; END IF;
  SELECT c.capacity,
    c.closes_at<=now() AND c.selection_finalized_at IS NULL AND
    (d.campaign_id IS NULL OR (d.review_status='approved' AND d.selection_at<=now() AND d.visit_ends_at>now()))
    INTO v_capacity,v_ready
    FROM infl_campaigns c LEFT JOIN infl_campaign_details d ON d.campaign_id=c.id
    WHERE c.id=v_campaign FOR UPDATE OF c;
  IF NOT FOUND OR NOT COALESCE(v_ready,false) THEN RETURN false; END IF;
  IF (SELECT count(*) FROM infl_applications WHERE campaign_id=v_campaign
      AND status IN ('selected','requested','confirmed','visited','submitted','revision','complete'))>=v_capacity THEN RETURN false; END IF;
  UPDATE infl_applications SET status='selected',selected_at=now() WHERE id=p_app AND status='pending'
    AND EXISTS (SELECT 1 FROM infl_operators WHERE subject=p_operator AND campaign_id=v_campaign);
  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION infl_finalize_selection(p_operator text,p_campaign text) RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE v_ready boolean;
BEGIN
  SELECT c.closes_at<=now() AND c.selection_finalized_at IS NULL AND
    (d.campaign_id IS NULL OR (d.review_status='approved' AND d.selection_at<=now()))
    INTO v_ready FROM infl_campaigns c LEFT JOIN infl_campaign_details d ON d.campaign_id=c.id
    WHERE c.id=p_campaign AND EXISTS (SELECT 1 FROM infl_operators o WHERE o.campaign_id=c.id AND o.subject=p_operator)
    FOR UPDATE OF c;
  IF NOT FOUND OR NOT COALESCE(v_ready,false) THEN RETURN false; END IF;
  UPDATE infl_campaigns SET selection_finalized_at=now() WHERE id=p_campaign;
  UPDATE infl_applications SET status='not_selected' WHERE campaign_id=p_campaign AND status='pending';
  RETURN true;
END;
$$;
COMMIT;

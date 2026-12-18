BEGIN;
-- A first approval is recorded for every creator, even if no reward is eligible.
CREATE TABLE infl_first_review_approval (
  invitee_subject text PRIMARY KEY CHECK(length(invitee_subject)>0),
  application_id uuid NOT NULL UNIQUE REFERENCES infl_applications(id),
  referrer_subject text,
  eligible boolean NOT NULL DEFAULT false,
  approved_at timestamptz NOT NULL DEFAULT now(),
  CHECK(referrer_subject IS NULL OR referrer_subject<>invitee_subject),
  UNIQUE(invitee_subject,application_id,referrer_subject),
  CHECK(NOT eligible OR referrer_subject IS NOT NULL)
);
CREATE INDEX infl_first_review_referrer ON infl_first_review_approval(referrer_subject);
-- Historical approvals prevent retroactive reward or second-first approval.
INSERT INTO infl_first_review_approval(invitee_subject,application_id,eligible,approved_at)
SELECT DISTINCT ON(a.subject) a.subject,a.id,false,COALESCE(r.decided_at,a.created_at)
FROM infl_applications a LEFT JOIN infl_review_submissions r ON r.application_id=a.id AND r.revision=a.review_revision
WHERE a.status='complete' ORDER BY a.subject,COALESCE(r.decided_at,a.created_at),a.id
ON CONFLICT DO NOTHING;

CREATE TABLE infl_point_ledger (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_subject text NOT NULL CHECK(length(owner_subject)>0),
  kind text NOT NULL CHECK(kind IN ('referral_reward','referral_reversal')),
  amount integer NOT NULL,
  event_key text NOT NULL UNIQUE,
  invitee_subject text NOT NULL REFERENCES infl_first_review_approval(invitee_subject),
  application_id uuid NOT NULL REFERENCES infl_applications(id),
  related_entry bigint REFERENCES infl_point_ledger(id),
  reason text NOT NULL CHECK(length(reason) BETWEEN 1 AND 300),
  actor_subject text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY(invitee_subject,application_id,owner_subject) REFERENCES infl_first_review_approval(invitee_subject,application_id,referrer_subject),
  CHECK(owner_subject<>invitee_subject),
  CHECK((kind='referral_reward' AND amount=5000 AND related_entry IS NULL)
     OR (kind='referral_reversal' AND amount=-5000 AND related_entry IS NOT NULL))
);
CREATE UNIQUE INDEX infl_referral_reward_once ON infl_point_ledger(invitee_subject) WHERE kind='referral_reward';
CREATE UNIQUE INDEX infl_referral_reversal_once ON infl_point_ledger(related_entry) WHERE kind='referral_reversal';
CREATE INDEX infl_point_owner_history ON infl_point_ledger(owner_subject,id DESC);
-- Append-only at application level and DB trigger level.
CREATE OR REPLACE FUNCTION infl_no_ledger_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Point ledger is append-only'; END;
$$;
CREATE TRIGGER infl_ledger_immutable BEFORE UPDATE OR DELETE ON infl_point_ledger FOR EACH ROW EXECUTE FUNCTION infl_no_ledger_mutation();
COMMIT;

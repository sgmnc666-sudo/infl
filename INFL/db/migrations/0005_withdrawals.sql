BEGIN;
-- Run while all point writes are paused; wallet backfill and trigger installation are atomic.
LOCK TABLE infl_point_ledger IN ACCESS EXCLUSIVE MODE;
CREATE TABLE infl_bank_accounts (
  owner_subject text PRIMARY KEY,
  bank_name text NOT NULL CHECK(length(bank_name) BETWEEN 1 AND 40),
  account_last4 text NOT NULL CHECK(account_last4 ~ '^[0-9]{4}$'),
  holder_mask text NOT NULL CHECK(length(holder_mask) BETWEEN 1 AND 40),
  encrypted_account text NOT NULL CHECK(length(encrypted_account) BETWEEN 1 AND 2048),
  revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE infl_withdrawals (
  id uuid PRIMARY KEY,
  owner_subject text NOT NULL,
  amount integer NOT NULL CHECK(amount>=50000),
  bank_name text NOT NULL,
  account_last4 text NOT NULL CHECK(account_last4 ~ '^[0-9]{4}$'),
  holder_mask text NOT NULL,
  encrypted_account text NOT NULL CHECK(length(encrypted_account) BETWEEN 1 AND 2048),
  status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','paid','rejected')),
  revision integer NOT NULL DEFAULT 0 CHECK(revision>=0),
  approved_by text,
  approved_at timestamptz,
  resolved_by text,
  resolved_at timestamptz,
  rejection_reason text CHECK(rejection_reason IS NULL OR length(rejection_reason) BETWEEN 1 AND 300),
  transfer_reference text UNIQUE CHECK(transfer_reference IS NULL OR length(transfer_reference) BETWEEN 1 AND 120),
  paid_amount_krw integer CHECK(paid_amount_krw>0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((status='pending' AND approved_by IS NULL AND approved_at IS NULL AND resolved_by IS NULL AND resolved_at IS NULL)
    OR (status='approved' AND approved_by IS NOT NULL AND approved_at IS NOT NULL AND resolved_by IS NULL AND resolved_at IS NULL)
    OR (status='paid' AND approved_by IS NOT NULL AND approved_at IS NOT NULL AND resolved_by IS NOT NULL AND resolved_by=approved_by AND resolved_at IS NOT NULL
        AND transfer_reference IS NOT NULL AND paid_amount_krw IS NOT NULL)
    OR (status='rejected' AND resolved_by IS NOT NULL AND resolved_at IS NOT NULL AND rejection_reason IS NOT NULL)),
  CHECK(status='paid' OR (transfer_reference IS NULL AND paid_amount_krw IS NULL))
);
CREATE UNIQUE INDEX infl_withdrawal_outstanding ON infl_withdrawals(owner_subject) WHERE status IN ('pending','approved');
CREATE INDEX infl_withdrawal_status ON infl_withdrawals(status,created_at);
CREATE INDEX infl_withdrawal_owner ON infl_withdrawals(owner_subject,created_at DESC);
CREATE TABLE infl_withdrawal_access_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  withdrawal_id uuid NOT NULL REFERENCES infl_withdrawals(id),
  actor_subject text NOT NULL,
  accessed_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE infl_point_ledger ALTER COLUMN invitee_subject DROP NOT NULL;
ALTER TABLE infl_point_ledger ALTER COLUMN application_id DROP NOT NULL;
ALTER TABLE infl_point_ledger ADD COLUMN withdrawal_id uuid REFERENCES infl_withdrawals(id);
-- Original checks were auto-named by PostgreSQL; replace the two checks that restrict referral-only kinds.
DO $$
DECLARE k record;
BEGIN
  FOR k IN SELECT conname FROM pg_constraint WHERE conrelid='infl_point_ledger'::regclass AND contype='c'
    AND pg_get_constraintdef(oid) LIKE '%referral_reward%'
  LOOP EXECUTE format('ALTER TABLE infl_point_ledger DROP CONSTRAINT %I',k.conname); END LOOP;
END;
$$;
ALTER TABLE infl_point_ledger ADD CONSTRAINT infl_ledger_event_kind_check CHECK(
  (kind='referral_reward' AND amount=5000 AND related_entry IS NULL AND invitee_subject IS NOT NULL AND application_id IS NOT NULL AND withdrawal_id IS NULL)
  OR (kind='referral_reversal' AND amount=-5000 AND related_entry IS NOT NULL AND invitee_subject IS NOT NULL AND application_id IS NOT NULL AND withdrawal_id IS NULL)
  OR (kind='withdrawal_debit' AND amount<=-50000 AND related_entry IS NULL AND invitee_subject IS NULL AND application_id IS NULL AND withdrawal_id IS NOT NULL)
  OR (kind='withdrawal_refund' AND amount>=50000 AND related_entry IS NOT NULL AND invitee_subject IS NULL AND application_id IS NULL AND withdrawal_id IS NOT NULL)
);
CREATE UNIQUE INDEX infl_withdrawal_debit_once ON infl_point_ledger(withdrawal_id) WHERE kind='withdrawal_debit';
CREATE UNIQUE INDEX infl_withdrawal_refund_once ON infl_point_ledger(withdrawal_id) WHERE kind='withdrawal_refund';

CREATE TABLE infl_point_wallets(owner_subject text PRIMARY KEY,balance bigint NOT NULL DEFAULT 0);
INSERT INTO infl_point_wallets(owner_subject,balance) SELECT owner_subject,sum(amount) FROM infl_point_ledger GROUP BY owner_subject;
CREATE OR REPLACE FUNCTION infl_post_wallet() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE updated_balance bigint; req infl_withdrawals%ROWTYPE;
BEGIN
  IF NEW.kind IN ('withdrawal_debit','withdrawal_refund') THEN
    SELECT * INTO req FROM infl_withdrawals WHERE id=NEW.withdrawal_id;
    IF NOT FOUND OR req.owner_subject<>NEW.owner_subject OR abs(NEW.amount::bigint)<>req.amount OR
       (NEW.kind='withdrawal_debit' AND req.status<>'pending') OR (NEW.kind='withdrawal_refund' AND req.status<>'rejected')
      THEN RAISE EXCEPTION 'Invalid withdrawal ledger relationship'; END IF;
    IF NEW.kind='withdrawal_refund' AND NOT EXISTS(
      SELECT 1 FROM infl_point_ledger d WHERE d.id=NEW.related_entry AND d.withdrawal_id=NEW.withdrawal_id AND d.kind='withdrawal_debit' AND d.amount=-NEW.amount
    ) THEN RAISE EXCEPTION 'Invalid withdrawal refund'; END IF;
  END IF;
  INSERT INTO infl_point_wallets(owner_subject,balance) VALUES(NEW.owner_subject,0) ON CONFLICT DO NOTHING;
  -- UPDATE takes a row lock and rechecks the balance after concurrent writers commit.
  UPDATE infl_point_wallets SET balance=balance+NEW.amount
    WHERE owner_subject=NEW.owner_subject AND (NEW.kind<>'withdrawal_debit' OR balance>=-NEW.amount::bigint)
    RETURNING balance INTO updated_balance;
  IF NOT FOUND THEN RAISE EXCEPTION 'Insufficient available points'; END IF;
  IF NEW.kind='referral_reversal' AND updated_balance<0 AND EXISTS(
    SELECT 1 FROM infl_withdrawals w WHERE w.owner_subject=NEW.owner_subject AND w.status IN ('pending','approved')
  ) THEN RAISE EXCEPTION 'Resolve outstanding withdrawal before reversal'; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER infl_point_wallet_post AFTER INSERT ON infl_point_ledger FOR EACH ROW EXECUTE FUNCTION infl_post_wallet();
CREATE OR REPLACE FUNCTION infl_withdrawal_snapshot_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (OLD.id,OLD.owner_subject,OLD.amount,OLD.bank_name,OLD.account_last4,OLD.holder_mask,OLD.encrypted_account,OLD.created_at)
    IS DISTINCT FROM (NEW.id,NEW.owner_subject,NEW.amount,NEW.bank_name,NEW.account_last4,NEW.holder_mask,NEW.encrypted_account,NEW.created_at)
    THEN RAISE EXCEPTION 'Withdrawal snapshot is immutable'; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER infl_withdrawal_snapshot_guard BEFORE UPDATE ON infl_withdrawals FOR EACH ROW EXECUTE FUNCTION infl_withdrawal_snapshot_immutable();

CREATE OR REPLACE FUNCTION infl_request_withdrawal(p_id uuid,p_owner text,p_amount integer,p_account_revision integer)
RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE acc infl_bank_accounts%ROWTYPE; request_id uuid;
BEGIN
  IF p_amount<50000 THEN RETURN false; END IF;
  SELECT * INTO acc FROM infl_bank_accounts WHERE owner_subject=p_owner AND revision=p_account_revision FOR SHARE;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO infl_withdrawals(id,owner_subject,amount,bank_name,account_last4,holder_mask,encrypted_account)
    VALUES(p_id,p_owner,p_amount,acc.bank_name,acc.account_last4,acc.holder_mask,acc.encrypted_account)
    ON CONFLICT DO NOTHING RETURNING id INTO request_id;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO infl_point_ledger(owner_subject,kind,amount,event_key,withdrawal_id,reason,actor_subject)
    VALUES(p_owner,'withdrawal_debit',-p_amount,'withdrawal:'||p_id::text,p_id,'출금 신청 차감',p_owner);
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION infl_decide_withdrawal(p_id uuid,p_revision integer,p_actor text,p_action text,p_note text,p_reference text,p_paid integer,p_confirm boolean)
RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE req infl_withdrawals%ROWTYPE; available bigint; debit_id bigint;
BEGIN
  SELECT * INTO req FROM infl_withdrawals WHERE id=p_id AND revision=p_revision FOR UPDATE;
  IF NOT FOUND OR p_confirm IS DISTINCT FROM true OR length(p_actor)=0 OR p_actor IS NULL THEN RETURN false; END IF;
  IF p_action='approve' AND req.status='pending' THEN
    SELECT balance INTO available FROM infl_point_wallets WHERE owner_subject=req.owner_subject FOR UPDATE;
    IF NOT FOUND OR available<0 THEN RETURN false; END IF;
    UPDATE infl_withdrawals SET status='approved',approved_by=p_actor,approved_at=now(),revision=revision+1 WHERE id=p_id;
  ELSIF p_action='paid' AND req.status='approved' AND req.approved_by=p_actor AND p_paid>0 AND length(p_reference) BETWEEN 1 AND 120 THEN
    -- The administrator records an externally completed transfer; no bank call occurs.
    UPDATE infl_withdrawals SET status='paid',resolved_by=p_actor,resolved_at=now(),transfer_reference=p_reference,paid_amount_krw=p_paid,revision=revision+1 WHERE id=p_id;
  ELSIF p_action='reject' AND (req.status='pending' OR (req.status='approved' AND req.approved_by=p_actor)) AND length(p_note) BETWEEN 1 AND 300 THEN
    SELECT id INTO debit_id FROM infl_point_ledger WHERE withdrawal_id=p_id AND kind='withdrawal_debit';
    IF NOT FOUND THEN RETURN false; END IF;
    UPDATE infl_withdrawals SET status='rejected',resolved_by=p_actor,resolved_at=now(),rejection_reason=p_note,revision=revision+1 WHERE id=p_id;
    INSERT INTO infl_point_ledger(owner_subject,kind,amount,event_key,withdrawal_id,related_entry,reason,actor_subject)
      VALUES(req.owner_subject,'withdrawal_refund',req.amount,'withdrawal-refund:'||p_id::text,p_id,debit_id,'출금 반려 복구',p_actor);
  ELSE RETURN false;
  END IF;
  RETURN true;
END;
$$;
COMMIT;

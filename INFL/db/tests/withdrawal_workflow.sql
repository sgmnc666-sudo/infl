-- Isolated PostgreSQL database only. Apply migrations through 0005 first.
-- Fixture uses synthetic accounts and rolls back. It does not transfer money.
BEGIN;
DO $$
DECLARE cid text := 'test-withdraw-'||gen_random_uuid()::text;
  owner text := 'owner-'||cid; inviter text; app uuid; reward bigint;
  rid uuid := gen_random_uuid(); rid2 uuid := gen_random_uuid(); bal bigint;
BEGIN
  INSERT INTO infl_campaigns(id,capacity,closes_at) VALUES(cid,20,now()-interval '1 day');
  FOR i IN 1..10 LOOP
    inviter:='invitee-'||i||'-'||cid;
    INSERT INTO infl_applications(campaign_id,subject,nickname,channel_url,status)
      VALUES(cid,inviter,'test','https://instagram.com/test/','complete') RETURNING id INTO app;
    INSERT INTO infl_first_review_approval(invitee_subject,application_id,referrer_subject,eligible) VALUES(inviter,app,owner,true);
    INSERT INTO infl_point_ledger(owner_subject,kind,amount,event_key,invitee_subject,application_id,reason,actor_subject)
      VALUES(owner,'referral_reward',5000,'referral:'||inviter,inviter,app,'test','test-admin') RETURNING id INTO reward;
  END LOOP;
  SELECT balance INTO bal FROM infl_point_wallets WHERE owner_subject=owner;
  IF bal<>50000 THEN RAISE EXCEPTION 'wallet backfill or posting failed'; END IF;
  INSERT INTO infl_bank_accounts(owner_subject,bank_name,account_last4,holder_mask,encrypted_account)
    VALUES(owner,'test bank','1234','T*','synthetic fixture only');
  IF infl_request_withdrawal(rid,owner,49999,1) OR infl_request_withdrawal(rid,owner,50000,2) THEN RAISE EXCEPTION 'invalid minimum/account revision'; END IF;
  BEGIN
    PERFORM infl_request_withdrawal(rid,owner,50001,1);
    RAISE EXCEPTION 'overdraw allowed' USING ERRCODE='XX000';
  EXCEPTION WHEN raise_exception THEN NULL;
  END;
  IF EXISTS(SELECT 1 FROM infl_withdrawals WHERE id=rid) THEN RAISE EXCEPTION 'failed request persisted'; END IF;
  IF NOT infl_request_withdrawal(rid,owner,50000,1) THEN RAISE EXCEPTION 'request failed'; END IF;
  IF infl_request_withdrawal(rid,owner,50000,1) OR infl_request_withdrawal(rid2,owner,50000,1) THEN RAISE EXCEPTION 'duplicate request'; END IF;
  SELECT balance INTO bal FROM infl_point_wallets WHERE owner_subject=owner;
  IF bal<>0 THEN RAISE EXCEPTION 'debit not posted'; END IF;
  BEGIN
    INSERT INTO infl_point_ledger(owner_subject,kind,amount,event_key,invitee_subject,application_id,related_entry,reason,actor_subject)
      VALUES(owner,'referral_reversal',-5000,'reverse:'||reward,inviter,app,reward,'test reversal','test-admin');
    RAISE EXCEPTION 'underfunded pending withdrawal reversal allowed' USING ERRCODE='XX000';
  EXCEPTION WHEN raise_exception THEN NULL;
  END;
  IF NOT infl_decide_withdrawal(rid,0,'test-admin','reject','test no transfer',NULL,NULL,true) THEN RAISE EXCEPTION 'rejection failed'; END IF;
  IF infl_decide_withdrawal(rid,0,'test-admin','reject','repeat',NULL,NULL,true) THEN RAISE EXCEPTION 'repeat refund'; END IF;
  SELECT balance INTO bal FROM infl_point_wallets WHERE owner_subject=owner;
  IF bal<>50000 THEN RAISE EXCEPTION 'refund not posted'; END IF;
  IF NOT infl_request_withdrawal(rid2,owner,50000,1) THEN RAISE EXCEPTION 'second request failed'; END IF;
  IF NOT infl_decide_withdrawal(rid2,0,'test-admin','approve','',NULL,NULL,true) THEN RAISE EXCEPTION 'approval failed'; END IF;
  IF infl_decide_withdrawal(rid2,1,'other-admin','paid','','other',50000,true) THEN RAISE EXCEPTION 'other admin settled'; END IF;
  IF NOT infl_decide_withdrawal(rid2,1,'test-admin','paid','','test-ref-'||cid,50000,true) THEN RAISE EXCEPTION 'paid recording failed'; END IF;
  IF infl_decide_withdrawal(rid2,2,'test-admin','reject','post paid',NULL,NULL,true) THEN RAISE EXCEPTION 'paid withdrawal refunded'; END IF;
  SELECT balance INTO bal FROM infl_point_wallets WHERE owner_subject=owner;
  IF bal<>0 THEN RAISE EXCEPTION 'paid double debit'; END IF;
END;
$$;
ROLLBACK;

-- Isolated PostgreSQL test database only, after 0004 migration. Rollback at end.
BEGIN;
DO $$
DECLARE cid text := 'test-points-'||gen_random_uuid()::text;
  invited text := 'invitee-'||cid; inviter text := 'inviter-'||cid;
  a uuid; b uuid; reward bigint; balance bigint;
BEGIN
  INSERT INTO infl_campaigns(id,capacity,closes_at) VALUES(cid,5,now()-interval '1 day');
  INSERT INTO infl_applications(campaign_id,subject,nickname,channel_url,status)
    VALUES(cid,invited,'A','https://instagram.com/a/','complete') RETURNING id INTO a;
  INSERT INTO infl_first_review_approval(invitee_subject,application_id,referrer_subject,eligible)
    VALUES(invited,a,inviter,true);
  INSERT INTO infl_point_ledger(owner_subject,kind,amount,event_key,invitee_subject,application_id,reason,actor_subject)
    VALUES(inviter,'referral_reward',5000,'referral:'||invited,invited,a,'test reward','test-admin') RETURNING id INTO reward;
  BEGIN
    INSERT INTO infl_point_ledger(owner_subject,kind,amount,event_key,invitee_subject,application_id,reason,actor_subject)
      VALUES(inviter,'referral_reward',5000,'another:'||invited,invited,a,'duplicate','test-admin');
    RAISE EXCEPTION 'duplicate reward accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  INSERT INTO infl_point_ledger(owner_subject,kind,amount,event_key,invitee_subject,application_id,related_entry,reason,actor_subject)
    VALUES(inviter,'referral_reversal',-5000,'reverse:'||reward::text,invited,a,reward,'test reversal','test-admin');
  BEGIN
    INSERT INTO infl_point_ledger(owner_subject,kind,amount,event_key,invitee_subject,application_id,related_entry,reason,actor_subject)
      VALUES(inviter,'referral_reversal',-5000,'second-reverse:'||reward::text,invited,a,reward,'duplicate','test-admin');
    RAISE EXCEPTION 'duplicate reversal accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  SELECT sum(amount) INTO balance FROM infl_point_ledger WHERE owner_subject=inviter;
  IF balance<>0 THEN RAISE EXCEPTION 'unexpected balance'; END IF;
  BEGIN
    UPDATE infl_point_ledger SET reason='altered' WHERE id=reward;
    RAISE EXCEPTION 'expected immutable ledger error' USING ERRCODE='XX000';
  EXCEPTION WHEN raise_exception THEN NULL;
  END;
END;
$$;
ROLLBACK;

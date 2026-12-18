-- Regression fixture for an isolated PostgreSQL DB after migrations 0001..0003.
-- Run with psql -v ON_ERROR_STOP=1; transaction rolls back.
BEGIN;
DO $$
DECLARE cid text := 'test-reviews-'||gen_random_uuid()::text;
  a uuid; b uuid; count_matches integer;
BEGIN
  INSERT INTO infl_campaigns(id,capacity,closes_at) VALUES(cid,5,now()-interval '1 day');
  INSERT INTO infl_applications(campaign_id,subject,nickname,channel_url,status,review_revision)
    VALUES(cid,'test-a','A','https://instagram.com/a/','submitted',1) RETURNING id INTO a;
  INSERT INTO infl_applications(campaign_id,subject,nickname,channel_url,status,review_revision)
    VALUES(cid,'test-b','B','https://instagram.com/b/','submitted',1) RETURNING id INTO b;
  BEGIN
    INSERT INTO infl_review_submissions(application_id,revision,submitted_by,channel,post_url,post_key,
      mission_confirmed,disclosure_confirmed,public_confirmed,state)
    VALUES(a,1,'test-a','인스타그램','https://instagram.com/p/abc/','instagram:abc',true,true,true,'pending');
    RAISE EXCEPTION 'Instagram without screenshot accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  INSERT INTO infl_review_submissions(application_id,revision,submitted_by,channel,post_url,post_key,image_type,image_base64,image_sha256,
    mission_confirmed,disclosure_confirmed,public_confirmed,state)
    VALUES(a,1,'test-a','인스타그램','https://instagram.com/p/abc/','instagram:abc','image/png','dGVzdA==',repeat('a',64),true,true,true,'pending'),
    (b,1,'test-b','인스타그램','https://instagram.com/reel/abc/','instagram:abc','image/png','dGVzdA==',repeat('a',64),true,true,true,'pending');
  SELECT count(*) INTO count_matches FROM infl_review_submissions r WHERE r.application_id=a AND EXISTS(
    SELECT 1 FROM infl_review_submissions x WHERE x.application_id<>r.application_id AND
    (x.post_key=r.post_key OR x.image_sha256=r.image_sha256));
  IF count_matches<>1 THEN RAISE EXCEPTION 'cross-application duplicate not detected'; END IF;
  BEGIN
    UPDATE infl_review_submissions SET state='approved' WHERE application_id=a;
    RAISE EXCEPTION 'approval without reviewer accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  UPDATE infl_review_submissions SET state='revision',decided_by='test-admin',decided_at=now(),decision_note='test reason' WHERE application_id=a;
  INSERT INTO infl_review_submissions(application_id,revision,submitted_by,channel,post_url,post_key,image_type,image_base64,image_sha256,
    mission_confirmed,disclosure_confirmed,public_confirmed,state)
    VALUES(a,2,'test-a','인스타그램','https://instagram.com/p/new/','instagram:new','image/png','dGVzdA==',repeat('b',64),true,true,true,'pending');
  IF (SELECT count(*) FROM infl_review_submissions WHERE application_id=a)<>2 THEN RAISE EXCEPTION 'revision history lost'; END IF;
END;
$$;
ROLLBACK;

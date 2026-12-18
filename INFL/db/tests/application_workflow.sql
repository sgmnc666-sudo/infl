-- Apply migrations on an isolated test DB first. Run with psql -v ON_ERROR_STOP=1.
-- Everything inside this file rolls back. No production connection required or intended.
BEGIN;
DO $$
DECLARE cid text := 'test-workflow-'||gen_random_uuid()::text;
  op text := 'test-owner-'||cid;
  a uuid; b uuid; c uuid;
BEGIN
  INSERT INTO infl_campaigns(id,capacity,closes_at) VALUES(cid,1,now()-interval '1 day');
  INSERT INTO infl_operators(subject,campaign_id) VALUES(op,cid);
  INSERT INTO infl_applications(campaign_id,subject,nickname,channel_url) VALUES(cid,'test-a','A','https://instagram.com/a/') RETURNING id INTO a;
  INSERT INTO infl_applications(campaign_id,subject,nickname,channel_url) VALUES(cid,'test-b','B','https://instagram.com/b/') RETURNING id INTO b;
  INSERT INTO infl_applications(campaign_id,subject,nickname,channel_url) VALUES(cid,'test-c','C','https://instagram.com/c/') RETURNING id INTO c;
  IF infl_select('not-the-owner',a) THEN RAISE EXCEPTION 'unauthorized selection'; END IF;
  IF NOT infl_select(op,a) THEN RAISE EXCEPTION 'selection failed'; END IF;
  IF infl_select(op,b) THEN RAISE EXCEPTION 'over capacity'; END IF;
  UPDATE infl_applications SET status='cancelled' WHERE id=a;
  IF NOT infl_select(op,b) THEN RAISE EXCEPTION 'cancelled slot not released'; END IF;
  IF infl_finalize_selection('not-the-owner',cid) THEN RAISE EXCEPTION 'unauthorized finalization'; END IF;
  IF NOT infl_finalize_selection(op,cid) THEN RAISE EXCEPTION 'finalization failed'; END IF;
  IF (SELECT status FROM infl_applications WHERE id=c)<>'not_selected' THEN RAISE EXCEPTION 'pending not finalized'; END IF;
  IF (SELECT status FROM infl_applications WHERE id=b)<>'selected' THEN RAISE EXCEPTION 'selected status changed'; END IF;
  IF infl_finalize_selection(op,cid) OR infl_select(op,c) THEN RAISE EXCEPTION 'repeat finalization or selection'; END IF;
END;
$$;
ROLLBACK;

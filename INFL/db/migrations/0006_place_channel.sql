BEGIN;
ALTER TABLE infl_campaign_details DROP CONSTRAINT infl_campaign_details_channel_check;
ALTER TABLE infl_campaign_details ADD COLUMN place_url text;
ALTER TABLE infl_campaign_details ADD CONSTRAINT infl_campaign_channel_check CHECK(channel IN ('인스타그램','블로그','플레이스'));
ALTER TABLE infl_campaign_details ADD CONSTRAINT infl_campaign_place_url_check CHECK(
  (channel='플레이스' AND place_url IS NOT NULL AND place_url ~ '^https://map[.]naver[.]com/p/entry/place/[0-9]{1,20}$')
  OR (channel<>'플레이스' AND place_url IS NULL));
ALTER TABLE infl_applications ADD COLUMN place_nickname text CHECK(place_nickname IS NULL OR length(place_nickname) BETWEEN 1 AND 20);
ALTER TABLE infl_review_submissions DROP CONSTRAINT infl_review_submissions_channel_check;
-- Remove only the old public-post requirement, not the image/decision/legacy guards.
DO $$
DECLARE c record;
BEGIN
  FOR c IN SELECT conname FROM pg_constraint WHERE conrelid='infl_review_submissions'::regclass
    AND contype='c' AND pg_get_constraintdef(oid) LIKE '%post_key IS NOT NULL%' AND pg_get_constraintdef(oid) LIKE '%public_confirmed%'
  LOOP EXECUTE format('ALTER TABLE infl_review_submissions DROP CONSTRAINT %I',c.conname); END LOOP;
END;
$$;
ALTER TABLE infl_review_submissions ALTER COLUMN post_url DROP NOT NULL;
ALTER TABLE infl_review_submissions ADD COLUMN feedback_note text;
ALTER TABLE infl_review_submissions ADD CONSTRAINT infl_review_channel_check CHECK(channel IN ('인스타그램','블로그','기존','플레이스'));
ALTER TABLE infl_review_submissions ADD CONSTRAINT infl_review_evidence_mode_check CHECK(
  (channel='플레이스' AND NOT legacy AND post_url IS NULL AND post_key IS NULL AND
   feedback_note IS NOT NULL AND length(feedback_note) BETWEEN 20 AND 500 AND image_sha256 IS NOT NULL
   AND mission_confirmed AND NOT disclosure_confirmed AND NOT public_confirmed)
  OR (channel<>'플레이스' AND feedback_note IS NULL AND post_url IS NOT NULL AND
      (legacy OR (channel IN ('인스타그램','블로그') AND post_key IS NOT NULL AND mission_confirmed AND disclosure_confirmed AND public_confirmed
       AND (channel<>'인스타그램' OR image_sha256 IS NOT NULL)))));
COMMIT;

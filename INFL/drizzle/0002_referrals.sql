ALTER TABLE infl_member_profiles ADD COLUMN referral_code TEXT
  CHECK(referral_code IS NULL OR (role='creator' AND length(referral_code)=16 AND referral_code NOT GLOB '*[^0-9A-F]*'));
--> statement-breakpoint
ALTER TABLE infl_member_profiles ADD COLUMN referred_by TEXT REFERENCES infl_member_profiles(subject)
  CHECK(referred_by IS NULL OR (role='creator' AND referred_by<>subject));
--> statement-breakpoint
CREATE UNIQUE INDEX infl_referral_code_unique ON infl_member_profiles(referral_code) WHERE referral_code IS NOT NULL;
--> statement-breakpoint
CREATE INDEX infl_referral_inviter ON infl_member_profiles(referred_by) WHERE referred_by IS NOT NULL;
--> statement-breakpoint
CREATE TRIGGER infl_referral_attribution_immutable BEFORE UPDATE OF referred_by ON infl_member_profiles
WHEN OLD.referred_by IS NOT NEW.referred_by
BEGIN
  SELECT RAISE(ABORT,'Referral attribution cannot change');
END;
--> statement-breakpoint
CREATE TRIGGER infl_referral_code_immutable BEFORE UPDATE OF referral_code ON infl_member_profiles
WHEN OLD.referral_code IS NOT NULL AND OLD.referral_code IS NOT NEW.referral_code
BEGIN
  SELECT RAISE(ABORT,'Referral code cannot change');
END;

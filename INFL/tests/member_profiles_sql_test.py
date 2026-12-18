"""Local SQLite verification of the actual D1 migration and prepared SQL."""
from pathlib import Path
import re
import sqlite3
import unittest

ROOT = Path(__file__).resolve().parents[1]
SOURCE = (ROOT / 'src/lib/member-profiles.ts').read_text()
STATEMENTS = re.findall(r'prepare\(`(.*?)`\)', SOURCE, re.S)
CREATOR, BUSINESS, REVIEW, CERTIFICATE = STATEMENTS

class ProfileSQL(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(':memory:')
        self.db.execute('PRAGMA foreign_keys=ON')
        for path in ['0000_members.sql','0001_member_profiles.sql','0002_referrals.sql']:
            self.db.executescript((ROOT/'drizzle'/path).read_text())
        self.db.executemany("INSERT INTO infl_members(subject,provider,display_name) VALUES(?,'test','test')",
                            [(value,) for value in ['creator','business','other','admin']])
    def creator(self, who='creator'):
        return self.db.execute(CREATOR,('name','구로','맛집','https://instagram.com/test/','','0'*15+'1',who,'01012345678','test@example.com',''))
    def business(self, who='business', number='1234567891'):
        return self.db.execute(BUSINESS,(who,'매장',number,'image/png','dGVzdA=='))
    def review(self, status, revision=0):
        return self.db.execute(REVIEW,(status,'reason' if status=='rejected' else '', 'admin','business',revision))
    def profile(self, who='business'):
        return self.db.execute('SELECT role,status,revision,certificate_base64 FROM infl_member_profiles WHERE subject=?',(who,)).fetchone()
    def test_creator_cannot_change_role(self):
        self.assertEqual(self.creator().rowcount,1)
        self.assertEqual(self.business('creator').rowcount,0)
        self.assertEqual(self.profile('creator'),('creator','active',0,None))
    def test_business_cannot_change_role_or_self_approve(self):
        self.assertEqual(self.business().rowcount,1)
        self.assertEqual(self.creator('business').rowcount,0)
        self.assertEqual(self.business().rowcount,0)
        self.assertEqual(self.profile(),('business','pending',0,'dGVzdA=='))
    def test_duplicate_business_number(self):
        self.business()
        with self.assertRaises(sqlite3.IntegrityError): self.business('other')
    def test_approval_removes_certificate_and_prevents_repeat(self):
        self.business()
        self.assertIsNotNone(self.db.execute(CERTIFICATE,('business',0)).fetchone())
        self.assertEqual(self.review('approved').rowcount,1)
        self.assertEqual(self.profile(),('business','approved',1,None))
        self.assertIsNone(self.db.execute(CERTIFICATE,('business',0)).fetchone())
        self.assertEqual(self.review('rejected').rowcount,0)
        self.assertEqual(self.business().rowcount,0)
    def test_rejection_resubmission_stale_review(self):
        self.business()
        self.assertEqual(self.review('rejected').rowcount,1)
        self.assertEqual(self.profile(),('business','rejected',1,None))
        self.assertEqual(self.business().rowcount,1)
        self.assertEqual(self.profile(),('business','pending',2,'dGVzdA=='))
        self.assertEqual(self.review('approved',0).rowcount,0)
        self.assertEqual(self.review('approved',2).rowcount,1)
    def test_fk_and_status_constraint(self):
        with self.assertRaises(sqlite3.IntegrityError): self.business('unknown')
        self.creator()
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE infl_member_profiles SET status='approved' WHERE subject='creator'")
    def test_creator_can_add_channel(self):
        self.creator()
        self.assertEqual(self.db.execute(CREATOR,('name','구로','맛집','https://instagram.com/test/','https://blog.naver.com/test','0'*15+'2','creator','01012345678','test@example.com','')).rowcount,1)
        self.assertEqual(self.db.execute("SELECT blog FROM infl_member_profiles WHERE subject='creator'").fetchone()[0],'https://blog.naver.com/test')

    def register_ref(self,who,code,phone,email,ref=''):
        return self.db.execute(CREATOR,('name','구로','맛집','https://instagram.com/test/','',code,who,phone,email,ref))
    def test_referral_valid_and_immutable(self):
        self.creator()
        self.assertEqual(self.register_ref('other','A'*16,'01099999999','other@example.com','0'*15+'1').rowcount,1)
        self.assertEqual(self.db.execute("SELECT referral_code,referred_by FROM infl_member_profiles WHERE subject='other'").fetchone(),('A'*16,'creator'))
        self.assertEqual(self.register_ref('other','B'*16,'01099999999','other@example.com').rowcount,1)
        self.assertEqual(self.db.execute("SELECT referral_code,referred_by FROM infl_member_profiles WHERE subject='other'").fetchone(),('A'*16,'creator'))
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE infl_member_profiles SET referred_by=NULL WHERE subject='other'")
    def test_invalid_self_and_matching_contact_referrals(self):
        self.creator()
        self.assertEqual(self.register_ref('other','A'*16,'01099999999','other@example.com','F'*16).rowcount,0)
        self.assertEqual(self.register_ref('other','A'*16,'01012345678','other@example.com','0'*15+'1').rowcount,0)
        self.assertEqual(self.register_ref('other','A'*16,'01099999999','TEST@example.com','0'*15+'1').rowcount,0)
        self.assertEqual(self.register_ref('creator','B'*16,'01099999999','other@example.com','0'*15+'1').rowcount,0)
    def test_existing_member_cannot_attach_referrer(self):
        self.creator()
        self.register_ref('other','A'*16,'01099999999','other@example.com')
        self.register_ref('other','B'*16,'01099999999','other@example.com','0'*15+'1')
        self.assertEqual(self.db.execute("SELECT referred_by FROM infl_member_profiles WHERE subject='other'").fetchone(),(None,))
    def test_duplicate_referral_code(self):
        self.creator()
        with self.assertRaises(sqlite3.IntegrityError):
            self.register_ref('other','0'*15+'1','01099999999','other@example.com')
    def test_referral_eligibility_after_contact_change(self):
        self.creator()
        self.register_ref('other','A'*16,'01099999999','other@example.com','0'*15+'1')
        referral_source=(ROOT/'src/lib/referrals.ts').read_text()
        eligible_sql=re.findall(r'prepare\(`(.*?)`\)',referral_source,re.S)[1]
        self.assertEqual(self.db.execute(eligible_sql,('other',)).fetchone(),('creator',1))
        self.register_ref('other','B'*16,'01012345678','other@example.com')
        self.assertEqual(self.db.execute(eligible_sql,('other',)).fetchone(),('creator',0))

if __name__=='__main__':
    unittest.main(verbosity=2)

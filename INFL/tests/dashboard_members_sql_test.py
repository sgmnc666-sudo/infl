"""Run the actual D1 aggregate against isolated SQLite with real migrations."""
from pathlib import Path
import re
import sqlite3
import unittest

ROOT=Path(__file__).resolve().parents[1]
SQL=re.search(r'prepare\(`(SELECT count\(\*\).*?)`\)',(ROOT/'src/lib/admin-dashboard.ts').read_text(),re.S).group(1)

class DashboardMembers(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(':memory:')
        self.db.row_factory=sqlite3.Row
        for name in ['0000_members.sql','0001_member_profiles.sql','0002_referrals.sql']:
            self.db.executescript((ROOT/'drizzle'/name).read_text())
    def tearDown(self):
        self.db.close()
    def summary(self):
        return dict(self.db.execute(SQL).fetchone())
    def member(self,subject,old=False):
        self.db.execute("INSERT INTO infl_members(subject,provider,display_name,joined_at) VALUES(?,'test','synthetic',datetime('now',?))",(subject,'-8 days' if old else '-1 days'))
    def test_empty_real_zero(self):
        self.assertEqual(self.summary(),dict.fromkeys(['total','new_week','creators','businesses','business_pending','business_approved','unregistered'],0))
    def test_member_roles_and_recent_join(self):
        for subject in ['creator','pending','approved','rejected','unregistered']:
            self.member(subject,subject=='unregistered')
        self.db.execute("INSERT INTO infl_member_profiles(subject,role,status,name,instagram) VALUES('creator','creator','active','test','test')")
        for number,status in enumerate(['pending','approved','rejected'],start=1):
            self.db.execute("INSERT INTO infl_member_profiles(subject,role,status,name,business_number,certificate_type,certificate_base64) VALUES(?,'business',?,'test',?,?,?)",(status,status,str(number).zfill(10),'image/png' if status=='pending' else None,'test' if status=='pending' else None))
        self.assertEqual(self.summary(),{'total':5,'new_week':4,'creators':1,'businesses':3,'business_pending':1,'business_approved':1,'unregistered':1})
    def test_approval_updates_queue(self):
        self.member('pending')
        self.db.execute("INSERT INTO infl_member_profiles(subject,role,status,name,business_number,certificate_type,certificate_base64) VALUES('pending','business','pending','test','1234567890','image/png','test')")
        self.assertEqual(self.summary()['business_pending'],1)
        self.db.execute("UPDATE infl_member_profiles SET status='approved',certificate_type=NULL,certificate_base64=NULL WHERE subject='pending'")
        self.assertEqual(self.summary()['business_pending'],0)
        self.assertEqual(self.summary()['business_approved'],1)
if __name__=='__main__':
    unittest.main()

import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";

interface Statement {
  bind(...values: (string | number)[]): Statement;
  all<T>(): Promise<{results:T[]}>;
  run(): Promise<{meta:{changes:number}}>;
}
declare global {
  interface CloudflareEnv { DB?: {prepare(sql:string): Statement} }
}
export interface Member {
  subject:string; provider:string; display_name:string; joined_at:string;
  last_login_at:string; admin_note:string; note_version:number;
  role?: "creator"|"business"|null; status?: "active"|"pending"|"approved"|"rejected"|null;
}
export function directory() {
  const db = getCloudflareContext().env.DB;
  if (!db) throw new Error("Member database unavailable");
  return db;
}
export function isMemberAdmin(subject:string) {
  return (process.env.INFL_MEMBER_ADMINS || "").split(",").some(value => value.trim() === subject && subject.length > 0);
}
export async function registerMember(subject:string, provider:string, name:string) {
  await directory().prepare(`INSERT INTO infl_members(subject,provider,display_name)
    VALUES(?,?,?) ON CONFLICT(subject) DO UPDATE SET
    display_name=excluded.display_name,last_login_at=CURRENT_TIMESTAMP`)
    .bind(subject,provider,name.slice(0,100)).run();
}
export async function listMembers(query:string,page:number) {
  const records=await directory().prepare(`SELECT m.*,p.role,p.status FROM infl_members m LEFT JOIN infl_member_profiles p ON p.subject=m.subject
    WHERE instr(lower(m.display_name),lower(?))>0 OR m.provider=?
    ORDER BY m.last_login_at DESC,m.subject LIMIT 31 OFFSET ?`).bind(query,query,(page-1)*30).all<Member>();
  return records.results;
}
export async function updateMemberNote(subject:string,note:string,version:number) {
  const result=await directory().prepare(`UPDATE infl_members SET admin_note=?,note_version=note_version+1
    WHERE subject=? AND note_version=?`).bind(note,subject,version).run();
  return result.meta.changes===1;
}

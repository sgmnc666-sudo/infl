"use server";

import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireMember } from "@/lib/data";
import { developmentPreview } from "@/lib/development";
import { isMemberAdmin, updateMemberNote } from "@/lib/member-directory";

export async function saveNote(form:FormData) {
  if (developmentPreview) notFound();
  const user=await requireMember("/manage/members");
  if (!isMemberAdmin(user.id)) notFound();
  const subject=form.get("subject"), note=form.get("note"), revision=form.get("revision");
  if (typeof subject!=="string" || typeof note!=="string" || note.length>300 ||
    typeof revision!=="string" || !/^\d+$/.test(revision)) redirect("/manage/members?result=invalid");
  const saved=await updateMemberNote(subject,note.trim(),Number(revision));
  revalidatePath("/manage/members");
  redirect("/manage/members?result="+(saved?"saved":"changed"));
}

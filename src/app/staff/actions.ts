"use server";
import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/staff";
import { back, str } from "@/lib/actions";

const office = ["desk", "heads"] as const;
const heads = ["heads"] as const;
const ret = (f: FormData, fallback: string) => { const r = str(f, "ret"); return r.startsWith("/staff") || r.startsWith("/desk") ? r : fallback; };

async function rpc(f: FormData, roles: readonly ("instructor" | "desk" | "heads")[], fn: string, args: Record<string, unknown>, ok: string, fallback = "/staff") {
  const { supabase } = await requireStaff([...roles]);
  const path = ret(f, fallback);
  const { data, error } = await supabase.rpc(fn, args);
  if (error) back(path, { error: error.message });
  revalidatePath("/staff", "layout");
  back(path, { msg: ok.replace("{n}", String(data ?? "")) });
}

const all = ["instructor", "desk", "heads"] as const;

export async function checkIn(f: FormData) {
  await rpc(f, all, "set_attendance", { p_booking: str(f, "booking"), p_present: str(f, "present") === "1" }, str(f, "present") === "1" ? "Checked in." : "Check-in undone.");
}
export async function noShow(f: FormData) {
  await rpc(f, all, "mark_no_show", { p_booking: str(f, "booking") }, "Marked absent. The entry was used.");
}
export async function headcount(f: FormData) {
  const n = (k: string) => (str(f, k) === "" ? null : Number(str(f, k)));
  await rpc(f, all, "set_headcount", { p_session: str(f, "session"), p_out: n("out"), p_back: n("back") }, "Headcount saved.");
}
export async function cancelSession(f: FormData) {
  await rpc(f, heads, "cancel_session", { p_session: str(f, "session"), p_reason: str(f, "reason") || "Cancelled by the club" }, "Session cancelled. Entries returned and parents notified.");
}
export async function decideDay(f: FormData) {
  const go = str(f, "go") === "1";
  await rpc(f, heads, "decide_day", {
    p_day: str(f, "day"), p_weather: f.get("weather") === "on", p_lightning: f.get("lightning") === "on", p_jellyfish: f.get("jellyfish") === "on",
    p_go: go, p_reason: str(f, "reason"),
  }, go ? "Go recorded for the day." : "No-go recorded. {n} sessions cancelled, entries returned.");
}

export async function addLog(f: FormData) {
  const { supabase, user } = await requireStaff([...all]);
  const body = str(f, "body"), type = str(f, "type");
  if (!body) back("/staff/logs", { error: "Write what happened." });
  const { error } = await supabase.from("session_logs").insert({
    type, body, author_id: user.id, session_id: str(f, "session") || null, child_id: str(f, "child") || null,
  });
  if (error) back("/staff/logs", { error: error.message });
  revalidatePath("/staff/logs");
  back("/staff/logs", { msg: "Log saved." });
}
export async function reviewLog(f: FormData) {
  const { supabase, user } = await requireStaff([...heads]);
  const { error } = await supabase.from("session_logs").update({ reviewed_by: user.id, reviewed_at: new Date().toISOString() }).eq("id", str(f, "log"));
  if (error) back("/staff/logs", { error: error.message });
  revalidatePath("/staff/logs");
  back("/staff/logs", { msg: "Marked as reviewed." });
}

export async function requestRefund(f: FormData) {
  await rpc(f, office, "request_refund", { p_pack: str(f, "pack"), p_entries: Number(str(f, "entries")) }, "Refund requested. A Head needs to approve it.", "/staff/refunds");
}
export async function approveRefund(f: FormData) {
  await rpc(f, heads, "approve_refund", { p_request: str(f, "request") }, "Approved. The credit is on the parent's account.", "/staff/refunds");
}
export async function rejectRefund(f: FormData) {
  await rpc(f, heads, "reject_refund", { p_request: str(f, "request") }, "Refund rejected.", "/staff/refunds");
}

export async function saveRota(f: FormData) {
  const { supabase } = await requireStaff([...office]);
  const path = ret(f, "/staff/rota");
  const coaches = Number(str(f, "coaches")), boats = Number(str(f, "boats"));
  if (!(coaches >= 1) || !(boats >= 0)) back(path, { error: "Coaches must be 1 or more and boats 0 or more." });
  const { error } = await supabase.from("sessions").update({ coach_id: str(f, "coach") || null, coaches, boats }).eq("id", str(f, "session"));
  if (error) back(path, { error: error.message });
  revalidatePath("/staff", "layout");
  back(path, { msg: "Rota saved." });
}
export async function setRole(f: FormData) {
  await rpc(f, heads, "set_staff_role", { p_email: str(f, "email"), p_role: str(f, "role") }, "Role updated for {n}.", "/staff/rota");
}

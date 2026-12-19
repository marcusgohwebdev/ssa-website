import { redirect } from "next/navigation";
import { requireUser, type Profile } from "@/lib/auth";

export type Role = Profile["role"];
export const isOffice = (r: Role) => r === "desk" || r === "heads";

/** Logged-in staff member with one of the given roles, or back to their account. */
export async function requireStaff(roles: Role[] = ["instructor", "desk", "heads"]) {
  const ctx = await requireUser();
  if (!roles.includes(ctx.profile.role)) redirect("/account?error=" + encodeURIComponent("Staff only."));
  return ctx;
}

const TZ = "Asia/Kuala_Lumpur";
export const todayKL = () => new Date().toLocaleDateString("en-CA", { timeZone: TZ });
/** Start and end of a Malaysia-time day as ISO strings. */
export const dayRange = (day: string) => [new Date(`${day}T00:00:00+08:00`).toISOString(), new Date(`${day}T23:59:59+08:00`).toISOString()] as const;
export const addDays = (day: string, n: number) => new Date(new Date(`${day}T12:00:00+08:00`).getTime() + n * 864e5).toLocaleDateString("en-CA", { timeZone: TZ });
export const validDay = (d?: string) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : todayKL());

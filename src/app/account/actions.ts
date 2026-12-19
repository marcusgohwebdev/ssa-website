"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { back, str } from "@/lib/actions";

export async function saveProfile(f: FormData) {
  const { supabase, user } = await requireUser();
  const full_name = str(f, "full_name"), phone = str(f, "phone");
  if (!full_name) back("/account", { error: "Please enter your name." });
  const { error } = await supabase.from("profiles").update({ full_name, phone: phone || null }).eq("id", user.id);
  if (error) back("/account", { error: error.message });
  revalidatePath("/account");
  back("/account", { msg: "Profile saved." });
}

export async function addChild(f: FormData) {
  const { supabase, user } = await requireUser();
  const name = str(f, "name"), birth_date = str(f, "birth_date"), level = str(f, "level") || "Beginner";
  if (!name || !birth_date) back("/account", { error: "Add the child's name and date of birth." });
  const { data, error } = await supabase.from("children").insert({ parent_id: user.id, name, birth_date, level }).select("id").single();
  if (error) back("/account", { error: error.message });
  back(`/account/waiver?child=${data!.id}`, { msg: `${name} added. Sign the waiver to start booking.` });
}

export async function signWaiver(f: FormData) {
  const { supabase } = await requireUser();
  const child = str(f, "child"), medical = str(f, "medical"), emergency_contact = str(f, "emergency_contact");
  const path = `/account/waiver?child=${child}`;
  if (!emergency_contact) back(path, { error: "Add an emergency contact name and phone." });
  if (f.get("swim") !== "on" || f.get("consent") !== "on") back(path, { error: "Please tick both boxes to sign." });
  const { error } = await supabase.from("children")
    .update({ medical, emergency_contact, waiver_signed_at: new Date().toISOString() }).eq("id", child);
  if (error) back(path, { error: error.message });
  revalidatePath("/account");
  back("/account", { msg: "Waiver signed. You can now book sessions." });
}

export async function cancelBooking(f: FormData) {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("cancel_booking", { p_booking: str(f, "booking"), p_by: "parent" });
  if (error) back("/account", { error: error.message });
  revalidatePath("/account");
  back("/account", { msg: data === "late_cancel" ? "Cancelled less than 24h before, so the entry was used." : "Cancelled. Your entry is back in the pack." });
}

export async function acceptOffer(f: FormData) {
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("book_session", { p_session: str(f, "session"), p_child: str(f, "child") });
  if (error) back("/account", { error: error.message });
  revalidatePath("/account");
  back("/account", { msg: "Place accepted and booked." });
}

export async function declineOffer(f: FormData) {
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("decline_offer", { p_session: str(f, "session"), p_child: str(f, "child") });
  if (error) back("/account", { error: error.message });
  revalidatePath("/account");
  back("/account", { msg: "Offer declined. It goes to the next child in line." });
}

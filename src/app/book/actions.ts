"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { back, str } from "@/lib/actions";

export async function book(f: FormData) {
  const { supabase } = await requireUser();
  const child = str(f, "child"), path = `/book?child=${child}`;
  const { error } = await supabase.rpc("book_session", { p_session: str(f, "session"), p_child: child });
  if (error) back(path, { error: error.message });
  revalidatePath("/book");
  back(path, { msg: "Booked. One entry is held until the session." });
}

export async function waitlist(f: FormData) {
  const { supabase } = await requireUser();
  const child = str(f, "child"), path = `/book?child=${child}`;
  const { error } = await supabase.rpc("join_waitlist", { p_session: str(f, "session"), p_child: child });
  if (error) back(path, { error: error.message });
  back(path, { msg: "Added to the waitlist. We'll message you if a place opens." });
}

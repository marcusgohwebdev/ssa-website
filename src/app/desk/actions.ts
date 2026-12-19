"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { back, str } from "@/lib/actions";

async function requireOffice() {
  const ctx = await requireUser();
  if (ctx.profile.role !== "desk" && ctx.profile.role !== "heads") back("/account", { error: "Front desk only." });
  return ctx;
}

export async function recordSale(f: FormData) {
  const { supabase } = await requireOffice();
  const q = str(f, "q"), path = `/desk?q=${encodeURIComponent(q)}`;
  const { error } = await supabase.rpc("record_desk_sale", { p_child: str(f, "child"), p_product: str(f, "product"), p_method: str(f, "method") });
  if (error) back(path, { error: error.message });
  revalidatePath("/desk");
  back(path, { msg: "Payment recorded and the pack is live." });
}

export async function setFamily(f: FormData) {
  const { supabase } = await requireOffice();
  const q = str(f, "q"), path = `/desk?q=${encodeURIComponent(q)}`;
  const family = str(f, "family") === "shp" ? "shp" : "public";
  const { error } = await supabase.from("profiles").update({ family }).eq("id", str(f, "parent"));
  if (error) back(path, { error: error.message });
  back(path, { msg: `Family set to ${family === "shp" ? "SHP" : "public"}.` });
}

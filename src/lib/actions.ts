import { redirect } from "next/navigation";

/** Send the user back to a page with a one-line message or error in the query string. */
export function back(path: string, opts: { msg?: string; error?: string }): never {
  const u = new URL(path, "http://x");
  if (opts.msg) u.searchParams.set("msg", opts.msg);
  if (opts.error) u.searchParams.set("error", opts.error);
  redirect(u.pathname + u.search);
}

export const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

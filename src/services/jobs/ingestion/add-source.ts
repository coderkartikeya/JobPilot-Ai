import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type { BoardRef } from "../adapters/board-url";

export const slugify = (name: string) =>
  name.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "company";

/** Adds a board and its company. The caller's client decides whether that is allowed. */
export async function addSource(db: SupabaseClient<Database>, board: BoardRef & { name: string }) {
  const slug = slugify(board.name);
  const inserted = await db.from("companies").insert({ name: board.name, slug });
  if (inserted.error && inserted.error.code !== "23505") return { error: inserted.error };
  const company = await db.from("companies").select("id").eq("slug", slug).single();
  if (company.error) return { error: company.error };
  const source = await db
    .from("job_sources").insert({ ...board, company_id: company.data.id }).select("id").single();
  return source.error ? { error: source.error } : { id: source.data.id };
}

import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { syncSource } from "@/services/jobs/ingestion/sync-source";
import { adminClient, createUser, deleteUser } from "../local-stack";

const db = adminClient();
const tag = crypto.randomUUID().slice(0, 8);
const company = `Ingest Fixture ${tag}`;
let ashbyId: string, greenhouseId: string;
let user: Awaited<ReturnType<typeof createUser>>;

const board = new Map<string, unknown[]>();
const ashbyJob = (id: string, title = `Engineer ${id}`) =>
  ({ id, title, location: "Berlin", jobUrl: `https://example.test/${tag}/${id}`, descriptionHtml: "<p>Work with React.</p>" });

beforeAll(async () => {
  user = await createUser("ingest");
  const { data, error } = await db.from("job_sources")
    .insert([{ kind: "ashby", identifier: tag, name: company }, { kind: "greenhouse", identifier: tag, name: company }]).select("id, kind");
  if (error) throw error;
  ashbyId = data.find((s) => s.kind === "ashby")!.id;
  greenhouseId = data.find((s) => s.kind === "greenhouse")!.id;
  // Only the job boards are replaced; the database is real.
  const realFetch = globalThis.fetch;
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    const host = new URL(input instanceof Request ? input.url : input).host;
    if (!["api.ashbyhq.com", "boards-api.greenhouse.io"].includes(host)) return realFetch(input, init);
    const jobs = board.get(host);
    return Promise.resolve(jobs ? Response.json({ jobs }) : new Response("{}", { status: 400 }));
  });
});
afterAll(async () => {
  vi.unstubAllGlobals();
  await db.from("jobs").delete().eq("company", company);
  await db.from("job_sources").delete().in("id", [ashbyId, greenhouseId]);
  await deleteUser(user.id);
});
beforeEach(async () => {
  board.clear();
  await db.from("jobs").delete().eq("company", company);
});

const statuses = async () => {
  const { data } = await db.from("jobs").select("external_job_id, status").eq("source_id", ashbyId).order("external_job_id");
  return Object.fromEntries(data!.map((j) => [j.external_job_id, j.status]));
};

it("creates, leaves alone, then updates", async () => {
  board.set("api.ashbyhq.com", [ashbyJob("a"), ashbyJob("b")]);
  expect(await syncSource(db, ashbyId)).toMatchObject({ status: "succeeded", created: 2, updated: 0 });
  expect(await syncSource(db, ashbyId)).toMatchObject({ created: 0, updated: 0 });
  board.set("api.ashbyhq.com", [ashbyJob("a", "Renamed"), ashbyJob("b")]);
  expect(await syncSource(db, ashbyId)).toMatchObject({ created: 0, updated: 1 });
});

it("expires a missing job only on the second miss, and revives it if it returns", async () => {
  board.set("api.ashbyhq.com", [ashbyJob("a"), ashbyJob("b")]);
  await syncSource(db, ashbyId);
  board.set("api.ashbyhq.com", [ashbyJob("a")]);
  await syncSource(db, ashbyId);
  expect(await statuses()).toEqual({ a: "active", b: "possibly_closed" });
  expect(await syncSource(db, ashbyId)).toMatchObject({ expired: 1 });
  expect(await statuses()).toEqual({ a: "active", b: "expired" });
  board.set("api.ashbyhq.com", [ashbyJob("a"), ashbyJob("b")]);
  await syncSource(db, ashbyId);
  expect(await statuses()).toEqual({ a: "active", b: "active" });
});

it("expires nothing when the fetch fails or postings are unreadable", async () => {
  board.set("api.ashbyhq.com", [ashbyJob("a"), ashbyJob("b")]);
  await syncSource(db, ashbyId);
  board.delete("api.ashbyhq.com");
  await expect(syncSource(db, ashbyId)).rejects.toThrow("400");
  board.set("api.ashbyhq.com", [ashbyJob("a"), { id: "b" }]);
  expect(await syncSource(db, ashbyId)).toMatchObject({ status: "partial", rejected: 1 });
  expect(await statuses()).toEqual({ a: "active", b: "active" });
  const { data: runs } = await db.from("ingestion_runs").select("status").eq("source_id", ashbyId).order("started_at", { ascending: false }).limit(2);
  expect(runs!.map((r) => r.status)).toEqual(["partial", "failed"]);
});

it("links the same job on another source, and promotes the copy when the original closes", async () => {
  board.set("api.ashbyhq.com", [ashbyJob("a", "Same Role")]);
  await syncSource(db, ashbyId);
  board.set("boards-api.greenhouse.io", [
    { id: 1, title: "Same role", location: { name: "Berlin" }, absolute_url: `https://example.test/${tag}/gh`, content: "" },
  ]);
  await syncSource(db, greenhouseId);
  const duplicates = async () =>
    (await db.from("jobs").select("source_name").eq("company", company).not("duplicate_of", "is", null)).data!.map((j) => j.source_name);
  expect(await duplicates()).toEqual(["greenhouse"]);
  board.set("api.ashbyhq.com", []);
  await syncSource(db, ashbyId);
  await syncSource(db, ashbyId);
  expect(await duplicates()).toEqual(["ashby"]);
});

it("finds companies whose name the stemmer changes", async () => {
  board.set("api.ashbyhq.com", [ashbyJob("a")]);
  await syncSource(db, ashbyId);
  const { data } = await user.client.from("jobs").select("id").textSearch("search", `fixtures ${tag}`, { type: "websearch", config: "english" });
  expect(data).toHaveLength(1);
});

it("lets only the owner manage sources, and nobody run ingestion directly", async () => {
  const add = () => user.client.from("job_sources").insert({ kind: "lever", identifier: `${tag}-x`, name: company });
  const disable = () => user.client.from("job_sources").update({ enabled: false }).eq("id", ashbyId).select("id");
  expect((await add()).error?.code).toBe("42501");
  expect((await disable()).data).toEqual([]);
  expect((await user.client.from("app_admins").insert({ user_id: user.id })).error?.code).toBe("42501");
  expect((await user.client.rpc("ingest_jobs", { p_source_id: ashbyId, p_jobs: [] })).error?.code).toBe("42501");

  await db.from("app_admins").insert({ user_id: user.id });
  expect((await disable()).data).toHaveLength(1);
  // Sync bookkeeping stays with the service role even for the owner.
  expect((await user.client.from("job_sources").update({ sync_state: {} }).eq("id", ashbyId)).error?.code).toBe("42501");
  expect(await syncSource(db, ashbyId)).toMatchObject({ status: "skipped" });
  await db.from("job_sources").update({ enabled: true }).eq("id", ashbyId);
});

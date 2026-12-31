import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { profileSchema } from "@/lib/validation/profile";
import { analyzeJob } from "@/services/matching/analyze";
import { refreshMatches, saveForJobs } from "@/services/matching/refresh";
import { adminClient, createUser, deleteUser } from "../local-stack";
import { profileFixture } from "../profile-fixture";

type User = Awaited<ReturnType<typeof createUser>>;
const admin = adminClient();
const company = `Match Fixture ${crypto.randomUUID().slice(0, 8)}`;
let user: User, other: User;
let good: string, closed: string, secret: string;

const job = (title: string, overrides: object = {}) => ({
  source_name: "lever" as const, external_job_id: crypto.randomUUID(), title, company, required_skills: ["React", "Kubernetes", "Docker"],
  application_url: `https://example.test/${crypto.randomUUID()}`, dedupe_key: crypto.randomUUID(), content_hash: "v1",
  // Bulk inserts need the same columns in every row.
  status: "active" as const, created_by: null as string | null, ...overrides,
});
const save = (overrides = {}) => user.client.rpc("save_profile", { payload: profileSchema.parse(profileFixture(overrides)) });
const match = async (id: string) => (await user.client.from("job_matches").select("*").eq("job_id", id).maybeSingle()).data;

beforeAll(async () => {
  vi.stubEnv("AI_PROVIDER", "");
  [user, other] = await Promise.all([createUser("match"), createUser("match-other")]);
  const saved = await save();
  if (saved.error) throw saved.error;
  const jobs = await admin.from("jobs").insert([
    job("Frontend Engineer"), job("Frontend Engineer Closed", { status: "expired" }),
    job("Frontend Engineer Private", { source_name: "manual", created_by: other.id }),
  ]).select("id");
  if (jobs.error) throw jobs.error;
  [good, closed, secret] = jobs.data.map((row) => row.id) as [string, string, string];
});
afterEach(() => vi.stubEnv("AI_PROVIDER", ""));
afterAll(async () => {
  vi.unstubAllEnvs();
  await admin.from("jobs").delete().eq("company", company);
  await Promise.all([deleteUser(user.id), deleteUser(other.id)]);
});

it("scores every open job the user may see, past the API's 1,000 row limit", async () => {
  const counts = await refreshMatches(admin, user.id);
  const { count } = await user.client.from("jobs").select("id", { count: "exact", head: true }).neq("status", "expired").is("duplicate_of", null);
  // Other test files add and remove jobs at the same time.
  expect(Math.abs(counts.scored + counts.unscored - count!)).toBeLessThan(60);
  // "k8s" in the profile counts as Kubernetes.
  expect(await match(good)).toMatchObject({ method: "deterministic", matched_skills: ["React", "Kubernetes"], missing_skills: ["Docker"] });
  expect((await match(good))!.match_score).toBeGreaterThan(60);
  expect(await match(closed)).toBeNull();
  // Even the background client must not score someone else's private job.
  expect((await admin.from("job_matches").select("id").eq("user_id", user.id).eq("job_id", secret)).data).toEqual([]);
  const state = await user.client.from("match_state").select("*").single();
  expect(state.data).toMatchObject({ status: "ready", scored_count: counts.scored, unscored_count: counts.unscored });
}, 40_000);

it("rewrites only what changed", async () => {
  // Works as the user too, which is the path without a worker.
  const before = await match(good);
  await admin.from("jobs").update({ content_hash: "v2", required_skills: ["React"] }).eq("id", good);
  expect((await refreshMatches(user.client, user.id)).written).toBeLessThan(60);
  const after = await match(good);
  expect(after!.missing_skills).toEqual([]);
  expect(after!.input_hash).not.toBe(before!.input_hash);
}, 40_000);

it("keeps the other scores when a job is deleted during a run", async () => {
  const row = (job_id: string) => ({ user_id: user.id, job_id, match_score: 1, method: "deterministic", input_hash: "race" });
  for (const db of [admin, user.client]) {
    await saveForJobs(db, [row(crypto.randomUUID()), row(good)], (rows) => db.from("job_matches").upsert(rows, { onConflict: "user_id,job_id" }));
    expect(await match(good)).toMatchObject({ input_hash: "race" });
    await analyzeJob(user.client, user.id, good);
    expect((await match(good))!.input_hash).not.toBe("race");
  }
  const forged = { ...row(good), user_id: other.id };
  await expect(saveForJobs(user.client, [forged], (rows) => user.client.from("job_matches").upsert(rows))).rejects.toThrow("row-level security");
});

it("sorts jobs by the caller's own score", async () => {
  const mine = await user.client.from("jobs").select("id, match_score").eq("company", company).order("match_score", { ascending: false, nullsFirst: false });
  expect(mine.data![0]).toEqual({ id: good, match_score: (await match(good))!.match_score });
  const theirs = await other.client.from("jobs").select("match_score").eq("id", good).single();
  expect(theirs.data!.match_score).toBeNull();
  expect((await other.client.from("job_matches").select("id").eq("job_id", good)).data).toEqual([]);
  expect((await other.client.from("match_state").select("user_id")).data).toEqual([]);
});

it("analyzes one job, but not another person's", async () => {
  expect((await analyzeJob(user.client, user.id, good))!.matchedSkills).toEqual(["React"]);
  expect(await analyzeJob(user.client, user.id, secret)).toBeNull();
});

it("uses stored vectors, and keeps those scores while the model is offline", async () => {
  const vector = [1, ...Array<number>(383).fill(0)];
  const embedding = `[${vector.join(",")}]`;
  const model = "ollama/all-minilm@1";
  await admin.from("job_embeddings").upsert([
    { job_id: good, model, content_hash: "v2", embedding }, { job_id: secret, model, content_hash: "v1", embedding },
  ]);
  const similar = await user.client.rpc("job_similarities", { p_model: model, p_embedding: embedding, p_job_ids: [good, secret] });
  expect(similar.data).toEqual([{ job_id: good, similarity: 1 }]);
  expect((await user.client.from("job_embeddings").select("job_id")).error?.code).toBe("42501");
  expect((await user.client.rpc("jobs_missing_embeddings", { p_model: model, p_limit: 1 })).error?.code).toBe("42501");

  vi.stubEnv("AI_PROVIDER", "ollama");
  const realFetch = globalThis.fetch;
  let online = true;
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    if (!String(input instanceof Request ? input.url : input).includes("/api/embed")) return realFetch(input, init);
    return online ? Promise.resolve(Response.json({ embeddings: [vector] })) : Promise.reject(new Error("offline"));
  });
  try {
    await refreshMatches(admin, user.id);
    expect((await match(good))!.method).toBe("semantic");
    online = false;
    await refreshMatches(admin, user.id);
    expect((await match(good))!.method).toBe("semantic");
  } finally {
    vi.unstubAllGlobals();
  }
}, 60_000);

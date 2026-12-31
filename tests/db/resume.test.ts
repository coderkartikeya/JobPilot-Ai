import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { detailsSchema } from "@/lib/validation/resume";
import { profileSchema } from "@/lib/validation/profile";
import { generateObject, HOURLY_LIMIT } from "@/services/ai/generate";
import { analyzeJob } from "@/services/matching/analyze";
import { loadMatchProfile } from "@/services/matching/profile";
import { buildTaxonomy, type Taxonomy } from "@/services/resume/facts";
import { hashOf, saveVersion, type NewVersion } from "@/services/resume/save";
import { z } from "zod";
import { adminClient, createUser, deleteUser } from "../local-stack";
import { profileFixture } from "../profile-fixture";
import { resumeFixture } from "../resume-fixture";

type User = Awaited<ReturnType<typeof createUser>>;
const admin = adminClient();
const company = `Resume Fixture ${crypto.randomUUID().slice(0, 8)}`;
let asha: User, other: User, taxonomy: Taxonomy, jobId: string;

const save = (user: User, overrides: Partial<NewVersion> = {}) =>
  saveVersion(user.client as never, taxonomy, { content: resumeFixture(), template: "classic", source: "manual", details: detailsSchema.parse({}), ...overrides });
const read = async (user: User, id: string) => (await user.client.from("resume_versions").select("*").eq("id", id).maybeSingle()).data;

beforeAll(async () => {
  vi.stubEnv("AI_PROVIDER", "");
  [asha, other] = await Promise.all([createUser("resume"), createUser("resume-other")]);
  taxonomy = buildTaxonomy((await admin.from("skills").select("name, aliases")).data!);
  const profile = await asha.client.rpc("save_profile", { payload: profileSchema.parse(profileFixture()) });
  if (profile.error) throw profile.error;
  const job = await admin.from("jobs").insert({
    source_name: "lever", external_job_id: crypto.randomUUID(), title: "Frontend Engineer", company, required_skills: ["React", "GraphQL", "Docker"],
    application_url: `https://example.test/${crypto.randomUUID()}`, dedupe_key: crypto.randomUUID(), content_hash: "v1",
  }).select("id").single();
  if (job.error) throw job.error;
  jobId = job.data.id;
});
afterAll(async () => {
  vi.unstubAllEnvs();
  await admin.from("jobs").delete().eq("company", company);
  await Promise.all([deleteUser(asha.id), deleteUser(other.id)]);
});

it("numbers versions one by one, even when two saves arrive together", async () => {
  const ids = await Promise.all([save(asha), save(asha), save(asha)]);
  const rows = await Promise.all(ids.map((id) => read(asha, id)));
  expect(rows.map((row) => row!.version).sort()).toEqual([1, 2, 3]);
  expect(new Set(rows.map((row) => row!.resume_id)).size).toBe(1);
  expect(rows[0]).toMatchObject({ tailored: false, content: resumeFixture(), content_hash: hashOf(resumeFixture()) });
  expect(rows[0]!.project_skills).toEqual(expect.arrayContaining(["GraphQL", "PostgreSQL", "Python", "React"]));
});

it("keeps one person's resume from everyone else", async () => {
  const id = await save(asha);
  expect(await read(other, id)).toBeNull();
  expect((await other.client.from("resume_versions").delete().eq("id", id).select()).data).toEqual([]);
  const mine = await save(other);
  expect((await read(other, mine))!.resume_id).not.toBe((await read(asha, id))!.resume_id);
});

it("uses the newest master in matching, never a tailored copy", async () => {
  const before = await loadMatchProfile(asha.client, asha.id);
  const master = await save(asha, { content: resumeFixture({ projects: [] }) });
  const without = await loadMatchProfile(asha.client, asha.id);
  expect(without.profile.resume).toMatchObject({ versionId: master, projects: 0 });
  expect(without.hash).not.toBe(before.hash);

  const newest = await save(asha);
  const copy = await save(asha, { source: "rule_tailored", tailored: { jobId, label: "Copy", sourceKey: "k" } });
  expect((await loadMatchProfile(asha.client, asha.id)).profile.resume!.versionId).toBe(newest);
  const report = await analyzeJob(asha.client, asha.id, jobId);
  expect(report!.parts.find((part) => part.key === "projects")!.detail).toBe("Your projects use React, GraphQL.");
  // Docker is only on the resume.
  expect(report!.matchedSkills).toContain("Docker");
  expect((await asha.client.from("job_matches").select("resume_version_id").eq("job_id", jobId).single()).data!.resume_version_id).toBe(newest);

  // The copy outlives its job, and still isn't taken for the master.
  await admin.from("jobs").delete().eq("id", jobId);
  expect(await read(asha, copy)).toMatchObject({ job_id: null, tailored: true, label: "Copy" });
  expect((await loadMatchProfile(asha.client, asha.id)).profile.resume!.versionId).toBe(newest);
});

it("logs AI use for the caller only, and stops at the limit", async () => {
  const provider = { id: "ollama" as const, model: "test", generate: async () => ({ text: '{"a":1}', promptTokens: 1, completionTokens: 1 }) };
  const ask = () => generateObject(other.client, provider, { feature: "test", system: "", prompt: "", schema: z.object({ a: z.number() }), maxTokens: 5, timeoutMs: 5_000 });
  expect(await ask()).toEqual({ ok: true, data: { a: 1 } });
  expect((await other.client.from("ai_usage_logs").select("user_id, status, provider")).data).toEqual([{ user_id: other.id, status: "ok", provider: "ollama" }]);
  expect((await asha.client.from("ai_usage_logs").select("id")).data).toEqual([]);
  expect((await other.client.from("ai_usage_logs").delete().eq("user_id", other.id)).error?.code).toBe("42501");
  const rows = Array.from({ length: HOURLY_LIMIT - 1 }, () => ({ user_id: other.id, provider: "x", model: "x", feature: "x", status: "ok" }));
  expect((await admin.from("ai_usage_logs").insert(rows)).error).toBeNull();
  expect(await ask()).toEqual({ ok: false, reason: "limit" });
});

import { afterAll, beforeAll, expect, it } from "vitest";
import { profileSchema } from "@/lib/validation/profile";
import { anonClient, createUser, deleteUser } from "../local-stack";
import { profileFixture } from "../profile-fixture";

let user: Awaited<ReturnType<typeof createUser>>;
beforeAll(async () => { user = await createUser("profile"); });
afterAll(async () => { await deleteUser(user.id); });

const save = (overrides: Parameters<typeof profileFixture>[0] = {}) =>
  user.client.rpc("save_profile", { payload: profileSchema.parse(profileFixture(overrides)) });

const load = async () => {
  const { data, error } = await user.client
    .from("profiles").select("*, user_preferences(*), education(*), user_skills(name, skills(name))").single();
  if (error) throw error;
  return data;
};

it("creates a profile and preferences on signup", async () => {
  const profile = await load();
  expect(profile).toMatchObject({ full_name: "profile Tester", contact_email: user.email, onboarded_at: null });
  expect(profile.user_preferences).toMatchObject({ weight_skills: 35, alert_threshold: 75 });
});

it("saves everything and links skill aliases to the taxonomy", async () => {
  expect((await save({ skills: ["React", "k8s", "Obscure Tool"] })).error).toBeNull();
  const profile = await load();
  expect(profile.onboarded_at).not.toBeNull();
  expect(profile.user_preferences).toMatchObject({ salary_min: 1800000, work_modes: ["remote", "hybrid"] });
  expect(profile.education).toHaveLength(1);
  expect(Object.fromEntries(profile.user_skills.map((s) => [s.name, s.skills?.name ?? null]))).toEqual({
    React: "React", k8s: "Kubernetes", "Obscure Tool": null,
  });
});

it("replaces lists on a second save", async () => {
  expect((await save({ skills: ["react", "Go"], education: [] })).error).toBeNull();
  const profile = await load();
  expect(profile.user_skills.map((s) => s.name).sort()).toEqual(["Go", "React"]);
  expect(profile.education).toEqual([]);
});

it("changes nothing when any part is invalid", async () => {
  const before = await load();
  const payload = { ...profileSchema.parse(profileFixture()), fullName: "Changed" };
  payload.education[0]!.graduationYear = 1200;
  expect((await user.client.rpc("save_profile", { payload })).error?.code).toBe("23514");
  expect(await load()).toEqual(before);
});

it("rejects scoring weights that do not total 100", async () => {
  const { error } = await user.client.from("user_preferences").update({ weight_skills: 90 }).eq("user_id", user.id);
  expect(error?.code).toBe("23514");
});

it("refuses anonymous callers", async () => {
  expect((await anonClient().rpc("save_profile", { payload: {} })).error).not.toBeNull();
});

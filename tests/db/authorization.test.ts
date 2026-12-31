import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminClient, anonClient, createUser, deleteUser, stack } from "../local-stack";

type User = Awaited<ReturnType<typeof createUser>>;
const admin = adminClient();
const db = new pg.Client({ connectionString: stack.dbUrl });
let alice: User, bob: User;
let sharedJob: string, aliceJob: string, aliceResume: string, aliceVersion: string, aliceApplication: string;

const job = (overrides: object = {}) => ({
  source_name: "manual" as const, external_job_id: crypto.randomUUID(), title: "Engineer", company: "RLS Fixture",
  application_url: `https://example.test/${crypto.randomUUID()}`, dedupe_key: "k", content_hash: "h", ...overrides,
});
const must = <T,>({ data, error }: { data: T; error: unknown }): NonNullable<T> => {
  if (error || data === null || data === undefined) throw error ?? new Error("no data");
  return data;
};

beforeAll(async () => {
  [alice, bob] = await Promise.all([createUser("alice"), createUser("bob"), db.connect()]);
  sharedJob = must(await admin.from("jobs").insert(job({ source_name: "greenhouse" })).select("id").single()).id;
  aliceJob = must(await alice.client.from("jobs").insert(job({ created_by: alice.id })).select("id").single()).id;
  aliceResume = must(
    await alice.client.from("resumes").insert({ user_id: alice.id, title: "Master", is_master: true }).select("id").single(),
  ).id;
  aliceVersion = must(
    await alice.client.from("resume_versions")
      .insert({ user_id: alice.id, resume_id: aliceResume, version: 1, content: {}, content_hash: "h" })
      .select("id").single(),
  ).id;
  aliceApplication = must(
    await alice.client.from("applications")
      .insert({ user_id: alice.id, job_id: sharedJob, company: "Acme", position: "Engineer", resume_version_id: aliceVersion })
      .select("id").single(),
  ).id;
});
afterAll(async () => {
  await admin.from("jobs").delete().eq("id", sharedJob);
  await Promise.all([deleteUser(alice.id), deleteUser(bob.id), db.end()]);
});

describe("every table", () => {
  it("has row level security enabled", async () => {
    const { rows } = await db.query(
      `select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity`,
    );
    expect(rows).toEqual([]);
  });
  it("grants anonymous visitors nothing", async () => {
    const { rows } = await db.query(
      `select table_name from information_schema.role_table_grants where grantee = 'anon' and table_schema = 'public'`,
    );
    expect(rows).toEqual([]);
    expect((await anonClient().from("jobs").select("id")).error).not.toBeNull();
  });
  it("indexes every foreign key", async () => {
    const { rows } = await db.query(`
      select c.conrelid::regclass::text as tbl, c.conname from pg_constraint c
      where c.contype = 'f' and c.connamespace = 'public'::regnamespace and not exists (
        select 1 from pg_index i where i.indrelid = c.conrelid and i.indkey[0] = any (c.conkey))`);
    expect(rows).toEqual([]);
  });
});

describe("personal data", () => {
  it("is invisible to other users", async () => {
    for (const table of ["profiles", "resumes", "resume_versions", "applications", "application_events"] as const) {
      const own = must(await alice.client.from(table).select("*"));
      expect(own.length, table).toBeGreaterThan(0);
      const seen = JSON.stringify(must(await bob.client.from(table).select("*")));
      expect(seen, table).not.toContain(alice.id);
    }
  });
  it("cannot be changed or created on another user's behalf", async () => {
    expect(must(await bob.client.from("applications").update({ notes: "x" }).eq("id", aliceApplication).select())).toEqual([]);
    expect(must(await bob.client.from("applications").delete().eq("id", aliceApplication).select())).toEqual([]);
    const insert = await bob.client.from("resumes").insert({ user_id: alice.id, title: "Forged" });
    expect(insert.error?.code).toBe("42501");
  });
  it("cannot be linked to by another user, even bypassing RLS", async () => {
    const { error } = await admin.from("applications")
      .insert({ user_id: bob.id, company: "X", position: "Y", resume_version_id: aliceVersion });
    expect(error?.code).toBe("23503");
  });
});

describe("jobs", () => {
  it("shares catalogue jobs but keeps manual ones private", async () => {
    const seen = must(await bob.client.from("jobs").select("id").in("id", [sharedJob, aliceJob]));
    expect(seen).toEqual([{ id: sharedJob }]);
    expect((await bob.client.from("saved_jobs").insert({ user_id: bob.id, job_id: sharedJob })).error).toBeNull();
    expect((await bob.client.from("saved_jobs").insert({ user_id: bob.id, job_id: aliceJob })).error?.code).toBe("42501");
  });
  it("lets only the service role write shared jobs", async () => {
    expect((await bob.client.from("jobs").insert(job({ source_name: "greenhouse" }))).error?.code).toBe("42501");
    expect(must(await bob.client.from("jobs").update({ title: "x" }).eq("id", sharedJob).select())).toEqual([]);
  });
});

describe("application history", () => {
  it("records status changes and cannot be forged", async () => {
    await alice.client.from("applications").update({ status: "applied" }).eq("id", aliceApplication);
    const events = must(
      await alice.client.from("application_events").select("from_status, to_status").eq("application_id", aliceApplication).order("created_at"),
    );
    expect(events).toEqual([
      { from_status: null, to_status: "interested" },
      { from_status: "interested", to_status: "applied" },
    ]);
    const forged = await alice.client.from("application_events")
      .insert({ user_id: alice.id, application_id: aliceApplication, to_status: "offer_received" });
    expect(forged.error?.code).toBe("42501");
  });
});

describe("resume files", () => {
  it("can only be read and written in the owner's folder", async () => {
    const file = new Blob(["%PDF-1.4"], { type: "application/pdf" });
    const path = `${alice.id}/cv.pdf`;
    expect((await alice.client.storage.from("resumes").upload(path, file)).error).toBeNull();
    expect((await bob.client.storage.from("resumes").download(path)).error).not.toBeNull();
    expect((await bob.client.storage.from("resumes").upload(`${alice.id}/evil.pdf`, file)).error).not.toBeNull();
    const html = new Blob(["<script>"], { type: "text/html" });
    expect((await alice.client.storage.from("resumes").upload(`${alice.id}/x.html`, html)).error).not.toBeNull();
    expect((await alice.client.storage.from("resumes").remove([path])).error).toBeNull();
  });
});

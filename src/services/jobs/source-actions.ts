"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { STARTER_SOURCES } from "@/config/starter-sources";
import { inngest, sourceSyncRequested } from "@/inngest/client";
import { createClient } from "@/lib/supabase/server";
import { ADAPTERS } from "./adapters";
import { parseBoardUrl } from "./adapters/board-url";
import { SourceError } from "./adapters/http";
import { addSource } from "./ingestion/add-source";
import { isAdmin } from "./source-queries";

export type SourceResult = { ok: boolean; message: string };

const PATH = "/dashboard/settings/sources";
const DENIED: SourceResult = { ok: false, message: "Only the owner of this installation can manage job sources." };

async function queue(ids: string[]): Promise<SourceResult> {
  if (ids.length === 0) return { ok: false, message: "There are no enabled sources to sync." };
  try {
    await inngest.send(ids.map((sourceId) => sourceSyncRequested.create({ sourceId })));
  } catch (error) {
    console.error("Queueing syncs failed", error);
    return {
      ok: false,
      message:
        process.env.NODE_ENV === "development"
          ? "The background worker isn't running. Start it with: npm run worker"
          : "The background worker can't be reached. Check the Inngest settings.",
    };
  }
  return { ok: true, message: ids.length === 1 ? "Sync started" : `${ids.length} syncs started` };
}

export async function addSourceAction(url: string, name: string): Promise<SourceResult> {
  if (!(await isAdmin())) return DENIED;
  const board = parseBoardUrl(url);
  if (!board) {
    return { ok: false, message: "Paste a Greenhouse, Lever or Ashby job board link, such as https://jobs.lever.co/company." };
  }
  let boardName: string | null;
  try {
    boardName = (await ADAPTERS[board.kind].checkBoard(board.identifier)).name;
  } catch (error) {
    return { ok: false, message: error instanceof SourceError ? `${error.message}.` : "The board sent an unexpected reply." };
  }
  const displayName = name.trim().slice(0, 120) || boardName || board.identifier;
  const result = await addSource(await createClient(), { ...board, name: displayName });
  if (result.error) {
    if (result.error.code === "23505") return { ok: false, message: "You already have this board." };
    console.error("Adding a source failed", result.error);
    return { ok: false, message: "The source was not added. Please try again." };
  }
  revalidatePath(PATH);
  const queued = await queue([result.id]);
  return { ok: true, message: queued.ok ? `${displayName} added. Its jobs are on the way.` : `${displayName} added. ${queued.message}` };
}

export async function addStarterSourcesAction(): Promise<SourceResult> {
  if (!(await isAdmin())) return DENIED;
  const db = await createClient();
  const ids: string[] = [];
  for (const board of STARTER_SOURCES) {
    const result = await addSource(db, board);
    if (result.id) ids.push(result.id);
    else if (result.error?.code !== "23505") {
      console.error("Adding a starter source failed", result.error);
      return { ok: false, message: `Stopped at ${board.name}. Please try again.` };
    }
  }
  revalidatePath(PATH);
  return queue(ids);
}

export async function setSourceEnabledAction(id: string, enabled: boolean): Promise<SourceResult> {
  if (!(await isAdmin())) return DENIED;
  const db = await createClient();
  const { error } = await db.from("job_sources").update({ enabled }).eq("id", z.uuid().parse(id));
  if (error) return { ok: false, message: "The change was not saved. Please try again." };
  revalidatePath(PATH);
  return { ok: true, message: enabled ? "Source turned on" : "Source turned off" };
}

export async function syncSourcesAction(id?: string): Promise<SourceResult> {
  if (!(await isAdmin())) return DENIED;
  if (id) return queue([z.uuid().parse(id)]);
  const db = await createClient();
  const { data, error } = await db.from("job_sources").select("id").eq("enabled", true);
  if (error) return { ok: false, message: "Could not load your sources. Please try again." };
  return queue(data.map((source) => source.id));
}

import { client } from "./account";
import { setSynced } from "./store";
import { recordsFrom, type Computer } from "./synced";

/** Talks to the account about computers and their days. Loaded only when logged in. */

let running: Promise<Computer[]> | null = null;

async function load(): Promise<Computer[]> {
  const supabase = await client();
  const { data: session } = await supabase.auth.getSession();
  const user = session.session?.user.id;
  if (!user) throw new Error("Not logged in");
  const { data, error } = await supabase.rpc("my_stats");
  if (error) throw error;
  const { computers, days } = data as {
    computers: Computer[];
    days: { tool: unknown; day: unknown }[];
  };
  // Logged out, or into another account, while this was on its way.
  const { data: now } = await supabase.auth.getSession();
  if (now.session?.user.id === user) setSynced({ user, computers, records: recordsFrom(days) });
  return computers;
}

/** Gets the newest stats from the account. */
export function refresh(): Promise<Computer[]> {
  running ??= load().finally(() => (running = null));
  return running;
}

export async function linkComputer(request: {
  hash: string;
  machine: string;
  name: string;
  folders: boolean;
}): Promise<string> {
  const { data, error } = await (
    await client()
  ).rpc("link_computer", {
    key_hash: request.hash,
    machine: request.machine,
    name: request.name,
    folders: request.folders,
  });
  if (error) throw error;
  return data as string;
}

export async function setFolders(id: string, keep: boolean) {
  const { error } = await (await client()).rpc("set_folders", { computer: id, keep });
  if (error) throw error;
  await refresh();
}

/** Deletes a computer and every day it sent. */
export async function removeComputer(id: string) {
  const { error } = await (await client()).from("computers").delete().eq("id", id);
  if (error) throw error;
  await refresh();
}

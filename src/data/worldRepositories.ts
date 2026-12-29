import AsyncStorage from '@react-native-async-storage/async-storage';

import { reviveAthletes } from '@/game/athletes';
import type { AthletesCommand, AthletesError, AthletesState } from '@/game/athletes';
import { reviveWorlds } from '@/game/worlds';
import type { WorldId, WorldsState } from '@/game/worlds';

import { isSupabaseConfigured } from './env';
import { getSupabase } from './supabaseClient';
import { readFunctionBody } from './supabaseRepository';

export const WORLDS_KEY = 'sportmotion/worlds/v1';
export const ATHLETES_KEY = 'sportmotion/athletes/v1';

async function readJson(key: string): Promise<unknown> {
  try {
    return JSON.parse((await AsyncStorage.getItem(key)) ?? 'null');
  } catch {
    return null;
  }
}
const writeJson = (key: string, value: unknown) => AsyncStorage.setItem(key, JSON.stringify(value));

export type AthletesReply =
  | { ok: true; state: AthletesState }
  | { ok: false; error: AthletesError | { code: string }; state?: AthletesState };

export const isWorldsOnline = isSupabaseConfigured;

async function invoke(name: string, body: Record<string, unknown>) {
  const { data, error } = await getSupabase().functions.invoke(name, { body });
  return readFunctionBody(data, error);
}

// ───────────────────────────── which world is active ─────────────────────────────

/** The saved selection, or null when nothing was ever saved. */
export async function loadWorlds(): Promise<WorldsState | null> {
  if (isWorldsOnline()) {
    try {
      const { data, error } = await getSupabase()
        .from('world_selection')
        .select('state')
        .maybeSingle();
      if (!error) {
        const worlds = data ? reviveWorlds(data.state) : null;
        if (worlds) await saveWorlds(worlds); // copy for the next offline start
        return worlds;
      }
    } catch {
      // offline: fall through to the local copy
    }
  }
  const stored = await readJson(WORLDS_KEY);
  return stored === null ? null : reviveWorlds(stored);
}

export const saveWorlds = (state: WorldsState): Promise<void> => writeJson(WORLDS_KEY, state);

/** Online, the server checks the rule of one switch a day and pauses / resumes the saves. */
export async function requestWorldSwitch(
  target: WorldId,
  today: string,
): Promise<{ ok: true; worlds: WorldsState } | { ok: false; code: string }> {
  try {
    const body = await invoke('world-switch', { target, today });
    if (body?.ok === true && body.worlds) return { ok: true, worlds: reviveWorlds(body.worlds) };
    return { ok: false, code: (body?.error as { code?: string } | undefined)?.code ?? 'network' };
  } catch {
    return { ok: false, code: 'network' };
  }
}

// ───────────────────────────── athletes' village ─────────────────────────────

export async function loadAthletes(): Promise<AthletesState | null> {
  if (isWorldsOnline()) {
    try {
      const { data, error } = await getSupabase()
        .from('athletes_states')
        .select('state')
        .maybeSingle();
      if (!error) return data ? reviveAthletes(data.state) : null;
    } catch {
      // offline: last known state
    }
  }
  return reviveAthletes(await readJson(ATHLETES_KEY));
}

export const saveAthletes = (state: AthletesState): Promise<void> => writeJson(ATHLETES_KEY, state);

export async function resetAthletes(today: string): Promise<void> {
  await AsyncStorage.removeItem(ATHLETES_KEY);
  if (isWorldsOnline())
    await invoke('athletes-command', { action: 'reset', today }).catch(() => null);
}

/** Sends a command to the server, which computes the authoritative state. */
export async function sendAthletes(
  command: AthletesCommand,
  today: string,
): Promise<AthletesReply> {
  try {
    const body = await invoke('athletes-command', { command, today });
    const state = reviveAthletes(body?.state) ?? undefined;
    if (body?.ok === true && state) return { ok: true, state };
    const error = (body?.error as { code: string } | undefined) ?? { code: 'network' };
    return { ok: false, error, state };
  } catch {
    return { ok: false, error: { code: 'network' } };
  }
}

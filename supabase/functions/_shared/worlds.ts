// The two worlds of a player, server side.
//
//   world-switch      first choice, then at most one switch a day; pauses one save, resumes the other
//   athletes-command  every mutation of the athletes' village (activities included)
import type { SupabaseClient } from '@supabase/supabase-js';

import { applyAthletes } from './game/athletes/reducer.ts';
import { processAthletes } from './game/athletes/server.ts';
import { createAthletesState, reviveAthletes } from './game/athletes/state.ts';
import type { AthletesState } from './game/athletes/state.ts';
import { applyCommand } from './game/engine/reducer.ts';
import { isPlausibleToday, reviveState } from './game/engine/server.ts';
import type { GameState } from './game/engine/state.ts';
import { chooseWorld, isWorldId, resumeStreak, reviveWorlds, switchWorld } from './game/worlds/index.ts';
import type { WorldId, WorldPause, WorldsState } from './game/worlds/index.ts';
import {
  CORS,
  MAX_ATTEMPTS,
  activeWorld,
  adminClient,
  authenticate,
  json,
  saveVersioned,
  serverEnv,
} from './handler.ts';

const TABLES: Record<WorldId, string> = { city: 'game_states', athletes: 'athletes_states' };
const fail = (status: number, code: string) => json(status, { ok: false, error: { code } });

interface Row {
  state: unknown;
  version: number;
}

async function load(admin: SupabaseClient, table: string, userId: string) {
  const { data, error } = await admin
    .from(table)
    .select('state, version')
    .eq('user_id', userId)
    .maybeSingle();
  return { row: data as Row | null, error };
}

/** Reads, transforms and stores one save, replaying on top of concurrent writes. */
async function updateSave(
  admin: SupabaseClient,
  world: WorldId,
  userId: string,
  change: (state: GameState | AthletesState) => GameState | AthletesState,
): Promise<boolean> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const { row, error } = await load(admin, TABLES[world], userId);
    if (error) return false;
    if (!row) return true; // never played: nothing to pause or resume
    const state =
      world === 'city' ? reviveState(row.state) : (reviveAthletes(row.state) ?? createAthletesState());
    const saved = await saveVersioned(admin, TABLES[world], userId, row, change(state));
    if (saved !== 'conflict') return saved === 'saved';
  }
  return false;
}

/** Settles the days missed so far, before the world stands still. */
const settle = (world: WorldId, today: string) => (state: GameState | AthletesState) => {
  const ctx = { today, rand: Math.random };
  const result =
    world === 'city'
      ? applyCommand(state as GameState, { type: 'tick' }, ctx)
      : applyAthletes(state as AthletesState, { type: 'tick' }, ctx);
  return result.ok ? result.state : state;
};

const resume = (pause: WorldPause, today: string) => (state: GameState | AthletesState) => ({
  ...state,
  streak: resumeStreak(state.streak, pause, today),
});

export interface WorldDeps {
  admin?: SupabaseClient;
  now?: () => number;
}

type Prepared = { admin: SupabaseClient; userId: string; body: Record<string, unknown> };

async function prepare(req: Request, deps: WorldDeps): Promise<Prepared | Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return fail(405, 'bad_request');
  const admin = deps.admin ?? adminClient();
  if (!admin) return fail(500, 'server_misconfigured');
  const userId = await authenticate(req, admin);
  if (!userId) return fail(401, 'unauthorized');
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  return body ? { admin, userId, body } : fail(400, 'bad_request');
}

// ───────────────────────────── world-switch ─────────────────────────────

export async function handleWorldSwitch(req: Request, deps: WorldDeps = {}): Promise<Response> {
  const prepared = await prepare(req, deps);
  if (prepared instanceof Response) return prepared;
  const { admin, userId, body } = prepared;
  const now = (deps.now ?? Date.now)();
  const { target, today } = body;
  if (!isWorldId(target)) return fail(400, 'bad_request');
  if (!isPlausibleToday(today, now)) return fail(400, 'bad_day');

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const { row, error } = await load(admin, 'world_selection', userId);
    if (error) return fail(500, 'storage');
    let current: WorldsState = reviveWorlds(row?.state ?? null);
    if (current.active === null) {
      // someone who already has a city is switching, not choosing for the first time
      const { row: city, error: cityError } = await load(admin, TABLES.city, userId);
      if (cityError) return fail(500, 'storage');
      const hasCity = city !== null && reviveState(city.state).onboardingDone;
      current = chooseWorld(current, hasCity ? 'city' : target);
    }

    let next = current;
    if (current.active !== target) {
      const change = switchWorld(current, today, now);
      if (!change) return fail(409, 'one_switch_per_day');
      // Saves first: replaying them is harmless if the selection below has to be retried.
      if (!(await updateSave(admin, current.active as WorldId, userId, settle(current.active as WorldId, today)))) {
        return fail(500, 'storage');
      }
      if (change.resumed && !(await updateSave(admin, target, userId, resume(change.resumed, today)))) {
        return fail(500, 'storage');
      }
      next = change.worlds;
    }
    const saved = await saveVersioned(admin, 'world_selection', userId, row, next);
    if (saved === 'error') return fail(500, 'storage');
    if (saved === 'saved') return json(200, { ok: true, worlds: next });
  }
  return fail(409, 'conflict');
}

// ───────────────────────────── athletes' village ─────────────────────────────

export interface AthletesComputed {
  status: number;
  body: { ok: boolean; state: AthletesState } & Record<string, unknown>;
}

/** Same contract as the city's `transact`. */
export async function transactAthletes(
  admin: SupabaseClient,
  userId: string,
  compute: (stored: unknown) => AthletesComputed,
): Promise<Response> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const { row, error } = await load(admin, TABLES.athletes, userId);
    if (error) return fail(500, 'storage');
    const response = compute(row?.state ?? null);
    if (response.status !== 200 || !response.body.ok) return json(response.status, response.body);
    const saved = await saveVersioned(admin, TABLES.athletes, userId, row, response.body.state);
    if (saved === 'error') return fail(500, 'storage');
    if (saved === 'saved') return json(200, response.body);
  }
  return fail(409, 'conflict');
}

export async function handleAthletes(req: Request, deps: WorldDeps = {}): Promise<Response> {
  const prepared = await prepare(req, deps);
  if (prepared instanceof Response) return prepared;
  const { admin, userId, body } = prepared;
  const worlds = await activeWorld(admin, userId);
  if (!worlds) return fail(500, 'storage');
  if (worlds.active !== 'athletes') return fail(409, 'world_inactive');

  const env = {
    ...serverEnv(),
    now: (deps.now ?? Date.now)(),
    activeSinceMs: worlds.switchedAtMs,
  };
  const reset = body.action === 'reset';
  return transactAthletes(admin, userId, (stored) =>
    reset
      ? processAthletes(null, { command: { type: 'tick' }, today: body.today }, env)
      : processAthletes(stored, body, env),
  );
}

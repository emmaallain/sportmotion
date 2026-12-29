import {
  isPlausibleToday,
  refuseActivity,
  sanitizeActivity,
  stravaActivitiesOfDay,
} from '../engine/server';
import type { ServerEnv, ServerErrorCode } from '../engine/server';
import type { StravaActivity } from '../integrations/strava';
import { applyAthletes } from './reducer';
import type { AthletesCommand, AthletesError, AthletesEvent } from './reducer';
import { createAthletesState, reviveAthletes } from './state';
import type { AthletesState } from './state';

export type AthletesResponse =
  | { status: 200; body: { ok: true; state: AthletesState; events: AthletesEvent[] } }
  | {
      status: 400 | 422;
      body: { ok: false; error: AthletesError | { code: ServerErrorCode }; state: AthletesState };
    };

/**
 * Server side of the athletes' village: same reducer as the app, untrusted request.
 *
 * Known limit: the score of a mini-game played on the phone cannot be verified. The reducer
 * still checks the right to play and caps the reward (2 silver a game, 3 games a day).
 */
export function processAthletes(
  stored: unknown,
  request: unknown,
  env: ServerEnv,
): AthletesResponse {
  const state = reviveAthletes(stored) ?? createAthletesState();
  const reject = (
    status: 400 | 422,
    error: AthletesError | { code: ServerErrorCode },
  ): AthletesResponse => ({ status, body: { ok: false, error, state } });

  const { command: raw, today } = (request ?? {}) as { command?: unknown; today?: unknown };
  if (!raw || typeof raw !== 'object') return reject(400, { code: 'bad_request' });
  if (!isPlausibleToday(today, env.now)) return reject(400, { code: 'bad_day' });
  const last = state.streak.lastSettledDay;
  if (last !== null && today < last) return reject(400, { code: 'bad_day' });

  let command = raw as AthletesCommand;
  if (command.type === 'add_activity') {
    const activity = sanitizeActivity(command.activity);
    if (!activity) return reject(400, { code: 'bad_request' });
    const refusal = refuseActivity(activity, today, env);
    if (refusal) return reject(422, { code: refusal });
    command = { type: 'add_activity', activity };
  }
  const result = applyAthletes(state, command, { today, rand: env.rand });
  if (!result.ok) return reject(422, result.error);
  return { status: 200, body: { ok: true, state: result.state, events: result.events } };
}

/** Applies the activities the server fetched from Strava itself. */
export function importStravaAthletes(
  stored: unknown,
  activities: readonly StravaActivity[],
  today: string,
  env: ServerEnv,
): { state: AthletesState; events: AthletesEvent[]; added: number } {
  let state = reviveAthletes(stored) ?? createAthletesState();
  const events: AthletesEvent[] = [];
  let added = 0;
  for (const activity of stravaActivitiesOfDay(activities, today, env.activeSinceMs)) {
    const result = applyAthletes(
      state,
      { type: 'add_activity', activity },
      { today, rand: env.rand },
    );
    if (!result.ok) continue;
    state = result.state;
    events.push(...result.events);
    added += 1;
  }
  return { state, events, added };
}

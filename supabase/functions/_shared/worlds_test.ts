// Tests of the two-world functions with an in-memory Supabase.
import { FakeDb } from './fake_supabase.ts';
import { handle } from './handler.ts';
import { handleAthletes, handleWorldSwitch } from './worlds.ts';

function assertEquals(actual: unknown, expected: unknown, message = ''): void {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) throw new Error(`${message} expected ${e}, got ${a}`);
}

const DAY = 86_400_000;
const NOW = Date.now();
const key = (offset = 0) => new Date(NOW + offset * DAY).toISOString().slice(0, 10);
const post = (body: unknown, token = 'good-token') =>
  new Request('http://localhost/', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });

const player = () => {
  const db = new FakeDb();
  const admin = db.client();
  return {
    db,
    go: (target: string, offset = 0) =>
      handleWorldSwitch(post({ target, today: key(offset) }), { admin, now: () => NOW + offset * DAY }),
    city: (command: unknown) => handle(post({ command, today: key() }), { admin }),
    village: (command: unknown, offset = 0) =>
      handleAthletes(post({ command, today: key(offset) }), { admin, now: () => NOW + offset * DAY }),
  };
};
const walk = (id: string, startMs: number) => ({
  type: 'add_activity',
  activity: { id, type: 'walk', source: 'healthkit', startMs, durationMin: 50, steps: 5000 },
});
const code = async (res: Response) => (await res.json()).error?.code;

Deno.test('needs a session and a known world', async () => {
  const { db, go } = player();
  const res = await handleWorldSwitch(post({ target: 'athletes', today: key() }, 'bad'), { admin: db.client() });
  assertEquals(res.status, 401);
  assertEquals((await go('moon')).status, 400);
  assertEquals((await go('city', 30)).status, 200, 'today follows the clock');
});

Deno.test('first choice, then one switch a day', async () => {
  const p = player();
  assertEquals((await (await p.go('athletes')).json()).worlds.active, 'athletes');
  assertEquals((await p.go('athletes')).status, 200, 'choosing again is harmless');
  assertEquals((await p.go('city')).status, 200);
  assertEquals(await code(await p.go('athletes')), 'one_switch_per_day');
  assertEquals((await p.go('athletes', 1)).status, 200);
});

Deno.test('an existing city is a switch away, not a first choice', async () => {
  const p = player();
  await p.city({ type: 'claim_starter_bonus' });
  await p.city({ type: 'finish_onboarding' });
  const worlds = (await (await p.go('athletes')).json()).worlds;
  assertEquals(worlds.paused.city.leftDay, key());
  assertEquals(await code(await p.go('city')), 'one_switch_per_day');
});

Deno.test('the paused world refuses commands', async () => {
  const p = player();
  assertEquals(await code(await p.village({ type: 'tick' })), 'world_inactive');
  await p.go('athletes');
  assertEquals(await code(await p.city({ type: 'claim_starter_bonus' })), 'world_inactive');
  assertEquals((await p.village({ type: 'choose_country', code: 'FR' })).status, 200);
});

Deno.test('the morning walk is not paid twice', async () => {
  const p = player();
  await p.city({ type: 'claim_starter_bonus' });
  await p.city({ type: 'finish_onboarding' });
  await p.go('athletes');
  assertEquals(await code(await p.village(walk('w1', NOW - 3_600_000))), 'activity_out_of_window');
  const res = await p.village(walk('w2', NOW + 1000));
  assertEquals((await res.json()).state.medals.silver, 2);
});

Deno.test('a paused streak is kept for a week away', async () => {
  const p = player();
  await p.go('athletes');
  const save = {
    ...(await (await p.village({ type: 'choose_country', code: 'FR' })).json()).state,
    streak: { count: 9, jokers: 0, lastSettledDay: key(-1), lastCompletedDay: key(-1), bestCount: 9 },
  };
  (p.db.tables.athletes_states?.[0] as { state: unknown }).state = save;
  await p.go('city');
  await p.go('athletes', 8);
  const res = await p.village({ type: 'tick' }, 8);
  assertEquals((await res.json()).state.streak.count, 9);
});

Deno.test('balances cannot be forged and scores are bounded', async () => {
  const p = player();
  await p.go('athletes');
  await p.village({ type: 'choose_country', code: 'FR' });
  assertEquals((await p.village({ type: 'end_attempt', score: 100 })).status, 422);
  assertEquals((await p.village({ type: 'grant', gold: 99 })).status, 422);
  assertEquals((await p.village({ type: 'unlock_site', site: 'arch' })).status, 422);
});

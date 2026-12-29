import { addDays, completeDay, settleMissedDays } from '../../economy';
import type { StreakState } from '../../economy';
import {
  INITIAL_WORLDS,
  belongsToActiveWorld,
  canSwitchWorld,
  chooseWorld,
  isNextPauseFree,
  resumeStreak,
  reviveWorlds,
  switchWorld,
} from '../index';

const D = '2026-05-01';
const day = (n: number) => addDays(D, n);
const streak = (over: Partial<StreakState> = {}): StreakState => ({
  count: 5,
  jokers: 0,
  lastSettledDay: day(-1),
  lastCompletedDay: day(-1),
  bestCount: 5,
  ...over,
});

describe('choosing and switching worlds', () => {
  it('the first choice is not a switch', () => {
    const w = chooseWorld(INITIAL_WORLDS, 'athletes');
    expect(w.active).toBe('athletes');
    expect(canSwitchWorld(w, D)).toBe(true);
    expect(chooseWorld(w, 'city')).toBe(w);
    expect(canSwitchWorld(INITIAL_WORLDS, D)).toBe(false);
  });

  it('allows one switch a day: coming back waits until tomorrow', () => {
    const first = switchWorld(chooseWorld(INITIAL_WORLDS, 'city'), D, 1000)!;
    expect(first.entered).toBe('athletes');
    expect(first.resumed).toBeNull();
    expect(switchWorld(first.worlds, D, 2000)).toBeNull();
    const back = switchWorld(first.worlds, day(1), 3000)!;
    expect(back.entered).toBe('city');
    expect(back.resumed).toEqual({ leftDay: D, free: true });
    expect(back.worlds.paused.city).toBeUndefined();
  });

  it('gives each world one free pause every 7 days', () => {
    let w = switchWorld(chooseWorld(INITIAL_WORLDS, 'city'), D, 0)!.worlds;
    w = switchWorld(w, day(1), 0)!.worlds;
    expect(isNextPauseFree(w, day(6))).toBe(false);
    expect(isNextPauseFree(w, day(7))).toBe(true);
    expect(switchWorld(w, day(2), 0)!.worlds.paused.city).toEqual({ leftDay: day(2), free: false });
  });

  it('only counts activities started after the switch', () => {
    const w = switchWorld(chooseWorld(INITIAL_WORLDS, 'city'), D, 5000)!.worlds;
    expect(belongsToActiveWorld(w, 4999)).toBe(false);
    expect(belongsToActiveWorld(w, 5000)).toBe(true);
    expect(belongsToActiveWorld(INITIAL_WORLDS, 0)).toBe(true);
  });

  it('ignores damaged saves', () => {
    expect(reviveWorlds({ version: 1, active: 'moon' })).toBe(INITIAL_WORLDS);
    expect(reviveWorlds(null)).toBe(INITIAL_WORLDS);
    expect(reviveWorlds({ version: 1, active: 'city' }).active).toBe('city');
  });
});

describe('resuming a paused world', () => {
  it('keeps the streak after a free pause, however long', () => {
    const back = resumeStreak(streak(), { leftDay: D, free: true }, day(40));
    expect(back.count).toBe(5);
    // the day of return is not judged either…
    expect(settleMissedDays(back, day(41)).broken).toBe(false);
    // …but can be completed, and the days after count normally
    expect(completeDay(back, day(40)).count).toBe(6);
    expect(settleMissedDays(back, day(42)).broken).toBe(true);
  });

  it('judges the day of departure when the pause is not free', () => {
    const pause = { leftDay: D, free: false };
    expect(resumeStreak(streak(), pause, day(3)).count).toBe(0);
    expect(resumeStreak(streak({ jokers: 1 }), pause, day(3))).toMatchObject({
      count: 5,
      jokers: 0,
    });
    // the day had been completed before leaving: nothing to judge
    expect(resumeStreak(streak({ lastSettledDay: D }), pause, day(3)).count).toBe(5);
  });
});

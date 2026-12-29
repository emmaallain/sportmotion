import { ATHLETES_PROFILES, simulateAthletes } from '../simulate-athletes';

const durations = (name: keyof typeof ATHLETES_PROFILES) => {
  const { reached } = simulateAthletes(ATHLETES_PROFILES[name]);
  return reached.map((day, i) => day - (reached[i - 1] ?? 0)) as [number, number, number];
};

describe("balancing of the athletes' village", () => {
  const regular = durations('regular');
  it('takes about 10 days, 4 weeks and 8 weeks for a regular player', () => {
    expect(regular[0]).toBeGreaterThanOrEqual(8);
    expect(regular[0]).toBeLessThanOrEqual(12);
    expect(regular[1]).toBeGreaterThanOrEqual(22);
    expect(regular[1]).toBeLessThanOrEqual(34);
    expect(regular[2]).toBeGreaterThanOrEqual(45);
    expect(regular[2]).toBeLessThanOrEqual(63);
  });
  it('mini-games speed things up but are never required', () => {
    const without = durations('noGames');
    expect(without).toHaveLength(3);
    expect(without[1]).toBeGreaterThan(regular[1]);
  });
});

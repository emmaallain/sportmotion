import AsyncStorage from '@react-native-async-storage/async-storage';

import { addSimulatedFullDay, addSimulatedSteps } from '@/activity/actions';
import { LOCAL_SAVE_KEY } from '@/data/localRepository';
import { ATHLETES_KEY, WORLDS_KEY } from '@/data/worldRepositories';
import { createAthletesState } from '@/game/athletes';
import { createInitialState } from '@/game/engine';
import { INITIAL_WORLDS } from '@/game/worlds';

import { flushAthletes, useAthletes } from '../athletesStore';
import { recordActivity } from '../activeDays';
import { nowMs } from '../clock';
import { flushSave, useGame } from '../gameStore';
import { useSettings } from '../settingsStore';
import { canSwitchNow, hydrateWorlds, selectWorld, switchActiveWorld } from '../worldActions';
import { refreshActiveDay } from '../worldActions';
import { useWorlds } from '../worldStore';

const city = () => useGame.getState().game;
const village = () => useAthletes.getState().village;
const active = () => useWorlds.getState().worlds.active;
const nextDay = (days = 1) => {
  useSettings.getState().shiftDay(days);
  refreshActiveDay();
};

beforeEach(async () => {
  await Promise.all([flushSave(), flushAthletes()]);
  await AsyncStorage.clear();
  useSettings.setState({ dayOffset: 0 });
  useWorlds.setState({ worlds: INITIAL_WORLDS, hydrated: false });
  useGame.setState({ game: createInitialState() });
  useAthletes.setState({ village: createAthletesState() });
});

describe('starting the app', () => {
  it('asks a new player to choose', async () => {
    await hydrateWorlds();
    expect(active()).toBeNull();
    await selectWorld('athletes');
    expect(active()).toBe('athletes');
  });

  it('opens an existing city exactly as it was, without asking', async () => {
    // a save written by the app before the second world existed
    const save = createInitialState();
    save.onboardingDone = true;
    save.starterBonusClaimed = true;
    save.balances = { ...save.balances, pulses: 1234, xp: 900 };
    save.city.items.push({ id: 'h1', itemId: 'village_house', x: 4, y: 4, rot: 0 });
    await AsyncStorage.setItem(LOCAL_SAVE_KEY, JSON.stringify(save));
    await hydrateWorlds();
    expect(active()).toBe('city');
    expect(city()).toEqual(save);
  });
});

describe('two separate adventures', () => {
  beforeEach(async () => {
    await hydrateWorlds();
    await selectWorld('city');
    useGame.getState().dispatch({ type: 'claim_starter_bonus' });
  });

  it('only pays the active world', async () => {
    addSimulatedFullDay();
    expect(city().streak.count).toBe(1);
    expect(village()).toEqual(createAthletesState());

    expect(await switchActiveWorld()).toBe('switched');
    useAthletes.getState().dispatch({ type: 'choose_country', code: 'FR' });
    const before = city();
    addSimulatedSteps(5000);
    expect(village().medals.silver).toBe(2);
    expect(city()).toBe(before);
  });

  it('does not pay the morning walk again after a switch', async () => {
    await switchActiveWorld();
    const { switchedAtMs } = useWorlds.getState().worlds;
    expect(switchedAtMs).toBeLessThanOrEqual(nowMs());
    // simulated activities are placed after the switch
    addSimulatedSteps(5000);
    const day = Object.values(village().days)[0];
    expect(day?.activities[0]?.startMs).toBeGreaterThanOrEqual(switchedAtMs!);
  });

  it('allows one switch a day', async () => {
    await switchActiveWorld();
    expect(canSwitchNow()).toBe(false);
    expect(await switchActiveWorld()).toBe('tomorrow');
    expect(active()).toBe('athletes');
    nextDay();
    expect(await switchActiveWorld()).toBe('switched');
    expect(active()).toBe('city');
  });

  it('pauses the world left behind: nothing is lost after a week away', async () => {
    addSimulatedFullDay();
    nextDay();
    addSimulatedFullDay();
    expect(city().streak.count).toBe(2);
    const { balances } = city();
    nextDay();
    await switchActiveWorld();
    nextDay(7);
    // restarting the app while away must not settle the city's days either
    await Promise.all([flushSave(), flushAthletes()]);
    await hydrateWorlds();
    expect(active()).toBe('athletes');
    expect(city().streak.count).toBe(2);

    await switchActiveWorld();
    expect(city().streak.count).toBe(2);
    expect(city().balances).toEqual(balances);
    addSimulatedFullDay();
    expect(city().streak.count).toBe(3);
  });

  it('judges the day of departure when the weekly free pause is used up', async () => {
    addSimulatedFullDay();
    nextDay();
    await switchActiveWorld(); // free
    nextDay();
    await switchActiveWorld(); // back in the city
    addSimulatedFullDay();
    expect(city().streak.count).toBe(2);
    nextDay();
    await switchActiveWorld(); // not free, and nothing done today
    nextDay();
    await switchActiveWorld();
    expect(city().streak.count).toBe(0);
  });

  it('keeps one save per world, and resets only one', async () => {
    await switchActiveWorld();
    useAthletes.getState().dispatch({ type: 'choose_country', code: 'JP' });
    await flushAthletes();
    expect(JSON.parse((await AsyncStorage.getItem(WORLDS_KEY))!).active).toBe('athletes');
    expect(JSON.parse((await AsyncStorage.getItem(ATHLETES_KEY))!).delegations).toEqual(['JP']);
    await useAthletes.getState().reset();
    expect(village().delegations).toEqual([]);
    expect(await AsyncStorage.getItem(ATHLETES_KEY)).toBeNull();
    expect(city().balances.pulses).toBe(200);
  });

  it('refuses the same activity twice in the village too', async () => {
    await switchActiveWorld();
    const activity = {
      id: 'x',
      type: 'yoga' as const,
      source: 'mock' as const,
      startMs: nowMs(),
      durationMin: 20,
    };
    expect(recordActivity(activity).ok).toBe(true);
    expect(recordActivity(activity, { silent: true }).ok).toBe(false);
  });
});

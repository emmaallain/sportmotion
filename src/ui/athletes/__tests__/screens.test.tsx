import { fireEvent, render, screen } from '@testing-library/react-native';

import { addSimulatedFullDay } from '@/activity/actions';
import CountryScreen from '@/app/country';
import GamesScreen from '@/app/games';
import SitesScreen from '@/app/sites';
import WorldsScreen from '@/app/worlds';
import ActivitiesScreen from '@/app/(tabs)/activities';
import ProgressScreen from '@/app/(tabs)/progress';
import QuestsScreen from '@/app/(tabs)/quests';
import { createAthletesState } from '@/game/athletes';
import type { AthletesState } from '@/game/athletes';
import { INITIAL_WORLDS } from '@/game/worlds';
import { t } from '@/i18n';
import { useAthletes } from '@/state/athletesStore';
import { useSettings } from '@/state/settingsStore';
import { useWorlds } from '@/state/worldStore';

const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  router: {
    back: jest.fn(),
    push: jest.fn(),
    replace: (path: string) => mockReplace(path),
    canGoBack: () => true,
  },
}));
jest.mock('@/audio', () => ({ playSfx: jest.fn() }));
let mockFinish: (() => void) | null = null;
jest.mock('@/render/lazy', () => ({
  spriteThumbnail: async () => null,
  GameCanvas: ({ onOver }: { onOver: () => void }) => {
    mockFinish = onOver;
    return null;
  },
}));

const start = (patch: Partial<AthletesState> = {}) => {
  useWorlds.setState({ worlds: { ...INITIAL_WORLDS, active: 'athletes' }, hydrated: true });
  useAthletes.setState({
    village: { ...createAthletesState(), delegations: ['FR'], ...patch },
  });
  useAthletes.getState().refreshDay();
};
const village = () => useAthletes.getState().village;

beforeEach(() => {
  mockReplace.mockClear();
  useSettings.setState({ demoEvening: true, dayOffset: 0, gamesHour: 18 });
  start();
});

it('chooses a world on installation', async () => {
  useWorlds.setState({ worlds: INITIAL_WORLDS });
  await render(<WorldsScreen />);
  expect(screen.getByTestId('world-start')).toBeDisabled();
  await fireEvent.press(screen.getByTestId('world-athletes'));
  await fireEvent.press(screen.getByTestId('world-start'));
  expect(useWorlds.getState().worlds.active).toBe('athletes');
});

it('finds a country whatever the accents, and welcomes it', async () => {
  start({ delegations: [] });
  await render(<CountryScreen />);
  await fireEvent.changeText(screen.getByTestId('country-search'), 'senegal');
  await fireEvent.press(screen.getByTestId('country-SN'));
  await fireEvent.press(screen.getByTestId('country-confirm'));
  expect(village().delegations).toEqual(['SN']);
  expect(mockReplace).toHaveBeenCalledWith('/');
});

it('builds from the list of sites', async () => {
  start({ medals: { bronze: 500, silver: 10, gold: 0 } });
  await render(<SitesScreen />);
  await fireEvent.press(screen.getByTestId('site-action-track'));
  expect(village().sites.track).toBe(0);
  await fireEvent.press(screen.getByTestId('site-action-track'));
  expect(village().sites.track).toBe(1);
  // the gym costs 10 silver, only 4 are left
  expect(screen.getByTestId('site-action-gym')).toBeDisabled();
  expect(screen.queryByTestId('site-action-pool')).toBeNull();
});

it('shows quests, progress and history of the village', async () => {
  addSimulatedFullDay();
  const { unmount } = await render(<QuestsScreen />);
  expect(screen.getAllByText(new RegExp(t.quests.done))).toHaveLength(3);
  expect(screen.getByTestId('quests-games')).toBeTruthy();
  await unmount();
  const progress = await render(<ProgressScreen />);
  expect(screen.getByLabelText(`${t.athletes.progress.gold_earned(13)} : 1 / 13`)).toBeTruthy();
  expect(screen.getByText('France')).toBeTruthy();
  await progress.unmount();
  await render(<ActivitiesScreen />);
  expect(screen.getAllByText(t.activityTypes.strength!).length).toBeGreaterThan(0);
});

describe('evening games', () => {
  it('stay closed before the opening hour', async () => {
    useSettings.setState({ demoEvening: false, gamesHour: 18 });
    jest.useFakeTimers({ now: new Date(2026, 5, 1, 15, 0), doNotFake: ['setTimeout'] });
    addSimulatedFullDay();
    await render(<GamesScreen />);
    expect(screen.getByText(t.athletes.games.opensAt(18))).toBeTruthy();
    expect(screen.queryByTestId('draw-games')).toBeNull();
    jest.useRealTimers();
  });

  it('ask for 5 000 steps', async () => {
    await render(<GamesScreen />);
    expect(screen.getByText(t.athletes.games.needSteps(5000))).toBeTruthy();
  });

  it('propose 3 games, count attempts and pay silver', async () => {
    addSimulatedFullDay();
    const { silver } = village().medals;
    await render(<GamesScreen />);
    await fireEvent.press(screen.getByTestId('draw-games'));
    expect(screen.getAllByTestId(/^offer-/)).toHaveLength(3);
    await fireEvent.press(screen.getByTestId('offer-minigolf'));
    await fireEvent.press(screen.getByTestId('start-attempt'));
    // quitting uses up the attempt
    await fireEvent.press(screen.getByTestId('game-quit'));
    expect(screen.getByText(new RegExp(t.athletes.games.attempts(2)))).toBeTruthy();
    useAthletes.getState().dispatch({ type: 'end_attempt', score: 85 });
    await fireEvent.press(await screen.findByTestId('finish-game'));
    expect(village().medals.silver).toBe(silver + 2);
    expect(mockFinish).not.toBeNull();
    expect(screen.getByTestId('draw-games')).toBeTruthy();
  });
});

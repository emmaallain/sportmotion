import { useEffect } from 'react';

import { playSfx } from '@/audio';
import { STAGES, flagEmoji } from '@/game/athletes';
import type { AthletesEvent } from '@/game/athletes';
import { t } from '@/i18n';
import { onAthletesError, onAthletesEvents } from '@/state/athletesStore';
import { useUi } from '@/state/uiStore';

import { MEDAL_ICONS, athletesErrorMessage, medalText } from './common';

const copy = t.athletes.toasts;

function handle(event: AthletesEvent): void {
  const ui = useUi.getState();
  switch (event.type) {
    case 'activity_counted':
      if (event.medals.bronze > 0) ui.flyPulses(event.medals.bronze, MEDAL_ICONS.bronze);
      ui.pushToast(copy.counted(medalText(event.medals)), 'success');
      if (event.reclassified) ui.pushToast(t.activities.reclassified, 'info');
      if (event.truncated) ui.pushToast(t.activities.truncated, 'warning');
      break;
    case 'quest_completed':
      playSfx('quest');
      ui.pushToast(t.celebrations.questDone(t.quests[event.quest]), 'success');
      break;
    case 'full_day':
      ui.celebrate({
        kind: 'full_day',
        title: t.celebrations.fullDay,
        body: copy.fullDay(event.streak),
      });
      break;
    case 'joker_used':
      ui.pushToast(t.celebrations.jokerUsed(event.count), 'info');
      break;
    case 'streak_broken':
      ui.pushToast(t.celebrations.streakReset, 'info');
      break;
    case 'site_unlocked':
      playSfx('purchase');
      ui.pushToast(copy.unlocked(t.athletes.sites[event.site]?.[0] ?? ''), 'success');
      break;
    case 'site_built':
      playSfx('place');
      ui.pushToast(copy.built(t.athletes.sites[event.site]?.[0] ?? '', event.level), 'success');
      break;
    case 'delegation_arrived':
      ui.pushToast(
        copy.arrived(flagEmoji(event.code), t.athletes.countries[event.code] ?? ''),
        'success',
      );
      break;
    case 'game_finished':
      if (event.silver > 0) playSfx('chest');
      ui.pushToast(
        t.athletes.games.finished(t.athletes.games.names[event.game] ?? '', event.silver),
        event.silver > 0 ? 'success' : 'info',
      );
      break;
    case 'recovered':
      playSfx('quest');
      ui.pushToast(t.athletes.games.recovered(event.silver), 'success');
      break;
    case 'stage_reached':
      playSfx('level_up');
      ui.celebrate({
        kind: 'era',
        title: copy.stageTitle(t.athletes.stages[STAGES[event.stage - 1]?.key ?? 'camp'] ?? ''),
        body: copy.stageBody,
      });
      break;
  }
}

/** Sounds, messages and celebrations of the athletes' village. */
export function VillageEffects() {
  useEffect(() => {
    const offEvents = onAthletesEvents((events) => events.forEach(handle));
    const offErrors = onAthletesError((error, command) => {
      if (command.type !== 'tick') {
        useUi.getState().pushToast(athletesErrorMessage(error), 'warning');
      }
    });
    return () => {
      offEvents();
      offErrors();
    };
  }, []);
  return null;
}

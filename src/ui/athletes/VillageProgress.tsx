import { StyleSheet, Text, View } from 'react-native';

import {
  DISCIPLINES,
  MAX_DISCIPLINE_LEVEL,
  STAGES,
  disciplineLevel,
  flagEmoji,
  minutesForLevel,
  stageProgress,
} from '@/game/athletes';
import type { StageRequirement } from '@/game/athletes';
import { t } from '@/i18n';
import { useAthletes } from '@/state/athletesStore';

import { Screen } from '../Screen';
import { Body, Card, ProgressBar, Title } from '../components';
import { colors, font, icons, spacing } from '../theme';
import { DISCIPLINE_ICONS } from './common';

const copy = t.athletes.progress;

function requirementLabel(r: StageRequirement): string {
  return r.type === 'sites_level' ? copy.sites_level(r.level) : copy[r.type](r.min);
}

export function VillageProgress() {
  const village = useAthletes((s) => s.village);
  const stage = STAGES[village.stage - 1];
  const next = STAGES[village.stage];

  return (
    <Screen>
      <Title>{t.progress.title}</Title>

      <Card style={styles.current}>
        <Body muted>{copy.current}</Body>
        <Text style={styles.stage}>🏟️ {t.athletes.stages[stage?.key ?? 'camp']}</Text>
        {next ? (
          <>
            <Text style={styles.strong}>{copy.next(t.athletes.stages[next.key] ?? '')}</Text>
            {stageProgress(village).map((p) => {
              const label = requirementLabel(p.requirement);
              return (
                <View
                  key={p.requirement.type}
                  style={styles.row}
                  accessible
                  accessibilityLabel={`${label} : ${p.current} / ${p.target}`}
                >
                  <Text style={[styles.check, p.done && styles.done]}>
                    {p.done ? icons.check : '○'}
                  </Text>
                  <Text style={styles.label}>{label}</Text>
                  <Text style={styles.strong}>
                    {p.current} / {p.target}
                  </Text>
                </View>
              );
            })}
          </>
        ) : (
          <Body>{copy.last}</Body>
        )}
      </Card>

      <Card>
        <Text style={styles.strong}>
          {copy.delegationsTitle} ({village.delegations.length})
        </Text>
        <View style={styles.flags}>
          {village.delegations.map((code) => (
            <View key={code} style={styles.country} accessible>
              <Text style={styles.flag}>{flagEmoji(code)}</Text>
              <Text style={styles.countryName}>{t.athletes.countries[code]}</Text>
            </View>
          ))}
        </View>
      </Card>

      <Card>
        <Text style={styles.strong}>{copy.disciplinesTitle}</Text>
        <Body muted>{copy.disciplinesBody}</Body>
        {DISCIPLINES.map((d) => {
          const minutes = village.training[d];
          const level = disciplineLevel(minutes);
          const from = minutesForLevel(level);
          const to = minutesForLevel(level + 1);
          const name = t.athletes.disciplines[d] ?? d;
          return (
            <View key={d} style={styles.discipline}>
              <View style={styles.row}>
                <Text style={styles.label}>
                  {DISCIPLINE_ICONS[d]} {name} — {t.common.levelShort(level)}
                </Text>
                <Body muted>{copy.assist(level * 5)}</Body>
              </View>
              <ProgressBar
                value={level >= MAX_DISCIPLINE_LEVEL ? 1 : (minutes - from) / (to - from)}
                color={colors.xp}
                height={8}
                label={name}
              />
            </View>
          );
        })}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  current: { borderColor: colors.primary, borderWidth: 2 },
  stage: { fontSize: font.title, fontWeight: '800', color: colors.text },
  strong: { fontSize: font.label, fontWeight: '800', color: colors.text },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 30 },
  check: { width: 20, fontSize: font.label, fontWeight: '800', color: colors.textMuted },
  done: { color: colors.success },
  label: { flex: 1, fontSize: font.body, color: colors.text, fontWeight: '600' },
  flags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  country: { alignItems: 'center', width: 84 },
  flag: { fontSize: 30 },
  countryName: { fontSize: font.small, color: colors.text, textAlign: 'center' },
  discipline: { gap: 4 },
});

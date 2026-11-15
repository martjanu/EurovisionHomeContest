import { router } from 'expo-router';
import { ChevronRight, CircleCheck, CircleDashed, Hourglass, Lock, Star } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText, Row, Screen } from '@/components/ui';
import { isFinalReady, isLocked, useAppState } from '@/data/store';
import { scorePlayer } from '@/domain/scoring';
import { useNow } from '@/hooks/use-now';
import { colors, spacing } from '@/theme';

const SHOW_ORDER = ['sf1', 'sf2', 'final'] as const;

export default function PredictionsScreen() {
  const { t } = useTranslation();
  const state = useAppState();
  const now = useNow();

  const mine = (state.me && state.predictions[state.me.id]) || {};
  const score = scorePlayer(mine, state.results);

  return (
    <Screen>
      {SHOW_ORDER.map((id) => {
        const show = state.shows[id];
        const locked = isLocked(show, now);
        const waiting = id === 'final' && !isFinalReady(state.shows);
        const showScore = score.byShow[id];

        const status = show.resultsPublished
          ? t('predictions.statusResults')
          : locked
            ? t('predictions.statusLocked')
            : waiting
              ? t('predictions.statusWaiting')
              : mine[id]
                ? t('predictions.predicted')
                : t('predictions.notPredicted');

        const StatusIcon = locked ? Lock : waiting ? Hourglass : mine[id] ? CircleCheck : CircleDashed;
        const statusColor = locked || waiting ? colors.textMuted : mine[id] ? colors.primary : colors.secondary;

        return (
          <Row
            key={id}
            onPress={() => router.push({ pathname: '/predict/[show]', params: { show: id } })}
            leading={<StatusIcon size={22} color={statusColor} />}
            trailing={
              <View style={styles.trailing}>
                {showScore?.golden ? <Star size={16} color={colors.gold} fill={colors.gold} /> : null}
                {show.resultsPublished ? (
                  <AppText style={styles.points}>
                    {t('common.points', { count: showScore?.points ?? 0 })}
                  </AppText>
                ) : null}
                <ChevronRight size={20} color={colors.textMuted} />
              </View>
            }>
            <AppText style={styles.name}>{t(`shows.${id}`)}</AppText>
            <AppText variant="caption" color={colors.textMuted}>
              {status}
            </AppText>
          </Row>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  trailing: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  points: { fontWeight: '700' },
  name: { fontWeight: '600' },
});

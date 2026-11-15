import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { FinalPredictionView, SemiPredictionView } from '@/components/prediction-view';
import { Notice, Screen, SectionTitle } from '@/components/ui';
import { allPlayers, isLocked, loadPlayer, useAppState } from '@/data/store';
import { useNow } from '@/hooks/use-now';

const SHOW_ORDER = ['sf1', 'sf2', 'final'] as const;

/** Another player's predictions. A show stays hidden until it is locked. */
export default function PlayerScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const state = useAppState();
  const now = useNow();

  useEffect(() => {
    if (id) loadPlayer(id);
  }, [id]);

  const player = allPlayers(state).find((candidate) => candidate.id === id);
  if (!player) return null;
  const predictions = state.predictions[player.id] ?? {};
  const isMe = player.id === state.me?.id;

  return (
    <Screen>
      <Stack.Screen options={{ title: player.name }} />
      {SHOW_ORDER.map((showId) => {
        const show = state.shows[showId];
        const visible = isMe || isLocked(show, now);
        return (
          <SectionBlock key={showId} title={t(`shows.${showId}`)}>
            {!visible ? (
              <Notice>{t('leaderboard.hiddenUntilLock')}</Notice>
            ) : showId === 'final' ? (
              <FinalPredictionView
                prediction={predictions.final}
                result={show.resultsPublished ? state.results.final : undefined}
              />
            ) : (
              <SemiPredictionView
                prediction={predictions[showId]}
                result={show.resultsPublished ? state.results[showId] : undefined}
              />
            )}
          </SectionBlock>
        );
      })}
    </Screen>
  );
}

function SectionBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <SectionTitle>{title}</SectionTitle>
      {children}
    </>
  );
}

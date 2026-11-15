import { Stack, useLocalSearchParams } from 'expo-router';
import { Check, Clock } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { CountryPickList, RankPicker } from '@/components/country';
import { FinalPredictionView, SemiPredictionView } from '@/components/prediction-view';
import { AppText, Button, Chip, Notice, ProgressDots, Screen } from '@/components/ui';
import { isFinalReady, isLocked, savePrediction, useAppState } from '@/data/store';
import { formatTimeLeft } from '@/domain/time';
import type { FinalShow, SemiShow, ShowId } from '@/domain/types';
import { useNow } from '@/hooks/use-now';
import { goBack } from '@/navigation';
import { colors, spacing } from '@/theme';

function isShowId(value: unknown): value is ShowId {
  return value === 'sf1' || value === 'sf2' || value === 'final';
}

export default function PredictScreen() {
  const { t } = useTranslation();
  const { show: param } = useLocalSearchParams<{ show: string }>();
  const state = useAppState();
  const now = useNow();

  if (!isShowId(param) || !state.me) return null;
  const show = state.shows[param];
  const mine = state.predictions[state.me.id] ?? {};
  const locked = isLocked(show, now);

  let body;
  if (show.kind === 'final' && !isFinalReady(state.shows)) {
    body = (
      <Screen>
        <Notice>{t('final.waiting')}</Notice>
      </Screen>
    );
  } else if (locked) {
    body = (
      <Screen>
        {show.kind === 'semi' ? (
          <SemiPredictionView
            prediction={mine[show.id]}
            result={show.resultsPublished ? state.results[show.id] : undefined}
          />
        ) : (
          <FinalPredictionView
            prediction={mine.final}
            result={show.resultsPublished ? state.results.final : undefined}
          />
        )}
      </Screen>
    );
  } else if (show.kind === 'semi') {
    body = <SemiForm show={show} initial={mine[show.id]?.eliminated ?? []} now={now} />;
  } else {
    body = (
      <FinalForm
        show={show}
        initialTop10={mine.final?.top10 ?? []}
        initialBottom3={mine.final?.bottom3 ?? []}
        now={now}
      />
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: t(`shows.${show.id}`) }} />
      {body}
    </>
  );
}

function TimeLeft({ locksAt, now }: { locksAt: string | null; now: number }) {
  const { t } = useTranslation();
  if (!locksAt) return null;
  return (
    <Chip
      icon={Clock}
      color={colors.secondary}
      label={formatTimeLeft(new Date(locksAt).getTime() - now, t)}
    />
  );
}

function SemiForm({ show, initial, now }: { show: SemiShow; initial: string[]; now: number }) {
  const { t } = useTranslation();
  const [picked, setPicked] = useState(initial);
  const [showError, setShowError] = useState(false);
  const complete = picked.length === show.eliminatedCount;

  async function save() {
    if (!complete) {
      setShowError(true);
      return;
    }
    await savePrediction(show.id, { eliminated: picked });
    goBack('/predictions');
  }

  return (
    <Screen
      footer={
        <>
          {showError && !complete ? (
            <Notice tone="error">{t('semi.pickExactly', { count: show.eliminatedCount })}</Notice>
          ) : null}
          <Button label={t('common.save')} icon={Check} onPress={save} />
        </>
      }>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <AppText variant="title">{t('semi.question')}</AppText>
          <AppText variant="caption" color={colors.textMuted}>
            {t('semi.progress', { picked: picked.length, total: show.eliminatedCount })}
          </AppText>
        </View>
        <TimeLeft locksAt={show.locksAt} now={now} />
      </View>
      <ProgressDots total={show.eliminatedCount} filled={picked.length} />
      <CountryPickList
        entries={show.entries}
        selected={picked}
        max={show.eliminatedCount}
        onChange={setPicked}
      />
    </Screen>
  );
}

function FinalForm({
  show,
  initialTop10,
  initialBottom3,
  now,
}: {
  show: FinalShow;
  initialTop10: string[];
  initialBottom3: string[];
  now: number;
}) {
  const { t } = useTranslation();
  const [top10, setTop10] = useState(initialTop10);
  const [bottom3, setBottom3] = useState(initialBottom3);
  const [section, setSection] = useState<'top10' | 'bottom3'>('top10');
  const [showError, setShowError] = useState(false);
  const complete = top10.length === 10 && bottom3.length === 3;

  async function save() {
    if (!complete) {
      setShowError(true);
      return;
    }
    await savePrediction('final', { top10, bottom3 });
    goBack('/predictions');
  }

  return (
    <Screen
      footer={
        <>
          {showError && top10.length !== 10 ? (
            <Notice tone="error">{t('final.needTop10', { picked: top10.length })}</Notice>
          ) : null}
          {showError && bottom3.length !== 3 ? (
            <Notice tone="error">{t('final.needBottom3', { picked: bottom3.length })}</Notice>
          ) : null}
          <Button label={t('common.save')} icon={Check} onPress={save} />
        </>
      }>
      <View style={styles.header}>
        <View style={styles.sections}>
          <Chip
            label={`${t('final.top10')} · ${top10.length}/10`}
            selected={section === 'top10'}
            onPress={() => setSection('top10')}
          />
          <Chip
            label={`${t('final.bottom3')} · ${bottom3.length}/3`}
            selected={section === 'bottom3'}
            onPress={() => setSection('bottom3')}
          />
        </View>
        <TimeLeft locksAt={show.locksAt} now={now} />
      </View>

      {section === 'top10' ? (
        <>
          <Notice>{t('final.top10Hint')}</Notice>
          <RankPicker entries={show.entries} value={top10} max={10} onChange={setTop10} exclude={bottom3} />
        </>
      ) : (
        <>
          <Notice>{t('final.bottom3Hint')}</Notice>
          <CountryPickList
            entries={show.entries.filter((code) => !top10.includes(code))}
            selected={bottom3}
            max={3}
            onChange={setBottom3}
          />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  headerText: { flex: 1 },
  sections: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});

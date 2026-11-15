import { Stack, useLocalSearchParams } from 'expo-router';
import { Lock, Megaphone } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { confirm } from '@/components/confirm';
import { CountryPickList, RankPicker } from '@/components/country';
import { Button, Chip, Notice, Screen, SectionTitle, TextField } from '@/components/ui';
import {
  isFinalReady,
  publishResult,
  saveDraftResult,
  setLockTime,
  useAppState,
} from '@/data/store';
import { formatLocalDateTime, parseLocalDateTime } from '@/domain/time';
import type { ShowId } from '@/domain/types';
import { colors } from '@/theme';

function isShowId(value: unknown): value is ShowId {
  return value === 'sf1' || value === 'sf2' || value === 'final';
}

/** Results are saved as a draft on every change and reach players only after publishing. */
export default function AdminShowScreen() {
  const { t } = useTranslation();
  const { show: param } = useLocalSearchParams<{ show: string }>();
  const state = useAppState();
  const showId = isShowId(param) ? param : 'sf1';
  const show = state.shows[showId];

  const [lockText, setLockText] = useState(() => formatLocalDateTime(show.locksAt));
  const [lockInvalid, setLockInvalid] = useState(false);
  const [showError, setShowError] = useState(false);
  const [justPublished, setJustPublished] = useState(false);

  const waitingForSemis = show.kind === 'final' && !isFinalReady(state.shows);
  const eliminated = show.kind === 'semi' ? (state.drafts[show.id]?.eliminated ?? []) : [];
  const ranking = state.drafts.final?.ranking ?? [];
  const complete =
    show.kind === 'semi'
      ? eliminated.length === show.eliminatedCount
      : ranking.length === show.entries.length && show.entries.length > 0;

  function commitLockTime() {
    const iso = parseLocalDateTime(lockText);
    setLockInvalid(!iso);
    if (iso) setLockTime(show.id, iso);
  }

  function lockNow() {
    const iso = new Date().toISOString();
    setLockTime(show.id, iso);
    setLockText(formatLocalDateTime(iso));
    setLockInvalid(false);
  }

  function publish() {
    if (!complete) {
      setShowError(true);
      return;
    }
    confirm(t('admin.publishConfirm'), t('admin.publish'), t('common.cancel'), async () => {
      await publishResult(show.id);
      setJustPublished(true);
    });
  }

  return (
    <Screen
      footer={
        waitingForSemis ? undefined : (
          <>
            {showError && !complete ? (
              <Notice tone="error">
                {show.kind === 'semi'
                  ? t('admin.needEliminated', { count: show.eliminatedCount })
                  : t('admin.needRanking', { count: show.entries.length })}
              </Notice>
            ) : null}
            {justPublished ? <Notice>{t('admin.publishedToast')}</Notice> : null}
            <Button
              label={show.resultsPublished ? t('admin.republish') : t('admin.publish')}
              icon={Megaphone}
              onPress={publish}
            />
          </>
        )
      }>
      <Stack.Screen options={{ title: t(`shows.${show.id}`) }} />

      <Chip
        label={show.resultsPublished ? t('admin.published') : t('admin.draft')}
        color={show.resultsPublished ? colors.primary : colors.textMuted}
      />

      <SectionTitle hint={t('admin.lockTimeHint')}>{t('admin.lockTime')}</SectionTitle>
      <TextField
        value={lockText}
        onChangeText={setLockText}
        onBlur={commitLockTime}
        onSubmitEditing={commitLockTime}
        placeholder={t('admin.lockTimeHint')}
        autoCorrect={false}
        returnKeyType="done"
      />
      {lockInvalid ? <Notice tone="error">{t('admin.lockTimeInvalid')}</Notice> : null}
      <Button label={t('admin.lockNow')} icon={Lock} variant="outline" onPress={lockNow} />

      {waitingForSemis ? (
        <Notice>{t('admin.finalWaiting')}</Notice>
      ) : show.kind === 'semi' ? (
        <>
          <SectionTitle hint={t('semi.progress', { picked: eliminated.length, total: show.eliminatedCount })}>
            {t('admin.markEliminated')}
          </SectionTitle>
          <CountryPickList
            entries={show.entries}
            selected={eliminated}
            max={show.eliminatedCount}
            onChange={(next) => {
              setJustPublished(false);
              saveDraftResult(show.id, { eliminated: next });
            }}
          />
        </>
      ) : (
        <>
          <SectionTitle hint={t('semi.progress', { picked: ranking.length, total: show.entries.length })}>
            {t('admin.setRanking')}
          </SectionTitle>
          <RankPicker
            entries={show.entries}
            value={ranking}
            max={show.entries.length}
            onChange={(next) => {
              setJustPublished(false);
              saveDraftResult('final', { ranking: next });
            }}
          />
        </>
      )}
    </Screen>
  );
}

import { Stack, useLocalSearchParams } from 'expo-router';
import { Check, Circle, Lock, Megaphone, Minus, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { confirm } from '@/components/confirm';
import { CountryPickList, Flag, RankPicker, useCountryName } from '@/components/country';
import { AppText, Button, Chip, Notice, Row, Screen, SectionTitle, TextField } from '@/components/ui';
import {
  isFinalReady,
  publishResult,
  saveDraftResult,
  setEliminatedCount,
  setLockTime,
  toggleEntry,
  useAppState,
} from '@/data/store';
import { countryCodes } from '@/domain/countries';
import { formatLocalDateTime, parseLocalDateTime } from '@/domain/time';
import type { Show, ShowId } from '@/domain/types';
import { colors, spacing } from '@/theme';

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

  const [section, setSection] = useState<'results' | 'lineup'>(
    show.entries.length === 0 ? 'lineup' : 'results',
  );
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

  const canPublish = section === 'results' && !waitingForSemis;

  return (
    <Screen
      footer={
        canPublish ? (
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
        ) : undefined
      }>
      <Stack.Screen options={{ title: t(`shows.${show.id}`) }} />

      <View style={styles.sections}>
        <Chip
          label={t('admin.results')}
          selected={section === 'results'}
          onPress={() => setSection('results')}
        />
        <Chip
          label={t('admin.lineup')}
          selected={section === 'lineup'}
          onPress={() => setSection('lineup')}
        />
        <View style={styles.status}>
          <Chip
            label={show.resultsPublished ? t('admin.published') : t('admin.draft')}
            color={show.resultsPublished ? colors.primary : colors.textMuted}
          />
        </View>
      </View>

      {section === 'lineup' ? (
        <Lineup show={show} />
      ) : (
        <>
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
              <SectionTitle
                hint={t('semi.progress', { picked: eliminated.length, total: show.eliminatedCount })}>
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
              <SectionTitle
                hint={t('semi.progress', { picked: ranking.length, total: show.entries.length })}>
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
        </>
      )}
    </Screen>
  );
}

/** Which countries take part in the show, and for semi-finals how many of them go out. */
function Lineup({ show }: { show: Show }) {
  const { t } = useTranslation();
  const name = useCountryName();
  const sorted = [...countryCodes].sort((a, b) => name(a).localeCompare(name(b)));

  return (
    <>
      {show.kind === 'semi' ? (
        <Row
          trailing={
            <View style={styles.stepper}>
              <StepButton
                label={t('admin.decrease')}
                onPress={() => setEliminatedCount(show.id, Math.max(1, show.eliminatedCount - 1))}>
                <Minus size={18} color={colors.text} />
              </StepButton>
              <AppText style={styles.count}>{show.eliminatedCount}</AppText>
              <StepButton
                label={t('admin.increase')}
                onPress={() => setEliminatedCount(show.id, show.eliminatedCount + 1)}>
                <Plus size={18} color={colors.text} />
              </StepButton>
            </View>
          }>
          <AppText>{t('admin.eliminatedCount')}</AppText>
        </Row>
      ) : (
        <Notice>{t('admin.lineupFinalHint')}</Notice>
      )}

      <SectionTitle>{t('admin.lineupCount', { count: show.entries.length })}</SectionTitle>
      {sorted.map((code) => {
        const included = show.entries.includes(code);
        return (
          <Row
            key={code}
            onPress={() => toggleEntry(show.id, code)}
            selected={included}
            accessibilityLabel={name(code)}
            borderColor={included ? colors.primary : colors.line}
            leading={<Flag code={code} />}
            trailing={
              included ? (
                <Check size={22} color={colors.primary} />
              ) : (
                <Circle size={22} color={colors.textMuted} />
              )
            }>
            <AppText>{name(code)}</AppText>
          </Row>
        );
      })}
    </>
  );
}

function StepButton({
  label,
  onPress,
  children,
}: {
  label: string;
  onPress: () => void;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={styles.stepButton}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sections: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  status: { marginLeft: 'auto' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stepButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: { minWidth: 20, textAlign: 'center', fontWeight: '700' },
});

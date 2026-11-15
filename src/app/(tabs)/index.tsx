import { router } from 'expo-router';
import { ChevronRight, Clock, Lock, LogIn, Pencil, Plus, Users } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Card, Chip, Notice, Row, Screen, SectionTitle } from '@/components/ui';
import { isFinalReady, isLocked, myRooms, useAppState } from '@/data/store';
import { formatTimeLeft } from '@/domain/time';
import { useNow } from '@/hooks/use-now';
import { colors, spacing } from '@/theme';

const SHOW_ORDER = ['sf1', 'sf2', 'final'] as const;

export default function HomeScreen() {
  const { t } = useTranslation();
  const state = useAppState();
  const now = useNow();

  const nextShow = SHOW_ORDER.map((id) => state.shows[id]).find((show) => !isLocked(show, now));
  const waitingForFinalists = nextShow?.kind === 'final' && !isFinalReady(state.shows);
  const hasPrediction = nextShow && state.me ? !!state.predictions[state.me.id]?.[nextShow.id] : false;
  const rooms = myRooms(state);

  return (
    <Screen>
      {state.backend === 'demo' ? <Notice>{t('common.demoBanner')}</Notice> : null}

      <Card>
        <AppText variant="caption" color={colors.textMuted}>
          {t('home.nextShow')}
        </AppText>
        {nextShow ? (
          <>
            <View style={styles.cardHeader}>
              <AppText variant="heading">{t(`shows.${nextShow.id}`)}</AppText>
              {nextShow.locksAt ? (
                <Chip
                  icon={Clock}
                  color={colors.secondary}
                  label={formatTimeLeft(new Date(nextShow.locksAt).getTime() - now, t)}
                />
              ) : null}
            </View>
            {waitingForFinalists ? (
              <Notice>{t('final.waiting')}</Notice>
            ) : (
              <Button
                label={hasPrediction ? t('home.editPrediction') : t('home.predict')}
                icon={hasPrediction ? Pencil : undefined}
                onPress={() =>
                  router.push({ pathname: '/predict/[show]', params: { show: nextShow.id } })
                }
              />
            )}
          </>
        ) : (
          <View style={styles.cardHeader}>
            <AppText variant="title">{t('home.allDone')}</AppText>
            <Lock size={20} color={colors.textMuted} />
          </View>
        )}
      </Card>

      <SectionTitle>{t('home.myRooms')}</SectionTitle>
      {rooms.length === 0 ? <Notice>{t('home.noRooms')}</Notice> : null}
      {rooms.map((room) => (
        <Row
          key={room.id}
          onPress={() => router.push({ pathname: '/rooms/[id]', params: { id: room.id } })}
          leading={<Users size={20} color={colors.primary} />}
          trailing={<ChevronRight size={20} color={colors.textMuted} />}>
          <AppText numberOfLines={1}>{room.name}</AppText>
          <AppText variant="caption" color={colors.textMuted}>
            {t('home.members', { count: room.memberIds.length })}
          </AppText>
        </Row>
      ))}

      <View style={styles.actions}>
        <Button
          label={t('home.createRoom')}
          icon={Plus}
          variant="outline"
          style={styles.action}
          onPress={() => router.push('/rooms/new')}
        />
        <Button
          label={t('home.joinRoom')}
          icon={LogIn}
          variant="outline"
          style={styles.action}
          onPress={() => router.push('/rooms/join')}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  action: { flex: 1 },
});

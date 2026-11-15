import { Star } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { LeaderboardRow, ShowId } from '@/domain/types';
import { colors, spacing } from '@/theme';

import { AppText, Notice, Row } from './ui';

export function LeaderboardList({
  rows,
  myId,
  latestShow,
  onPressPlayer,
}: {
  rows: LeaderboardRow[];
  myId?: string;
  /** Most recently published show; its points are shown as the gain next to the total. */
  latestShow?: ShowId;
  onPressPlayer?: (playerId: string) => void;
}) {
  const { t } = useTranslation();
  if (!latestShow) return <Notice>{t('leaderboard.empty')}</Notice>;

  return (
    <View style={styles.list}>
      {rows.map(({ profile, score, rank }) => {
        const isMe = profile.id === myId;
        const isLeader = rank === 1 && score.total > 0;
        const gain = score.byShow[latestShow]?.points ?? 0;
        return (
          <Row
            key={profile.id}
            onPress={onPressPlayer ? () => onPressPlayer(profile.id) : undefined}
            accessibilityLabel={`${t('leaderboard.rank', { rank })}, ${profile.name}, ${t('common.points', { count: score.total })}`}
            borderColor={isMe ? colors.primary : colors.line}
            leading={
              <View
                style={[
                  styles.rank,
                  isLeader && { backgroundColor: colors.gold },
                  isMe && !isLeader && { backgroundColor: colors.primary },
                ]}>
                <AppText
                  variant="caption"
                  color={isLeader ? colors.onGold : isMe ? colors.onPrimary : colors.text}
                  style={styles.rankText}>
                  {rank}
                </AppText>
              </View>
            }
            trailing={
              <View style={styles.points}>
                {gain > 0 ? (
                  <AppText variant="caption" color={colors.secondary}>
                    +{gain}
                  </AppText>
                ) : null}
                <AppText style={styles.total}>{score.total}</AppText>
              </View>
            }>
            <View style={styles.name}>
              <AppText numberOfLines={1} style={isMe && styles.me}>
                {profile.name}
                {isMe ? ` (${t('common.you')})` : ''}
              </AppText>
              {Array.from({ length: score.goldenCount }, (_, index) => (
                <Star key={index} size={14} color={colors.gold} fill={colors.gold} />
              ))}
            </View>
          </Row>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  rank: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankText: { fontWeight: '700' },
  points: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  total: { fontWeight: '700', minWidth: 24, textAlign: 'right' },
  name: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  me: { fontWeight: '600' },
});

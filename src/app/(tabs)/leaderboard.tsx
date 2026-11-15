import { router } from 'expo-router';
import { Globe, Users } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet } from 'react-native';

import { LeaderboardList } from '@/components/leaderboard-list';
import { Chip, Screen } from '@/components/ui';
import { latestPublishedShow, leaderboardFor, myRooms, useAppState } from '@/data/store';
import { spacing } from '@/theme';

export default function LeaderboardScreen() {
  const { t } = useTranslation();
  const state = useAppState();
  const rooms = myRooms(state);
  // null is the global leaderboard.
  const [roomId, setRoomId] = useState<string | null>(null);
  const room = rooms.find((candidate) => candidate.id === roomId);

  return (
    <Screen>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        <Chip
          label={t('leaderboard.global')}
          icon={Globe}
          selected={!room}
          onPress={() => setRoomId(null)}
        />
        {rooms.map((candidate) => (
          <Chip
            key={candidate.id}
            label={candidate.name}
            icon={Users}
            selected={candidate.id === room?.id}
            onPress={() => setRoomId(candidate.id)}
          />
        ))}
      </ScrollView>

      <LeaderboardList
        rows={leaderboardFor(state, room?.memberIds)}
        myId={state.me?.id}
        latestShow={latestPublishedShow(state.shows)}
        onPressPlayer={(id) => router.push({ pathname: '/player/[id]', params: { id } })}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  filters: { gap: spacing.sm, paddingBottom: spacing.sm },
});

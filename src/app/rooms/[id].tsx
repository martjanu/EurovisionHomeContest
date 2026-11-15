import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Globe, Lock, LogIn, LogOut, Share2, Trash2, UserMinus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, Share, StyleSheet, View } from 'react-native';

import { confirm } from '@/components/confirm';
import { LeaderboardList } from '@/components/leaderboard-list';
import { AppText, Button, Chip, Notice, Row, Screen, SectionTitle } from '@/components/ui';
import {
  allPlayers,
  deleteRoom,
  joinPublicRoom,
  latestPublishedShow,
  leaderboardFor,
  removeMember,
  useAppState,
} from '@/data/store';
import { goBack } from '@/navigation';
import { colors, spacing } from '@/theme';

export default function RoomScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const state = useAppState();
  const room = state.rooms.find((candidate) => candidate.id === id);
  const myId = state.me?.id;

  if (!room || !myId) {
    return (
      <Screen>
        <Stack.Screen options={{ title: '' }} />
        <Notice>{t('rooms.notFound')}</Notice>
      </Screen>
    );
  }

  const isMember = room.memberIds.includes(myId);
  const isHost = room.hostId === myId;
  const members = allPlayers(state).filter((player) => room.memberIds.includes(player.id));

  function invite() {
    // Sharing is unavailable in some browsers; the code stays visible on screen either way.
    Share.share({ message: t('rooms.inviteMessage', { name: room!.name, code: room!.code }) }).catch(
      () => {},
    );
  }

  const footer = !isMember ? (
    <Button label={t('rooms.join')} icon={LogIn} onPress={() => joinPublicRoom(room.id)} />
  ) : isHost ? (
    <Button
      label={t('rooms.delete')}
      icon={Trash2}
      variant="danger"
      onPress={() =>
        confirm(t('rooms.deleteConfirm'), t('rooms.delete'), t('common.cancel'), () => {
          deleteRoom(room.id);
          goBack('/');
        })
      }
    />
  ) : (
    <Button
      label={t('rooms.leave')}
      icon={LogOut}
      variant="outline"
      onPress={() => {
        removeMember(room.id, myId);
        goBack('/');
      }}
    />
  );

  return (
    <Screen footer={footer}>
      <Stack.Screen options={{ title: room.name }} />

      <View style={styles.meta}>
        <Chip
          icon={room.isPublic ? Globe : Lock}
          label={room.isPublic ? t('rooms.public') : t('rooms.codeLabel', { code: room.code })}
        />
        {isMember ? (
          <Chip icon={Share2} color={colors.primary} label={t('rooms.invite')} onPress={invite} />
        ) : null}
      </View>

      <LeaderboardList
        rows={leaderboardFor(state, room.memberIds)}
        myId={myId}
        latestShow={latestPublishedShow(state.shows)}
        onPressPlayer={
          isMember ? (playerId) => router.push({ pathname: '/player/[id]', params: { id: playerId } }) : undefined
        }
      />

      {isHost ? (
        <>
          <SectionTitle>{t('rooms.removeMember')}</SectionTitle>
          {members
            .filter((member) => member.id !== room.hostId)
            .map((member) => (
              <Row
                key={member.id}
                trailing={
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${t('rooms.removeMember')}: ${member.name}`}
                    hitSlop={10}
                    onPress={() =>
                      confirm(
                        t('rooms.removeConfirm', { name: member.name }),
                        t('rooms.removeMember'),
                        t('common.cancel'),
                        () => removeMember(room.id, member.id),
                      )
                    }>
                    <UserMinus size={20} color={colors.secondary} />
                  </Pressable>
                }>
                <AppText>{member.name}</AppText>
              </Row>
            ))}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.xs },
});

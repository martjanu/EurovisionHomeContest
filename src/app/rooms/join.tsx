import { router, Stack } from 'expo-router';
import { ChevronRight, LogIn, Users } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AppText, Button, Notice, Row, Screen, SectionTitle, TextField } from '@/components/ui';
import { joinRoomByCode, useAppState } from '@/data/store';
import { colors } from '@/theme';

export default function JoinRoomScreen() {
  const { t } = useTranslation();
  const state = useAppState();
  const [code, setCode] = useState('');
  const [notFound, setNotFound] = useState(false);

  const myId = state.me?.id ?? '';
  const publicRooms = state.rooms.filter((room) => room.isPublic && !room.memberIds.includes(myId));

  async function submit() {
    const room = await joinRoomByCode(code);
    if (!room) {
      setNotFound(true);
      return;
    }
    router.replace({ pathname: '/rooms/[id]', params: { id: room.id } });
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: t('rooms.joinTitle') }} />
      <TextField
        value={code}
        onChangeText={(text) => {
          setCode(text);
          setNotFound(false);
        }}
        onSubmitEditing={submit}
        placeholder={t('rooms.code')}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={12}
        returnKeyType="done"
      />
      {notFound ? <Notice tone="error">{t('rooms.codeNotFound')}</Notice> : null}
      <Button label={t('rooms.join')} icon={LogIn} onPress={submit} />

      <SectionTitle>{t('rooms.publicRooms')}</SectionTitle>
      {publicRooms.length === 0 ? <Notice>{t('rooms.noPublicRooms')}</Notice> : null}
      {publicRooms.map((room) => (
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
    </Screen>
  );
}

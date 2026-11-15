import { router, Stack } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Switch } from 'react-native';

import { AppText, Button, Notice, Row, Screen, TextField } from '@/components/ui';
import { createRoom } from '@/data/store';
import { colors } from '@/theme';

export default function NewRoomScreen() {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [error, setError] = useState(false);

  async function submit() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError(true);
      return;
    }
    const room = await createRoom(trimmed, isPublic);
    if (room) router.replace({ pathname: '/rooms/[id]', params: { id: room.id } });
  }

  return (
    <Screen footer={<Button label={t('rooms.create')} icon={Plus} onPress={submit} />}>
      <Stack.Screen options={{ title: t('rooms.newTitle') }} />
      <TextField
        value={name}
        onChangeText={(text) => {
          setName(text);
          setError(false);
        }}
        onSubmitEditing={submit}
        placeholder={t('rooms.name')}
        maxLength={32}
        returnKeyType="done"
        autoFocus
      />
      {error ? <Notice tone="error">{t('rooms.nameRequired')}</Notice> : null}
      <Row
        trailing={
          <Switch
            value={isPublic}
            onValueChange={setIsPublic}
            accessibilityLabel={t('rooms.public')}
            trackColor={{ true: colors.primary, false: colors.line }}
            thumbColor={colors.text}
          />
        }>
        <AppText>{t('rooms.public')}</AppText>
        <AppText variant="caption" color={colors.textMuted}>
          {isPublic ? t('rooms.publicHint') : t('rooms.privateHint')}
        </AppText>
      </Row>
    </Screen>
  );
}

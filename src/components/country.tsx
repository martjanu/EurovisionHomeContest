import { ChevronDown, ChevronUp, Circle, CircleX, Plus, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { countryFlag, countryName } from '@/domain/countries';
import type { CountryCode } from '@/domain/types';
import { useLanguage } from '@/hooks/use-language';
import { colors, spacing } from '@/theme';

import { AppText, Row } from './ui';

export function useCountryName() {
  const language = useLanguage();
  return (code: CountryCode) => countryName(code, language);
}

export function Flag({ code }: { code: CountryCode }) {
  return <AppText style={styles.flag}>{countryFlag(code)}</AppText>;
}

/** Tap to toggle countries, up to `max`. Used for semi-final and bottom 3 picks. */
export function CountryPickList({
  entries,
  selected,
  max,
  onChange,
}: {
  entries: CountryCode[];
  selected: CountryCode[];
  max: number;
  onChange: (next: CountryCode[]) => void;
}) {
  const name = useCountryName();

  function toggle(code: CountryCode) {
    if (selected.includes(code)) onChange(selected.filter((item) => item !== code));
    else if (selected.length < max) onChange([...selected, code]);
  }

  return (
    <View style={styles.list}>
      {entries.map((code) => {
        const isSelected = selected.includes(code);
        return (
          <Row
            key={code}
            onPress={() => toggle(code)}
            selected={isSelected}
            accessibilityLabel={name(code)}
            borderColor={isSelected ? colors.secondary : colors.line}
            leading={<Flag code={code} />}
            trailing={
              isSelected ? (
                <CircleX size={22} color={colors.secondary} />
              ) : (
                <Circle size={22} color={colors.textMuted} />
              )
            }>
            <AppText>{name(code)}</AppText>
          </Row>
        );
      })}
    </View>
  );
}

/**
 * Ordered picks: tap a remaining country to append it, then nudge it up or down.
 * Used for the player's top 10 and for the administrator's full final ranking.
 */
export function RankPicker({
  entries,
  value,
  max,
  onChange,
  exclude = [],
}: {
  entries: CountryCode[];
  value: CountryCode[];
  max: number;
  onChange: (next: CountryCode[]) => void;
  /** Countries that cannot be added, for example ones already picked for the bottom 3. */
  exclude?: CountryCode[];
}) {
  const { t } = useTranslation();
  const name = useCountryName();
  const remaining = entries.filter((code) => !value.includes(code) && !exclude.includes(code));

  function move(index: number, delta: number) {
    const target = index + delta;
    if (target < 0 || target >= value.length) return;
    const next = [...value];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  }

  return (
    <View style={styles.list}>
      {value.map((code, index) => (
        <Row
          key={code}
          borderColor={colors.primary}
          leading={
            <View style={styles.place}>
              <AppText variant="caption" color={colors.onPrimary} style={styles.placeText}>
                {index + 1}
              </AppText>
            </View>
          }
          trailing={
            <View style={styles.actions}>
              <IconButton label={`${t('final.moveUp')}: ${name(code)}`} onPress={() => move(index, -1)}>
                <ChevronUp size={20} color={index === 0 ? colors.line : colors.text} />
              </IconButton>
              <IconButton label={`${t('final.moveDown')}: ${name(code)}`} onPress={() => move(index, 1)}>
                <ChevronDown size={20} color={index === value.length - 1 ? colors.line : colors.text} />
              </IconButton>
              <IconButton
                label={`${t('final.remove')}: ${name(code)}`}
                onPress={() => onChange(value.filter((item) => item !== code))}>
                <X size={20} color={colors.secondary} />
              </IconButton>
            </View>
          }>
          <AppText>
            {countryFlag(code)} {name(code)}
          </AppText>
        </Row>
      ))}

      {value.length < max && remaining.length > 0 ? (
        <>
          <AppText variant="caption" color={colors.textMuted} style={styles.remaining}>
            {t('final.remaining')}
          </AppText>
          {remaining.map((code) => (
            <Row
              key={code}
              onPress={() => onChange([...value, code])}
              accessibilityLabel={name(code)}
              leading={<Flag code={code} />}
              trailing={<Plus size={20} color={colors.primary} />}>
              <AppText>{name(code)}</AppText>
            </Row>
          ))}
        </>
      ) : null}
    </View>
  );
}

function IconButton({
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
      hitSlop={6}
      style={styles.iconButton}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  flag: { fontSize: 22, lineHeight: 28 },
  place: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeText: { fontWeight: '700' },
  actions: { flexDirection: 'row', gap: spacing.xs },
  iconButton: { width: 34, height: 40, alignItems: 'center', justifyContent: 'center' },
  remaining: { marginTop: spacing.sm },
});

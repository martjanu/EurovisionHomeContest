import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type ViewStyle,
} from 'react-native';

import { colors, fontSize, radius, rowHeight, spacing } from '@/theme';

type TextVariant = 'body' | 'caption' | 'title' | 'heading';

export function AppText({
  variant = 'body',
  color = colors.text,
  style,
  ...rest
}: TextProps & { variant?: TextVariant; color?: string }) {
  return <Text style={[textStyles[variant], { color }, style]} {...rest} />;
}

const textStyles = StyleSheet.create({
  body: { fontSize: fontSize.body, lineHeight: 21 },
  caption: { fontSize: fontSize.caption, lineHeight: 18 },
  title: { fontSize: fontSize.title, lineHeight: 24, fontWeight: '600' },
  heading: { fontSize: fontSize.heading, lineHeight: 28, fontWeight: '600' },
});

/** Scrollable screen body. `footer` stays pinned at the bottom for the single main action. */
export function Screen({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </View>
  );
}

type ButtonVariant = 'primary' | 'outline' | 'danger';

export function Button({
  label,
  onPress,
  icon: Icon,
  variant = 'primary',
  style,
}: {
  label: string;
  onPress: () => void;
  icon?: LucideIcon;
  variant?: ButtonVariant;
  style?: StyleProp<ViewStyle>;
}) {
  const foreground =
    variant === 'primary' ? colors.onPrimary : variant === 'danger' ? colors.secondary : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === 'primary' ? styles.buttonPrimary : styles.buttonOutline,
        pressed && styles.pressed,
        style,
      ]}>
      {Icon ? <Icon size={18} color={foreground} /> : null}
      <AppText color={foreground} style={styles.buttonLabel}>
        {label}
      </AppText>
    </Pressable>
  );
}

/** Compact list row: optional leading element, content, optional trailing element. */
export function Row({
  leading,
  children,
  trailing,
  onPress,
  borderColor = colors.line,
  accessibilityLabel,
  selected,
}: {
  leading?: ReactNode;
  children: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  borderColor?: string;
  accessibilityLabel?: string;
  selected?: boolean;
}) {
  const body = (
    <>
      {leading}
      <View style={styles.rowBody}>{children}</View>
      {trailing}
    </>
  );
  if (!onPress) return <View style={[styles.row, { borderColor }]}>{body}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={selected === undefined ? undefined : { selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { borderColor }, pressed && styles.pressed]}>
      {body}
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionTitle({ children, hint }: { children: string; hint?: string }) {
  return (
    <View style={styles.sectionTitle}>
      <AppText variant="title">{children}</AppText>
      {hint ? (
        <AppText variant="caption" color={colors.textMuted}>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

export function Chip({
  label,
  icon: Icon,
  color = colors.textMuted,
  selected,
  onPress,
}: {
  label: string;
  icon?: LucideIcon;
  color?: string;
  selected?: boolean;
  onPress?: () => void;
}) {
  const tint = selected ? colors.primary : color;
  const content = (
    <>
      {Icon ? <Icon size={14} color={tint} /> : null}
      <AppText variant="caption" color={tint}>
        {label}
      </AppText>
    </>
  );
  if (!onPress) return <View style={[styles.chip, { borderColor: tint }]}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      hitSlop={8}
      style={[styles.chip, { borderColor: tint }]}>
      {content}
    </Pressable>
  );
}

export function ProgressDots({ total, filled }: { total: number; filled: number }) {
  return (
    <View style={styles.dots}>
      {Array.from({ length: total }, (_, index) => (
        <View key={index} style={[styles.dot, index < filled && { backgroundColor: colors.primary }]} />
      ))}
    </View>
  );
}

export function TextField({ style, placeholder, ...rest }: TextInputProps) {
  return (
    <TextInput
      placeholder={placeholder}
      placeholderTextColor={colors.textMuted}
      accessibilityLabel={placeholder}
      style={[styles.input, style]}
      {...rest}
    />
  );
}

/** Inline validation or status message under a form. */
export function Notice({ children, tone = 'muted' }: { children: string; tone?: 'muted' | 'error' }) {
  return (
    <AppText variant="caption" color={tone === 'error' ? colors.secondary : colors.textMuted}>
      {children}
    </AppText>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.sm, paddingBottom: spacing.xl },
  footer: {
    padding: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    backgroundColor: colors.background,
  },
  button: {
    minHeight: rowHeight,
    borderRadius: radius.row,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  buttonPrimary: { backgroundColor: colors.primary },
  buttonOutline: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  buttonLabel: { fontWeight: '600' },
  pressed: { opacity: 0.7 },
  row: {
    minHeight: rowHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderRadius: radius.row,
  },
  rowBody: { flex: 1 },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  sectionTitle: { marginTop: spacing.md, gap: 2 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  input: {
    minHeight: rowHeight,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.row,
    backgroundColor: colors.card,
    color: colors.text,
    fontSize: fontSize.body,
    paddingHorizontal: spacing.md,
  },
  dots: { flexDirection: 'row', gap: spacing.xs },
  dot: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.line },
});

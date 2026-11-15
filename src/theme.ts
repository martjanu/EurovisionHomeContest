// Single dark design, see docs/SPEC.md. There is no light mode.
export const colors = {
  background: '#101116',
  card: '#1A1C23',
  line: '#2A2D37',
  text: '#F2F3F5',
  textMuted: '#9096A3',
  // Actions, active tab, the player's own row.
  primary: '#3FD0BE',
  // Things that change: picked countries, time left, points gained.
  secondary: '#FF8C6B',
  // Golden point and first place only.
  gold: '#F2C14E',
  onPrimary: '#101116',
  onGold: '#3A2A00',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
} as const;

export const radius = {
  row: 10,
  card: 14,
  pill: 999,
} as const;

// Rows stay compact but never drop below a comfortable touch target.
export const rowHeight = 48;

export const fontSize = {
  caption: 13,
  body: 15,
  title: 18,
  heading: 22,
} as const;

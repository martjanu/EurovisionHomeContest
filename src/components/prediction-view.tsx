import { Check, Star, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { scoreFinal, scoreSemi } from '@/domain/scoring';
import type { FinalPrediction, FinalResult, SemiPrediction, SemiResult } from '@/domain/types';
import { colors, spacing } from '@/theme';

import { Flag, useCountryName } from './country';
import { AppText, Notice, Row, SectionTitle } from './ui';

function HitMark({ hit }: { hit: boolean }) {
  return hit ? <Check size={20} color={colors.primary} /> : <X size={20} color={colors.textMuted} />;
}

/** Read-only semi-final picks. With a published result, each pick is marked as a hit or a miss. */
export function SemiPredictionView({
  prediction,
  result,
}: {
  prediction?: SemiPrediction;
  result?: SemiResult;
}) {
  const { t } = useTranslation();
  const name = useCountryName();
  if (!prediction) return <Notice>{t('leaderboard.noPrediction')}</Notice>;
  const score = result ? scoreSemi(prediction, result) : undefined;

  return (
    <View style={styles.list}>
      {score ? <ScoreLine points={score.points} golden={score.golden} /> : null}
      {prediction.eliminated.map((code) => (
        <Row
          key={code}
          leading={<Flag code={code} />}
          trailing={result ? <HitMark hit={result.eliminated.includes(code)} /> : undefined}>
          <AppText>{name(code)}</AppText>
        </Row>
      ))}
    </View>
  );
}

/** Read-only final picks. With a published result, each top 10 row shows the real place and the points earned. */
export function FinalPredictionView({
  prediction,
  result,
}: {
  prediction?: FinalPrediction;
  result?: FinalResult;
}) {
  const { t } = useTranslation();
  const name = useCountryName();
  if (!prediction) return <Notice>{t('leaderboard.noPrediction')}</Notice>;
  const bottom3 = result?.ranking.slice(-3) ?? [];

  return (
    <View style={styles.list}>
      {result ? <ScoreLine points={scoreFinal(prediction, result).points} golden={false} /> : null}

      <SectionTitle>{t('final.top10')}</SectionTitle>
      {prediction.top10.map((code, index) => {
        const actualIndex = result ? result.ranking.indexOf(code) : -1;
        const distance = Math.abs(actualIndex - index);
        const points = actualIndex === -1 ? 0 : distance === 0 ? 2 : distance === 1 ? 1 : 0;
        return (
          <Row
            key={code}
            leading={
              <AppText color={colors.textMuted} style={styles.place}>
                {index + 1}
              </AppText>
            }
            trailing={
              result ? (
                <AppText color={points > 0 ? colors.primary : colors.textMuted} style={styles.points}>
                  +{points}
                </AppText>
              ) : undefined
            }>
            <AppText>{name(code)}</AppText>
            {actualIndex !== -1 ? (
              <AppText variant="caption" color={colors.textMuted}>
                {t('final.result', { place: actualIndex + 1 })}
              </AppText>
            ) : null}
          </Row>
        );
      })}

      <SectionTitle>{t('final.bottom3')}</SectionTitle>
      {prediction.bottom3.map((code) => (
        <Row
          key={code}
          leading={<Flag code={code} />}
          trailing={result ? <HitMark hit={bottom3.includes(code)} /> : undefined}>
          <AppText>{name(code)}</AppText>
        </Row>
      ))}
    </View>
  );
}

function ScoreLine({ points, golden }: { points: number; golden: boolean }) {
  const { t } = useTranslation();
  return (
    <View style={styles.score}>
      <AppText variant="title" color={colors.primary}>
        {t('common.points', { count: points })}
      </AppText>
      {golden ? (
        <>
          <Star size={16} color={colors.gold} fill={colors.gold} />
          <AppText variant="caption" color={colors.gold}>
            {t('semi.golden')}
          </AppText>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  place: { width: 22, textAlign: 'center', fontWeight: '700' },
  points: { fontWeight: '700' },
  score: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});

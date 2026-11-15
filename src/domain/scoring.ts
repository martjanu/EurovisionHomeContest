import type {
  FinalPrediction,
  FinalResult,
  LeaderboardRow,
  PlayerScore,
  Predictions,
  Profile,
  Results,
  SemiPrediction,
  SemiResult,
  ShowScore,
} from './types';

/**
 * Semi-final: 1 point per correctly guessed eliminated country,
 * plus 1 golden point when all of them are guessed.
 */
export function scoreSemi(prediction: SemiPrediction, result: SemiResult): ShowScore {
  const eliminated = new Set(result.eliminated);
  const hits = new Set(prediction.eliminated.filter((code) => eliminated.has(code))).size;
  const golden = eliminated.size > 0 && hits === eliminated.size;
  return { points: hits + (golden ? 1 : 0), golden };
}

/**
 * Final: 1 point per country correctly placed in the bottom 3 (order ignored);
 * for the top 10, 2 points for an exact place and 1 point when off by one.
 * The off-by-one rule uses the real place, so a country guessed 10th that finished 11th still scores 1.
 */
export function scoreFinal(prediction: FinalPrediction, result: FinalResult): ShowScore {
  const bottom3 = new Set(result.ranking.slice(-3));
  let points = new Set(prediction.bottom3.filter((code) => bottom3.has(code))).size;

  prediction.top10.slice(0, 10).forEach((code, index) => {
    const actualIndex = result.ranking.indexOf(code);
    if (actualIndex === -1) return;
    const distance = Math.abs(actualIndex - index);
    if (distance === 0) points += 2;
    else if (distance === 1) points += 1;
  });

  return { points, golden: false };
}

export function scorePlayer(predictions: Predictions, results: Results): PlayerScore {
  const byShow: PlayerScore['byShow'] = {};
  if (predictions.sf1 && results.sf1) byShow.sf1 = scoreSemi(predictions.sf1, results.sf1);
  if (predictions.sf2 && results.sf2) byShow.sf2 = scoreSemi(predictions.sf2, results.sf2);
  if (predictions.final && results.final) {
    byShow.final = scoreFinal(predictions.final, results.final);
  }
  const scores = Object.values(byShow);
  return {
    total: scores.reduce((sum, score) => sum + score.points, 0),
    goldenCount: scores.filter((score) => score.golden).length,
    byShow,
  };
}

const NO_SCORE: PlayerScore = { total: 0, goldenCount: 0, byShow: {} };

/**
 * Sorted by total points; equal totals share a rank (1, 2, 2, 4).
 * When the server has already computed `scores`, those are used instead of scoring predictions here.
 */
export function buildLeaderboard(
  players: Profile[],
  predictionsByPlayer: Record<string, Predictions | undefined>,
  results: Results,
  scores?: Record<string, PlayerScore | undefined>,
): LeaderboardRow[] {
  const scored = players
    .map((profile) => ({
      profile,
      score: scores
        ? (scores[profile.id] ?? NO_SCORE)
        : scorePlayer(predictionsByPlayer[profile.id] ?? {}, results),
    }))
    .sort((a, b) => b.score.total - a.score.total || a.profile.name.localeCompare(b.profile.name));

  let rank = 0;
  return scored.map((row, index) => {
    if (index === 0 || row.score.total !== scored[index - 1].score.total) rank = index + 1;
    return { ...row, rank };
  });
}

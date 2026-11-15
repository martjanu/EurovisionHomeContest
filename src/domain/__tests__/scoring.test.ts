import { buildLeaderboard, scoreFinal, scorePlayer, scoreSemi } from '../scoring';

const ranking = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N'];

describe('scoreSemi', () => {
  const result = { eliminated: ['A', 'B', 'C'] };

  it('gives one point per guessed country', () => {
    expect(scoreSemi({ eliminated: ['A', 'B', 'X'] }, result)).toEqual({ points: 2, golden: false });
  });

  it('adds a golden point when all are guessed', () => {
    expect(scoreSemi({ eliminated: ['C', 'A', 'B'] }, result)).toEqual({ points: 4, golden: true });
  });

  it('gives nothing for no hits', () => {
    expect(scoreSemi({ eliminated: ['X', 'Y', 'Z'] }, result)).toEqual({ points: 0, golden: false });
  });

  it('does not count a duplicated pick twice', () => {
    expect(scoreSemi({ eliminated: ['A', 'A', 'A'] }, result).points).toBe(1);
  });
});

describe('scoreFinal', () => {
  it('scores bottom 3 regardless of order', () => {
    const score = scoreFinal({ top10: [], bottom3: ['N', 'L', 'A'] }, { ranking });
    expect(score.points).toBe(2);
  });

  it('gives 2 for an exact place and 1 for off by one', () => {
    // A exact (2), C guessed 2nd but 3rd (1), B guessed 3rd but 2nd (1), F guessed 4th but 6th (0).
    const score = scoreFinal({ top10: ['A', 'C', 'B', 'F'], bottom3: [] }, { ranking });
    expect(score.points).toBe(4);
  });

  it('counts off by one across the top 10 boundary', () => {
    const top10 = ['X1', 'X2', 'X3', 'X4', 'X5', 'X6', 'X7', 'X8', 'X9', 'K'];
    expect(scoreFinal({ top10, bottom3: [] }, { ranking }).points).toBe(1);
  });

  it('ignores countries missing from the ranking', () => {
    expect(scoreFinal({ top10: ['Z'], bottom3: ['Z'] }, { ranking }).points).toBe(0);
  });

  it('reaches the maximum for a perfect prediction', () => {
    const score = scoreFinal({ top10: ranking.slice(0, 10), bottom3: ['L', 'M', 'N'] }, { ranking });
    expect(score.points).toBe(23);
  });
});

describe('scorePlayer', () => {
  it('sums published shows only and counts golden points', () => {
    const score = scorePlayer(
      { sf1: { eliminated: ['A', 'B'] }, sf2: { eliminated: ['C'] } },
      { sf1: { eliminated: ['A', 'B'] } },
    );
    expect(score.total).toBe(3);
    expect(score.goldenCount).toBe(1);
    expect(score.byShow.sf2).toBeUndefined();
  });
});

describe('buildLeaderboard', () => {
  it('shares a rank between equal totals', () => {
    const players = ['p1', 'p2', 'p3', 'p4'].map((id) => ({ id, name: id, isAdmin: false }));
    const rows = buildLeaderboard(
      players,
      {
        p1: { sf1: { eliminated: ['A'] } },
        p2: { sf1: { eliminated: ['A', 'B'] } },
        p3: { sf1: { eliminated: ['B'] } },
      },
      { sf1: { eliminated: ['A', 'B'] } },
    );
    expect(rows.map((row) => [row.profile.id, row.rank])).toEqual([
      ['p2', 1],
      ['p1', 2],
      ['p3', 2],
      ['p4', 4],
    ]);
  });
});

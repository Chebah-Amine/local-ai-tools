/** Where the student stands in the cards of one chapter. */
export type Session = {
  /** The last judgment of each card: known, to review, or none yet. */
  judged: (boolean | null)[];
  /** Indexes of the cards under review. */
  series: number[];
  /** Position in the series; its length once past the last card. */
  done: number;
};

const indexes = (total: number) =>
  Array.from({ length: total }, (_, index) => index);

export function newSession(total: number): Session {
  return {
    judged: Array<null>(total).fill(null),
    series: indexes(total),
    done: 0,
  };
}

/** Judges the card under review; a finished series stays as it is. */
export function judge(session: Session, known: boolean): Session {
  const { judged, series, done } = session;
  const card = series[done];
  if (card === undefined) return session;
  return { judged: judged.with(card, known), series, done: done + 1 };
}

/** Moves along the series, judging nothing. */
export function move(session: Session, step: 1 | -1): Session {
  const done = session.done + step;
  if (done < 0 || done > session.series.length) return session;
  return { ...session, done };
}

/** The counts over all the cards. */
export function counts({ judged }: Session) {
  return {
    known: judged.filter((judgment) => judgment === true).length,
    missed: judged.filter((judgment) => judgment === false).length,
  };
}

/** A new series of the cards to review. */
export function replayMissed({ judged }: Session): Session {
  const series = indexes(judged.length).filter(
    (card) => judged[card] === false,
  );
  return { judged, series, done: 0 };
}

/** A new series of every card. */
export function replayAll({ judged }: Session): Session {
  return { judged, series: indexes(judged.length), done: 0 };
}

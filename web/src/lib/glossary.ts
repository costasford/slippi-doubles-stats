import type { Punish } from "../report";

// What each opening type means, as src/doublesConversionComputer.mjs types a punish (_populateConversionTypes).
export const OPENING_LABELS: Record<Punish["openingType"], string> = {
  "neutral-win": "Neutral win",
  "counter-attack": "Counter hit",
  trade: "Trade",
};

export const OPENING_HINTS: Record<Punish["openingType"], string> = {
  "neutral-win": "Opened while the attacker was not being punished.",
  "counter-attack": "Opened while the attacker was still being punished by the other side: an answer to a punish of theirs.",
  trade: "Two players opened on each other on the same frame.",
};

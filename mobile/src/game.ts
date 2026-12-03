// מנוע המשחק והקלפים: אותם קבצים בדיוק כמו באתר (מועתקים ב-scripts/sync-data.js).
/* eslint-disable @typescript-eslint/no-require-imports */
export type Card = { id: string; level: number; type: 'q' | 'c' | 'd' | 't' | 'f'; secs: number; raw: string; text: string; who: number; name: string; partner: string };
export type Game = { v: number; names: string[]; mode: number; fresh: boolean; level: number; turn: number; n: number; total: number; piles: Record<string, string[]>; cur: { id: string } | null; up?: number; reshuffled?: number };
type Level = { id: number; name: string; emoji: string; desc: string };
type Engine = {
  LEVELS: (Level | null)[]; TYPES: Record<string, string>; STEP: number;
  parseAll(raw: unknown): Record<number, { id: string }[]>;
  newGame(o: { names: string[]; mode: number; fresh: boolean; seen: Record<string, string[]> }, d: unknown, rnd: () => number): Game;
  next(g: Game, d: unknown, rnd: () => number): Card; skip(g: Game, d: unknown, rnd: () => number): Card;
  setLevel(g: Game, l: number, d: unknown, rnd: () => number): Card; view(g: Game, d: unknown): Card | null; restore(o: unknown, d: unknown): Game | null;
};
const K: Engine = require('./data/engine.js');
require('./data/cards1.js'); require('./data/cards2.js'); require('./data/cards3.js'); require('./data/cards4.js');
export const decks = K.parseAll((globalThis as unknown as { KLAFIM_RAW: unknown }).KLAFIM_RAW);
export const TOTAL = [1, 2, 3, 4].reduce((n, l) => n + decks[l].length, 0);
export const LEVELS = K.LEVELS as Level[];
export default K;

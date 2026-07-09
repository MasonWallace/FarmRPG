import { CROPS } from './crops';
import { CropId, GameState, Plot } from './types';

export const PLOT_COUNT = 12;
export const STARTING_COINS = 20;

const emptyPlot = (): Plot => ({
  crop: null,
  plantedAt: 0,
  boostMs: 0,
  watered: false,
});

export function newGame(): GameState {
  return {
    coins: STARTING_COINS,
    harvested: 0,
    plots: Array.from({ length: PLOT_COUNT }, emptyPlot),
  };
}

/** 0 when just planted, 1 when ready to harvest. Empty plots read as 0. */
export function progress(plot: Plot, now: number): number {
  if (!plot.crop) return 0;
  const elapsed = now - plot.plantedAt + plot.boostMs;
  return Math.min(1, Math.max(0, elapsed / CROPS[plot.crop].growthMs));
}

export function isReady(plot: Plot, now: number): boolean {
  return plot.crop !== null && progress(plot, now) >= 1;
}

/** Replaces one plot, leaving the rest of the state untouched. */
function withPlot(state: GameState, index: number, plot: Plot): GameState {
  const plots = state.plots.slice();
  plots[index] = plot;
  return { ...state, plots };
}

export function canPlant(state: GameState, index: number, cropId: CropId): boolean {
  return state.plots[index].crop === null && state.coins >= CROPS[cropId].seedCost;
}

export function plant(
  state: GameState,
  index: number,
  cropId: CropId,
  now: number,
): GameState {
  if (!canPlant(state, index, cropId)) return state;
  const next = withPlot(state, index, {
    crop: cropId,
    plantedAt: now,
    boostMs: 0,
    watered: false,
  });
  return { ...next, coins: next.coins - CROPS[cropId].seedCost };
}

/** Waters once per crop, skipping the growth clock forward. */
export function water(state: GameState, index: number, now: number): GameState {
  const plot = state.plots[index];
  if (!plot.crop || plot.watered || isReady(plot, now)) return state;
  return withPlot(state, index, {
    ...plot,
    watered: true,
    boostMs: plot.boostMs + CROPS[plot.crop].waterBoostMs,
  });
}

export function harvest(state: GameState, index: number, now: number): GameState {
  const plot = state.plots[index];
  if (!plot.crop || !isReady(plot, now)) return state;
  const payout = CROPS[plot.crop].sellPrice;
  const next = withPlot(state, index, emptyPlot());
  return { ...next, coins: next.coins + payout, harvested: next.harvested + 1 };
}

/**
 * A player who spent everything and has nothing growing can never plant again,
 * so the farm hands out a pity seed's worth of coins.
 */
export function isStuck(state: GameState): boolean {
  const cheapest = Math.min(...Object.values(CROPS).map((c) => c.seedCost));
  return state.coins < cheapest && state.plots.every((p) => p.crop === null);
}

export type CropId = 'turnip' | 'wheat' | 'pumpkin';

export interface Crop {
  id: CropId;
  name: string;
  emoji: string;
  seedCost: number;
  sellPrice: number;
  /** Real time to reach full growth, with no watering. */
  growthMs: number;
  /** How much time a single watering skips ahead. */
  waterBoostMs: number;
}

export interface Plot {
  crop: CropId | null;
  /** Epoch ms the seed went in the ground. */
  plantedAt: number;
  /** Time skipped ahead by watering, in ms. */
  boostMs: number;
  watered: boolean;
}

export interface GameState {
  coins: number;
  harvested: number;
  plots: Plot[];
}

import { Crop, CropId } from './types';

export const CROPS: Record<CropId, Crop> = {
  turnip: {
    id: 'turnip',
    name: 'Turnip',
    emoji: '🌰',
    seedCost: 5,
    sellPrice: 12,
    growthMs: 10_000,
    waterBoostMs: 4_000,
  },
  wheat: {
    id: 'wheat',
    name: 'Wheat',
    emoji: '🌾',
    seedCost: 15,
    sellPrice: 40,
    growthMs: 30_000,
    waterBoostMs: 10_000,
  },
  pumpkin: {
    id: 'pumpkin',
    name: 'Pumpkin',
    emoji: '🎃',
    seedCost: 40,
    sellPrice: 130,
    growthMs: 90_000,
    waterBoostMs: 25_000,
  },
};

export const CROP_LIST: Crop[] = [CROPS.turnip, CROPS.wheat, CROPS.pumpkin];

/** Sprout, then leafy, then ready — picked by growth progress. */
export const SPROUT_STAGES = ['🌱', '🌿'];

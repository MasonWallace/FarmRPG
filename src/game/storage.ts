import AsyncStorage from '@react-native-async-storage/async-storage';

import { newGame, PLOT_COUNT } from './engine';
import { GameState } from './types';

/** Bump when the GameState shape changes; old saves are dropped, not migrated. */
const SAVE_KEY = 'farmrpg.save.v1';

function isValid(value: unknown): value is GameState {
  const s = value as GameState;
  return (
    !!s &&
    typeof s.coins === 'number' &&
    typeof s.harvested === 'number' &&
    Array.isArray(s.plots) &&
    s.plots.length === PLOT_COUNT
  );
}

export async function loadGame(): Promise<GameState> {
  try {
    const raw = await AsyncStorage.getItem(SAVE_KEY);
    if (!raw) return newGame();
    const parsed = JSON.parse(raw);
    return isValid(parsed) ? parsed : newGame();
  } catch {
    return newGame();
  }
}

export async function saveGame(state: GameState): Promise<void> {
  try {
    await AsyncStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // A failed save just costs progress; never crash the game over it.
  }
}

export async function resetGame(): Promise<GameState> {
  await AsyncStorage.removeItem(SAVE_KEY).catch(() => {});
  return newGame();
}

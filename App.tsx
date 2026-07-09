import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { CROPS, CROP_LIST, SPROUT_STAGES } from './src/game/crops';
import {
  harvest,
  isReady,
  isStuck,
  plant,
  progress,
  STARTING_COINS,
  water,
} from './src/game/engine';
import { loadGame, resetGame, saveGame } from './src/game/storage';
import { CropId, GameState, Plot } from './src/game/types';

const TICK_MS = 250;

function plotEmoji(plot: Plot, now: number): string {
  if (!plot.crop) return '';
  if (isReady(plot, now)) return CROPS[plot.crop].emoji;
  const stage = Math.floor(progress(plot, now) * SPROUT_STAGES.length);
  return SPROUT_STAGES[Math.min(stage, SPROUT_STAGES.length - 1)];
}

function Farm() {
  const [state, setState] = useState<GameState | null>(null);
  const [selected, setSelected] = useState<CropId>('turnip');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    loadGame().then(setState);
  }, []);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (state) saveGame(state);
  }, [state]);

  // Rescue a player left with no coins and nothing in the ground.
  useEffect(() => {
    if (state && isStuck(state)) setState({ ...state, coins: STARTING_COINS });
  }, [state]);

  if (!state) {
    return (
      <SafeAreaView style={[styles.screen, styles.center]}>
        <Text style={styles.loading}>Loading the farm…</Text>
      </SafeAreaView>
    );
  }

  const tapPlot = (index: number) => {
    const t = Date.now();
    const plot = state.plots[index];
    if (isReady(plot, t)) setState(harvest(state, index, t));
    else if (plot.crop) setState(water(state, index, t));
    else setState(plant(state, index, selected, t));
  };

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="light" />

      <View style={styles.header}>
        <Text style={styles.title}>FarmRPG</Text>
        <View style={styles.stats}>
          <Text style={styles.stat}>🪙 {state.coins}</Text>
          <Text style={styles.stat}>🧺 {state.harvested}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.grid}>
          {state.plots.map((plot, i) => {
            const ready = isReady(plot, now);
            const pct = Math.round(progress(plot, now) * 100);
            return (
              <Pressable
                key={i}
                onPress={() => tapPlot(i)}
                style={({ pressed }) => [
                  styles.plot,
                  ready && styles.plotReady,
                  pressed && styles.plotPressed,
                ]}
              >
                <Text style={styles.plotEmoji}>{plotEmoji(plot, now)}</Text>
                {plot.crop && !ready && (
                  <View style={styles.barTrack}>
                    <View style={[styles.barFill, { width: `${pct}%` }]} />
                  </View>
                )}
                {plot.crop && !ready && !plot.watered && (
                  <Text style={styles.thirsty}>💧</Text>
                )}
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.sectionTitle}>Seeds</Text>
        <View style={styles.seedRow}>
          {CROP_LIST.map((crop) => (
            <Pressable
              key={crop.id}
              onPress={() => setSelected(crop.id)}
              style={[
                styles.seed,
                crop.id === selected && styles.seedActive,
                state.coins < crop.seedCost && styles.seedBroke,
              ]}
            >
              <Text style={styles.seedEmoji}>{crop.emoji}</Text>
              <Text style={styles.seedName}>{crop.name}</Text>
              <Text style={styles.seedCost}>🪙 {crop.seedCost}</Text>
              <Text style={styles.seedSell}>sells {crop.sellPrice}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.hint}>
          Tap empty soil to plant · tap a sprout to water it · tap ripe crops to
          harvest.
        </Text>

        <Pressable style={styles.reset} onPress={() => resetGame().then(setState)}>
          <Text style={styles.resetText}>Reset farm</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Farm />
    </SafeAreaProvider>
  );
}

const SOIL = '#6b4d34';
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#14261a' },
  center: { alignItems: 'center', justifyContent: 'center' },
  loading: { color: '#cfe3d2', fontSize: 16 },

  header: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { color: '#f4e9c1', fontSize: 26, fontWeight: '800' },
  stats: { flexDirection: 'row', gap: 14 },
  stat: { color: '#f4e9c1', fontSize: 17, fontWeight: '600' },

  body: { padding: 16, paddingBottom: 40 },

  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
  },
  plot: {
    width: 92,
    height: 92,
    borderRadius: 12,
    backgroundColor: SOIL,
    borderWidth: 2,
    borderColor: '#4d3623',
    alignItems: 'center',
    justifyContent: 'center',
  },
  plotReady: { borderColor: '#ffd968', backgroundColor: '#7d5a3c' },
  plotPressed: { opacity: 0.7 },
  plotEmoji: { fontSize: 36 },

  barTrack: {
    position: 'absolute',
    bottom: 8,
    width: 68,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#3c2a1c',
    overflow: 'hidden',
  },
  barFill: { height: '100%', backgroundColor: '#8fd694' },
  thirsty: { position: 'absolute', top: 5, right: 6, fontSize: 13 },

  sectionTitle: {
    color: '#cfe3d2',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginTop: 26,
    marginBottom: 10,
  },
  seedRow: { flexDirection: 'row', gap: 10 },
  seed: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#1e3527',
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
  },
  seedActive: { borderColor: '#8fd694' },
  seedBroke: { opacity: 0.45 },
  seedEmoji: { fontSize: 26 },
  seedName: { color: '#f4e9c1', fontWeight: '700', marginTop: 4 },
  seedCost: { color: '#cfe3d2', fontSize: 12, marginTop: 2 },
  seedSell: { color: '#7f9b86', fontSize: 11 },

  hint: {
    color: '#7f9b86',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 24,
    lineHeight: 19,
  },

  reset: { marginTop: 28, alignSelf: 'center', padding: 10 },
  resetText: { color: '#6d5a4a', fontSize: 13 },
});

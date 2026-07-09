import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View, Platform } from "react-native";
import { Asset } from 'expo-asset';
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

import { CROPS, CROP_LIST, SPROUT_STAGES } from "./src/game/crops";
import {
    harvest,
    isReady,
    isStuck,
    plant,
    progress,
    STARTING_COINS,
    water,
    sellItem,
    sellAll
} from "./src/game/engine";
import { buySeed } from "./src/game/engine";
import { harvestAll, sellAllInventory } from "./src/game/engine";
import { loadGame, resetGame, saveGame } from "./src/game/storage";
import { CropId, GameState, Plot } from "./src/game/types";
import { QUEST_DEFS, SKILL_TREE, claimQuest, unlockSkill } from "./src/game/engine";
import { ZONE_DEFS, buyZone, ANIMAL_DEFS, buyAnimal, milkAnimal, slaughterAnimal } from "./src/game/engine";

const TICK_MS = 250;

function plotEmoji(plot: Plot, now: number, state?: GameState): string {
    if (!plot.crop) return "";
    if (isReady(plot, now, state)) return CROPS[plot.crop].emoji;
    const stage = Math.floor(progress(plot, now, state) * SPROUT_STAGES.length);
    return SPROUT_STAGES[Math.min(stage, SPROUT_STAGES.length - 1)];
}

function Farm() {
    const [state, setState] = useState<GameState | null>(null);
    const [selected, setSelected] = useState<CropId>("turnip");
    const [now, setNow] = useState(() => Date.now());
    const [showInventory, setShowInventory] = useState(false);
    const [showShop, setShowShop] = useState(false);
    const [showQuests, setShowQuests] = useState(false);
    const [showSkills, setShowSkills] = useState(false);
    const [showZones, setShowZones] = useState(false);
    const [showAnimals, setShowAnimals] = useState(false);
    const [showSettings, setShowSettings] = useState(false);
    const [sellAmounts, setSellAmounts] = useState<Record<string, string>>({});
    const [theme, setTheme] = useState<'dark' | 'light'>('dark');
    const [debugMsg, setDebugMsg] = useState<string | null>(null);

    useEffect(() => {
        loadGame().then(setState);
    }, []);

    useEffect(() => {
        const id = setInterval(() => setNow(Date.now()), TICK_MS);
        return () => clearInterval(id);
    }, []);

    // Sound playback (tries to use expo-av if installed). Expects sound files at
    // ./assets/sounds/coin_buy.wav and ./assets/sounds/coin_sell.wav — add your own
    // sound files there for the chime to play.
    const playSound = async (type: 'buy' | 'sell') => {
        // show quick on-screen indicator for debugging
        setDebugMsg(type === 'buy' ? 'Playing buy chime…' : 'Playing sell chime…');
        setTimeout(() => setDebugMsg(null), 1500);
        try {
            const asset = type === 'buy' ? require('./assets/sounds/coin_buy.wav') : require('./assets/sounds/coin_sell.wav');
            // Web: use browser Audio API (more reliable for autoplay in web builds)
            if (Platform.OS === 'web') {
                try {
                    // Resolve the asset to a URI that the web runtime can load
                    // @ts-ignore
                    const mod = Asset.fromModule(asset as any);
                    try {
                        await mod.downloadAsync();
                    } catch (dErr) {
                        // ignore download errors if already available
                    }
                    const src = (mod && (mod as any).uri) || (asset as any);
                    console.log('web audio src:', src);
                    try {
                        // Try to fetch the asset and play via blob URL — handles Expo's asset endpoint reliably
                        const res = await fetch(src as string);
                        if (!res.ok) throw new Error('fetch status ' + res.status);
                        const blob = await res.blob();
                        const blobUrl = URL.createObjectURL(blob);
                        const audio = new window.Audio(blobUrl);
                        audio.crossOrigin = 'anonymous';
                        audio.volume = 1.0;
                        audio.muted = false;
                        await audio.play();
                        setDebugMsg('Chime playing');
                        setTimeout(() => setDebugMsg(null), 1200);
                        audio.onended = () => {
                            try { URL.revokeObjectURL(blobUrl); } catch (e) {}
                        };
                    } catch (playErr) {
                        console.warn('web fetch-play failed:', playErr);
                        setDebugMsg('Web audio play failed');
                        setTimeout(() => setDebugMsg(null), 2500);
                    }
                    return;
                } catch (we) {
                    console.warn('web audio path failed:', we);
                    // fall through to native flow
                }
            }
            // @ts-ignore: optional dependency
            const { Audio } = await import('expo-av');
            // Create and play; pass shouldPlay to start immediately where supported
            const { sound } = await Audio.Sound.createAsync(asset, { shouldPlay: true });
            try {
                await sound.setVolumeAsync(1.0);
            } catch (e) {
                // some platforms may reject setVolume; ignore
            }
            // indicate success briefly
            setDebugMsg('Chime playing');
            setTimeout(() => setDebugMsg(null), 1200);
            // Ensure we unload the sound when finished
            sound.setOnPlaybackStatusUpdate((st: any) => {
                if (st && st.isLoaded && st.didJustFinish) {
                    sound.unloadAsync().catch(() => {});
                }
            });
        } catch (e) {
            console.warn('playSound failed:', e);
            setDebugMsg('playSound failed — see console');
            setTimeout(() => setDebugMsg(null), 3000);
            // fallback: try expo-speech to at least speak a short chime word
            try {
                // @ts-ignore: optional dependency
                const { speak } = await import('expo-speech');
                if (type === 'buy') speak('Cha ching');
                else speak('Sold');
            } catch (e2) {
                console.warn('expo-speech fallback failed:', e2);
                setDebugMsg('expo-speech fallback failed');
                setTimeout(() => setDebugMsg(null), 3000);
            }
        }
    };

    useEffect(() => {
        if (state) saveGame(state);
    }, [state]);

    // Rescue a player left with no coins and nothing in the ground.
    useEffect(() => {
        if (state && isStuck(state)) setState({ ...state, coins: STARTING_COINS });
    }, [state]);

    // Full-screen Inventory view
    if (state && showInventory) {
        return (
            <SafeAreaView style={styles.screen}>
                <View style={styles.header}>
                    <Text style={styles.title}>Inventory</Text>
                    <View style={{ flexDirection: "row", gap: 8 }}>
                        <Pressable onPress={() => setShowInventory(false)} style={{ padding: 6 }}>
                            <Text style={{ color: "#cfe3d2" }}>Back</Text>
                        </Pressable>
                    </View>
                </View>
                <ScrollView contentContainerStyle={styles.body}>
                    {Object.keys(state.inventory).length === 0 && (
                        <Text style={{ color: "#7f9b86" }}>Inventory is empty.</Text>
                    )}
                    {Object.entries(state.inventory).map(([id, qty]) => {
                        const crop = CROPS[id as CropId];
                        const amtStr = sellAmounts[id] || "0";
                        return (
                            <View
                                key={id}
                                style={{ flexDirection: "row", alignItems: "center", gap: 12, marginTop: 12 }}
                            >
                                <Text style={{ color: "#f4e9c1", width: 140 }}>
                                    {crop ? `${crop.emoji} ${crop.name}` : id}
                                </Text>
                                <Text style={{ color: "#cfe3d2", width: 48 }}>x{qty}</Text>
                                <Pressable
                                    onPress={async () => {
                                        setState((s) => (s ? sellItem(s, id, 1) : s));
                                        await playSound('sell');
                                    }}
                                    style={{ padding: 6 }}
                                >
                                    <Text style={{ color: "#8fd694" }}>Sell 1</Text>
                                </Pressable>
                                <Pressable
                                    onPress={async () => {
                                        setState((s) => (s ? sellAll(s, id) : s));
                                        await playSound('sell');
                                    }}
                                    style={{ padding: 6 }}
                                >
                                    <Text style={{ color: "#ffd68a" }}>Sell All</Text>
                                </Pressable>
                                <View style={{ flexDirection: "row", alignItems: "center" }}>
                                    <Pressable
                                        onPress={() =>
                                            setSellAmounts((p) => ({
                                                ...p,
                                                [id]: String(Math.max(0, (parseInt(p[id] || "0", 10) || 0) - 1))
                                            }))
                                        }
                                        style={{ padding: 6 }}
                                    >
                                        <Text style={{ color: "#7f9b86" }}>-</Text>
                                    </Pressable>
                                    <Text style={{ color: "#cfe3d2", minWidth: 36, textAlign: "center" }}>
                                        {amtStr || "0"}
                                    </Text>
                                    <Pressable
                                        onPress={() =>
                                            setSellAmounts((p) => ({
                                                ...p,
                                                [id]: String((parseInt(p[id] || "0", 10) || 0) + 1)
                                            }))
                                        }
                                        style={{ padding: 6 }}
                                    >
                                        <Text style={{ color: "#7f9b86" }}>+</Text>
                                    </Pressable>
                                    <Pressable
                                        onPress={async () => {
                                            const n = parseInt(sellAmounts[id] || "0", 10) || 0;
                                            if (n > 0) setState((s) => (s ? sellItem(s, id, n) : s));
                                            await playSound('sell');
                                        }}
                                        style={{ padding: 6, marginLeft: 6 }}
                                    >
                                        <Text style={{ color: "#f4e9c1" }}>Sell</Text>
                                    </Pressable>
                                </View>
                            </View>
                        );
                    })}
                </ScrollView>
                {/* XP bar fixed near bottom */}
                <View style={styles.xpContainer} pointerEvents="none">
                    <Text style={styles.xpLevel}>Lv {state.level}</Text>
                    <View style={styles.xpBarTrack}>
                        <View style={[styles.xpBarFill, { width: `${Math.min(100, Math.round(((state.xp || 0) / ((state.level || 1) * 100)) * 100))}%` }]} />
                    </View>
                    <Text style={styles.xpText}>{state.xp}/{(state.level || 1) * 100} XP</Text>
                </View>
            </SafeAreaView>
        );
    }

    // Full-screen Shop view
    if (state && showShop) {
        return (
            <SafeAreaView style={styles.screen}>
                <View style={styles.header}>
                    <Text style={styles.title}>Shop</Text>
                    <View style={{ flexDirection: "row", gap: 8 }}>
                        <Text style={styles.stat}>💰 {state.coins}</Text>
                        <Pressable onPress={() => setShowShop(false)} style={{ padding: 6 }}>
                            <Text style={{ color: "#cfe3d2" }}>Back</Text>
                        </Pressable>
                    </View>
                </View>
                <ScrollView contentContainerStyle={styles.body}>
                    <Text style={styles.sectionTitle}>Buy Seeds</Text>
                    <View style={{ flexDirection: "column", gap: 10 }}>
                        {CROP_LIST.map((crop) => (
                            <View key={crop.id} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                                <Text style={{ color: "#f4e9c1", width: 160 }}>
                                    {crop.emoji} {crop.name}
                                </Text>
                                <Text style={{ color: "#cfe3d2" }}>💰 {crop.seedCost}</Text>
                                <Pressable
                                    onPress={async () => {
                                        setState((s) => (s ? buySeed(s, crop.id, 1) : s));
                                        await playSound('buy');
                                    }}
                                    style={{ padding: 6 }}
                                >
                                    <Text style={{ color: "#8fd694" }}>Buy 1</Text>
                                </Pressable>
                                <Pressable
                                    onPress={async () => {
                                        setState((s) => (s ? buySeed(s, crop.id, 10) : s));
                                        await playSound('buy');
                                    }}
                                    style={{ padding: 6 }}
                                >
                                    <Text style={{ color: "#8fd694" }}>Buy 10</Text>
                                </Pressable>
                            </View>
                        ))}
                    </View>
                </ScrollView>
            </SafeAreaView>
        );
    }

    if (state && showSettings) {
        return (
            <SafeAreaView style={[styles.screen, theme === 'light' ? { backgroundColor: '#f6f7f8' } : { backgroundColor: '#0b1220' }]}>
                <View style={styles.header}>
                    <Text style={[styles.title, theme === 'light' ? { color: '#0b1220' } : {}]}>Settings</Text>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                        <Pressable onPress={() => setShowSettings(false)} style={{ padding: 6 }}>
                            <Text style={{ color: '#cfe3d2' }}>Back</Text>
                        </Pressable>
                    </View>
                </View>
                <ScrollView contentContainerStyle={styles.body}>
                    <View style={{ marginBottom: 16 }}>
                        <Text style={{ color: theme === 'light' ? '#0b1220' : '#f4e9c1', fontWeight: '700' }}>Theme</Text>
                        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                            <Pressable onPress={() => setTheme('light')} style={{ padding: 8 }}>
                                <Text style={{ color: theme === 'light' ? '#0b1220' : '#cfe3d2' }}>Light</Text>
                            </Pressable>
                            <Pressable onPress={() => setTheme('dark')} style={{ padding: 8 }}>
                                <Text style={{ color: theme === 'dark' ? '#f4e9c1' : '#cfe3d2' }}>Dark</Text>
                            </Pressable>
                        </View>
                    </View>
                    <View style={{ marginTop: 20 }}>
                        <Pressable onPress={() => resetGame().then(setState)} style={{ padding: 12 }}>
                            <Text style={{ color: '#ff6b6b', fontWeight: '700' }}>Reset farm</Text>
                        </Pressable>
                    </View>
                </ScrollView>
            </SafeAreaView>
        );
    }

    // Full-screen Zones view
    if (state && showZones) {
        return (
            <SafeAreaView style={styles.screen}>
                <View style={styles.header}>
                    <Text style={styles.title}>Zones</Text>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                        <Pressable onPress={() => setShowZones(false)} style={{ padding: 6 }}>
                            <Text style={{ color: '#cfe3d2' }}>Back</Text>
                        </Pressable>
                    </View>
                </View>
                <ScrollView contentContainerStyle={styles.body}>
                    {ZONE_DEFS.map((z) => (
                        <View key={z.id} style={{ marginBottom: 12 }}>
                            <Text style={{ color: '#f4e9c1', fontWeight: '700' }}>{z.name}</Text>
                            <Text style={{ color: '#cfe3d2' }}>{z.description}</Text>
                            <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                                <Text style={{ color: '#7f9b86' }}>Price: 💰 {z.price}</Text>
                                <Pressable onPress={() => setState((s) => (s ? buyZone(s, z.id) : s))} style={{ padding: 6 }}>
                                    <Text style={{ color: '#8fd694' }}>{state.zones && state.zones[z.id] ? 'Owned' : 'Buy'}</Text>
                                </Pressable>
                            </View>
                        </View>
                    ))}
                </ScrollView>
            </SafeAreaView>
        );
    }

    // Full-screen Animals view
    if (state && showAnimals) {
        return (
            <SafeAreaView style={styles.screen}>
                <View style={styles.header}>
                    <Text style={styles.title}>Animals</Text>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                        <Pressable onPress={() => setShowAnimals(false)} style={{ padding: 6 }}>
                            <Text style={{ color: '#cfe3d2' }}>Back</Text>
                        </Pressable>
                    </View>
                </View>
                <ScrollView contentContainerStyle={styles.body}>
                    {ANIMAL_DEFS.map((a) => (
                        <View key={a.id} style={{ marginBottom: 12 }}>
                            <Text style={{ color: '#f4e9c1', fontWeight: '700' }}>{a.name}</Text>
                            <Text style={{ color: '#cfe3d2' }}>Price: 💰 {a.price}</Text>
                            <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                                <Pressable onPress={() => setState((s) => (s ? buyAnimal(s, a.id, 1) : s))} style={{ padding: 6 }}>
                                    <Text style={{ color: '#8fd694' }}>Buy 1</Text>
                                </Pressable>
                                <Pressable onPress={() => setState((s) => (s ? milkAnimal(s, a.id) : s))} style={{ padding: 6 }}>
                                    <Text style={{ color: '#8fd694' }}>Milk</Text>
                                </Pressable>
                                <Pressable onPress={() => setState((s) => (s ? slaughterAnimal(s, a.id) : s))} style={{ padding: 6 }}>
                                    <Text style={{ color: '#ffd68a' }}>Slaughter</Text>
                                </Pressable>
                                <Text style={{ color: '#cfe3d2' }}>Owned: {state.animals[a.id] || 0}</Text>
                            </View>
                        </View>
                    ))}
                </ScrollView>
            </SafeAreaView>
        );
    }

    // Full-screen Quests view
    if (state && showQuests) {
        return (
            <SafeAreaView style={styles.screen}>
                <View style={styles.header}>
                    <Text style={styles.title}>Quests</Text>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                        <Pressable onPress={() => setShowQuests(false)} style={{ padding: 6 }}>
                            <Text style={{ color: '#cfe3d2' }}>Back</Text>
                        </Pressable>
                    </View>
                </View>
                <ScrollView contentContainerStyle={styles.body}>
                    {state.quests.map((q) => {
                        const def = QUEST_DEFS.find((d) => d.id === q.id);
                        if (!def) return null;
                        return (
                            <View key={q.id} style={{ marginBottom: 12 }}>
                                <Text style={{ color: '#f4e9c1', fontWeight: '700' }}>{def.description}</Text>
                                <Text style={{ color: '#cfe3d2' }}>{q.progress} / {def.target}</Text>
                                <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                                    <Text style={{ color: '#7f9b86' }}>Reward: 💰 {def.rewardCoins} · XP {def.rewardXp}</Text>
                                    <Pressable onPress={() => setState((s) => (s ? claimQuest(s, q.id) : s))} style={{ padding: 6 }}>
                                        <Text style={{ color: q.completed ? '#8fd694' : '#7f9b86' }}>{q.completed ? 'Claim' : 'Incomplete'}</Text>
                                    </Pressable>
                                </View>
                            </View>
                        );
                    })}
                </ScrollView>
            </SafeAreaView>
        );
    }

    // Full-screen Skills view
    if (state && showSkills) {
        return (
            <SafeAreaView style={styles.screen}>
                <View style={styles.header}>
                    <Text style={styles.title}>Skills</Text>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                        <Text style={styles.stat}>Points: {state.skillPoints}</Text>
                        <Pressable onPress={() => setShowSkills(false)} style={{ padding: 6 }}>
                            <Text style={{ color: '#cfe3d2' }}>Back</Text>
                        </Pressable>
                    </View>
                </View>
                <ScrollView contentContainerStyle={styles.body}>
                    {SKILL_TREE.map((s) => (
                        <View key={s.id} style={{ marginBottom: 12 }}>
                            <Text style={{ color: '#f4e9c1', fontWeight: '700' }}>{s.name}</Text>
                            <Text style={{ color: '#cfe3d2' }}>{s.description}</Text>
                            <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                                <Text style={{ color: '#7f9b86' }}>Cost: {s.cost}</Text>
                                <Pressable onPress={() => setState((st) => (st ? unlockSkill(st, s.id) : st))} style={{ padding: 6 }}>
                                    <Text style={{ color: '#8fd694' }}>Unlock</Text>
                                </Pressable>
                            </View>
                        </View>
                    ))}
                </ScrollView>
            </SafeAreaView>
        );
    }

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
        if (isReady(plot, t, state)) setState(harvest(state, index, t));
        else if (plot.crop) setState(water(state, index, t));
        else setState(plant(state, index, selected, t));
    };

    return (
        <SafeAreaView style={styles.screen}>
            <StatusBar style="light" />

            {debugMsg && (
                <View style={styles.debugToast} pointerEvents="none">
                    <Text style={{ color: '#fff' }}>{debugMsg}</Text>
                </View>
            )}

            <View style={styles.header}>
                <Text style={styles.title}>HarvestRPG</Text>
            </View>
            <View style={{ paddingHorizontal: 20, paddingBottom: 8, flexDirection: "row", gap: 12 }}>
                <Pressable onPress={() => setShowInventory(true)} style={{ padding: 6 }}>
                    <Text style={{ color: "#cfe3d2" }}>Inventory</Text>
                </Pressable>
                <Pressable onPress={() => setShowShop(true)} style={{ padding: 6 }}>
                    <Text style={{ color: "#cfe3d2" }}>Shop</Text>
                </Pressable>
                <Pressable onPress={() => setShowQuests(true)} style={{ padding: 6 }}>
                    <Text style={{ color: "#cfe3d2" }}>Quests</Text>
                </Pressable>
                <Pressable onPress={() => setShowSkills(true)} style={{ padding: 6 }}>
                    <Text style={{ color: "#cfe3d2" }}>Skills</Text>
                </Pressable>
                <Pressable onPress={() => setShowZones(true)} style={{ padding: 6 }}>
                    <Text style={{ color: "#cfe3d2" }}>Zones</Text>
                </Pressable>
                <Pressable onPress={() => setShowAnimals(true)} style={{ padding: 6 }}>
                    <Text style={{ color: "#cfe3d2" }}>Animals</Text>
                </Pressable>
                <Pressable onPress={() => setShowSettings(true)} style={{ padding: 6 }}>
                    <Text style={{ color: "#cfe3d2" }}>Settings</Text>
                </Pressable>
                <Pressable onPress={() => setState((s) => (s ? harvestAll(s, Date.now()) : s))} style={{ padding: 6 }}>
                    <Text style={{ color: "#8fd694" }}>Harvest All</Text>
                </Pressable>
                <Pressable onPress={async () => { setState((s) => (s ? sellAllInventory(s) : s)); await playSound('sell'); }} style={{ padding: 6 }}>
                    <Text style={{ color: "#ffd68a" }}>Sell All</Text>
                </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.body}>
                <View style={styles.grid}>
                    {state.plots.map((plot, i) => {
                        const ready = isReady(plot, now, state);
                        const pct = Math.round(progress(plot, now, state) * 100);
                        return (
                            <Pressable
                                key={i}
                                onPress={() => tapPlot(i)}
                                style={({ pressed }) => [
                                    styles.plot,
                                    ready && styles.plotReady,
                                    pressed && styles.plotPressed
                                ]}
                            >
                                <Text style={styles.plotEmoji}>{plotEmoji(plot, now, state)}</Text>
                                {plot.crop && !ready && (
                                    <View style={styles.barTrack}>
                                        <View style={[styles.barFill, { width: `${pct}%` }]} />
                                    </View>
                                )}
                                {plot.crop && !ready && !plot.watered && <Text style={styles.thirsty}>💧</Text>}
                            </Pressable>
                        );
                    })}
                </View>

                <View style={styles.seedList}>
                    {CROP_LIST.map((crop) => {
                        const seedKey = `${crop.id}_seed`;
                        return (
                            <Pressable
                                key={crop.id}
                                onPress={() => setSelected(crop.id)}
                                style={[styles.seedRowItem, crop.id === selected && styles.seedActive]}
                            >
                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                    <Text style={styles.seedEmoji}>{crop.emoji}</Text>
                                    <Text style={[styles.seedName, { marginLeft: 8 }]}>{crop.name}</Text>
                                </View>
                                <Text style={styles.seedCost}>💰 {crop.seedCost}</Text>
                                <Text style={styles.seedSell}>sells {crop.sellPrice}</Text>
                                <Text style={{ color: '#cfe3d2' }}>x{state.inventory[seedKey] || 0}</Text>
                            </Pressable>
                        );
                    })}
                </View>
                <Text style={styles.hint}>
                    Tap empty soil to plant · tap a sprout to water it · tap ripe crops to harvest.
                </Text>

                {/* Reset moved to Settings */}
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

const SOIL = "#4b3826";
const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: "#0b1220" },
    center: { alignItems: "center", justifyContent: "center" },
    loading: { color: "#cfe3d2", fontSize: 16 },

    header: {
        paddingHorizontal: 20,
        paddingTop: 12,
        paddingBottom: 8,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between"
    },
    title: { color: "#f4e9c1", fontSize: 26, fontWeight: "800" },
    stats: { flexDirection: "row", gap: 14 },
    stat: { color: "#f4e9c1", fontSize: 17, fontWeight: "600" },

    body: { padding: 16, paddingBottom: 40 },

    grid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: 10
    },
    plot: {
        width: 84,
        height: 84,
        borderRadius: 12,
        backgroundColor: SOIL,
        borderWidth: 2,
        borderColor: '#4d3623',
        alignItems: 'center',
        justifyContent: 'center'
    },
    plotReady: { borderColor: '#ffd968', backgroundColor: '#7d5a3c' },
    plotPressed: { opacity: 0.7 },
    plotEmoji: { fontSize: 32 },

    barTrack: {
        position: 'absolute',
        bottom: 8,
        width: 68,
        height: 5,
        borderRadius: 3,
        backgroundColor: '#3c2a1c',
        overflow: 'hidden'
    },
    barFill: { height: "100%", backgroundColor: "#8fd694" },
    thirsty: { position: "absolute", top: 5, right: 6, fontSize: 13 },

    sectionTitle: {
        color: "#cfe3d2",
        fontSize: 13,
        fontWeight: "700",
        letterSpacing: 1,
        textTransform: "uppercase",
        marginTop: 26,
        marginBottom: 10
    },
    seedRow: { flexDirection: "row", gap: 10, flexWrap: "wrap", justifyContent: "center" },
    seedList: { flexDirection: 'column', width: '100%', marginTop: 12 },
    seedRowItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, backgroundColor: '#152428', marginBottom: 8 },
    seed: {
        width: 110,
        paddingVertical: 12,
        borderRadius: 12,
        backgroundColor: "#152428",
        borderWidth: 2,
        borderColor: "transparent",
        alignItems: "center",
        marginBottom: 6,
        marginHorizontal: 4
    },
    seedActive: { borderColor: "#8fd694", borderWidth: 2, backgroundColor: '#153d28' },
    seedBroke: { opacity: 0.45 },
    seedEmoji: { fontSize: 26 },
    seedName: { color: "#f4e9c1", fontWeight: "700", marginTop: 4 },
    seedCost: { color: "#cfe3d2", fontSize: 12, marginTop: 2 },
    seedSell: { color: "#7f9b86", fontSize: 11 },

    hint: {
        color: "#7f9b86",
        fontSize: 13,
        textAlign: "center",
        marginTop: 24,
        lineHeight: 19
    },

    reset: { marginTop: 28, alignSelf: "center", padding: 10 },
    resetText: { color: "#6d5a4a", fontSize: 13 },

    xpContainer: {
        position: 'absolute',
        left: 16,
        right: 16,
        bottom: 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        padding: 10,
        borderRadius: 12,
        backgroundColor: 'rgba(255,255,255,0.03)'
    },
    xpBarTrack: {
        flex: 1,
        height: 12,
        borderRadius: 8,
        backgroundColor: '#0f2230',
        overflow: 'hidden',
        marginHorizontal: 8
    },
    xpBarFill: { height: '100%', backgroundColor: '#8fd694' },
    xpLevel: { color: '#f4e9c1', fontWeight: '700' },
    xpText: { color: '#cfe3d2', fontSize: 12 }
});

// debug toast style
Object.assign(styles, StyleSheet.create({
    debugToast: {
        position: 'absolute',
        top: 72,
        left: 16,
        right: 16,
        padding: 8,
        borderRadius: 8,
        backgroundColor: 'rgba(0,0,0,0.6)',
        alignItems: 'center'
    }
}));

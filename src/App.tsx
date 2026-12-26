import { useEffect, useState } from 'react';
import { MainMenu } from './components/MainMenu';
import { EscapeForgeViewport } from './components/EscapeForgeViewport';
import { EscapeMapView } from './components/EscapeMapView';
import { CharacterCodexView } from './components/CharacterCodexView';
import { DEFAULT_PROGRESS, DEFAULT_SETTINGS } from './data/gameData';
import { GameSettings, SaveProgress, ScreenView, ZoneId } from './types/game';
import { ErrorBoundary } from './components/ErrorBoundary';
import { soundEngine } from './utils/audio';

const STORAGE_PROGRESS_KEY = 'christmas-nightmare-progress-v1';
const STORAGE_SETTINGS_KEY = 'christmas-nightmare-settings-v1';

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...(JSON.parse(raw) as Partial<T>) };
  } catch {
    return fallback;
  }
}

export const MANSION_LEVEL_ROUTES: Array<{
  level: number;
  title: string;
  mapId: string;
  roomId: string;
  zoneId: ZoneId;
  subtitle: string;
}> = [
  { level: 1, title: 'Main Entrance', mapId: 'convent-haunted-sanctum', roomId: 'ground-entrance', zoneId: 'forest', subtitle: 'St. Jude Haunted Convent' },
  { level: 2, title: 'Living Room', mapId: 'cabin-mountain', roomId: 'ground-living', zoneId: 'village', subtitle: 'Snowbound Timber Lodge' },
  { level: 3, title: 'Library', mapId: 'school-boarding', roomId: 'ground-library', zoneId: 'orphanage', subtitle: 'Abandoned Boarding School' },
  { level: 4, title: 'Kitchen', mapId: 'hospital-st-jude-ward', roomId: 'ground-kitchen', zoneId: 'church', subtitle: 'St. Jude Triage & Kitchen Wing' },
  { level: 5, title: 'Attic', mapId: 'mansion-blackwood-manor', roomId: 'attic-main', zoneId: 'mansion', subtitle: 'Blackwood Manor & Attic' },
  { level: 6, title: 'Underground Prison', mapId: 'prison-underground', roomId: 'basement-prison', zoneId: 'belltower', subtitle: 'Cell Block C & Isolation' },
  { level: 7, title: 'Secret Laboratory', mapId: 'lab-research', roomId: 'basement-lab', zoneId: 'crypt', subtitle: 'Abandoned Research Lab' },
  { level: 8, title: 'Final Escape Chamber', mapId: 'bunker-sublevel-09', roomId: 'basement-escape', zoneId: 'crypt', subtitle: 'Sublevel 09 Escape Bunker' },
];

function zoneTo3DMapId(zone: ZoneId, chapterId?: number): string {
  if (chapterId) {
    const byLevel = MANSION_LEVEL_ROUTES.find((r) => r.level === chapterId);
    if (byLevel) return byLevel.mapId;
  }
  const byZone = MANSION_LEVEL_ROUTES.find((r) => r.zoneId === zone);
  return byZone?.mapId ?? 'convent-haunted-sanctum';
}

export default function App() {
  const [screen, setScreen] = useState<ScreenView>('menu');
  const [previousScreen, setPreviousScreen] = useState<ScreenView>('menu');
  const [progress, setProgress] = useState<SaveProgress>(() =>
    loadFromStorage(STORAGE_PROGRESS_KEY, DEFAULT_PROGRESS)
  );
  const [activeMapId, setActiveMapId] = useState<string>(() =>
    zoneTo3DMapId(progress.activeZone, progress.currentChapter)
  );
  const [settings, setSettings] = useState<GameSettings>(() =>
    loadFromStorage(STORAGE_SETTINGS_KEY, DEFAULT_SETTINGS)
  );

  useEffect(() => {
    soundEngine.configure(settings.audioEnabled, settings.volume);
    try {
      window.localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota issues
    }
  }, [settings]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_PROGRESS_KEY, JSON.stringify(progress));
    } catch {
      // Ignore storage quota issues
    }
  }, [progress]);

  const navigateTo = (next: ScreenView) => {
    if (next === 'map' || next === 'codex') {
      setPreviousScreen(screen);
    }
    setScreen(next);
  };

  const handleNewGame = () => {
    setProgress({
      ...DEFAULT_PROGRESS,
      currentChapter: 1,
      unlockedChapters: 1,
      clearedZones: [],
      activeZone: 'forest',
    });
    setActiveMapId(MANSION_LEVEL_ROUTES[0].mapId);
    setPreviousScreen('menu');
    setScreen('map');
  };

  const handleLevelComplete = () => {
    setProgress((prev) => {
      const currentIdx = MANSION_LEVEL_ROUTES.findIndex((r) => r.mapId === activeMapId);
      const currentLevel = currentIdx >= 0 ? currentIdx + 1 : prev.currentChapter;
      const nextLevel = Math.min(MANSION_LEVEL_ROUTES.length, currentLevel + 1);
      const currentZone = MANSION_LEVEL_ROUTES[currentLevel - 1]?.zoneId ?? prev.activeZone;
      const nextRoute = MANSION_LEVEL_ROUTES[nextLevel - 1];
      const cleared = prev.clearedZones.includes(currentZone)
        ? prev.clearedZones
        : [...prev.clearedZones, currentZone];
      return {
        ...prev,
        clearedZones: cleared,
        unlockedChapters: Math.max(prev.unlockedChapters, nextLevel),
        currentChapter: nextLevel,
        activeZone: nextRoute?.zoneId ?? prev.activeZone,
      };
    });
  };

  const handleContinue = () => {
    setActiveMapId(zoneTo3DMapId(progress.activeZone, progress.currentChapter));
    setScreen('gameplay');
  };

  const handleSelectChapter = (chapterId: number, zoneId: ZoneId, mapId?: string) => {
    const resolvedMapId = mapId ?? zoneTo3DMapId(zoneId, chapterId);
    setActiveMapId(resolvedMapId);
    setProgress((prev) => ({
      ...prev,
      currentChapter: chapterId,
      unlockedChapters: Math.max(prev.unlockedChapters, chapterId),
      activeZone: zoneId,
    }));
    setScreen('gameplay');
  };

  const handleResetProgress = () => {
    setProgress(DEFAULT_PROGRESS);
    setSettings(DEFAULT_SETTINGS);
  };

  if (screen === 'gameplay') {
    return (
      <ErrorBoundary
        fallbackTitle="3D View Encountered an Error"
        resetLabel="Return to Menu"
        onReset={() => setScreen('menu')}
      >
        <EscapeForgeViewport
          initialMapId={activeMapId}
          settings={settings}
          onUpdateSettings={setSettings}
          onOpenParishMap={() => navigateTo('map')}
          onOpenCodex={() => navigateTo('codex')}
          onLevelComplete={handleLevelComplete}
          onQuitToMenu={() => setScreen('menu')}
        />
      </ErrorBoundary>
    );
  }

  if (screen === 'map') {
    return (
      <ErrorBoundary
        fallbackTitle="3D Escape Map Error"
        resetLabel="Back"
        onReset={() => setScreen(previousScreen === 'gameplay' ? 'gameplay' : 'menu')}
      >
        <EscapeMapView
          progress={progress}
          onBack={() => setScreen(previousScreen === 'gameplay' ? 'gameplay' : 'menu')}
          onEnterZone={(zoneId, chapterId, mapId) => handleSelectChapter(chapterId, zoneId, mapId)}
        />
      </ErrorBoundary>
    );
  }

  if (screen === 'codex') {
    return (
      <CharacterCodexView
        onBack={() => setScreen(previousScreen === 'gameplay' ? 'gameplay' : 'menu')}
      />
    );
  }

  return (
    <MainMenu
      progress={progress}
      settings={settings}
      onUpdateSettings={setSettings}
      onNewGame={handleNewGame}
      onContinue={handleContinue}
      onOpenMap={() => navigateTo('map')}
      onOpenCodex={() => navigateTo('codex')}
      onSelectChapter={handleSelectChapter}
      onResetProgress={handleResetProgress}
    />
  );
}

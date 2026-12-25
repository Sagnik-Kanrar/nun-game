import { useEffect, useState } from 'react';
import { MainMenu } from './components/MainMenu';
import { EscapeForgeViewport } from './components/EscapeForgeViewport';
import { EscapeMapView } from './components/EscapeMapView';
import { CharacterCodexView } from './components/CharacterCodexView';
import { DEFAULT_PROGRESS, DEFAULT_SETTINGS } from './data/gameData';
import { GameSettings, SaveProgress, ScreenView, ZoneId } from './types/game';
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

function zoneTo3DMapId(zone: ZoneId): string {
  switch (zone) {
    case 'crypt':
      return 'bunker-sublevel-09';
    case 'orphanage':
      return 'orphanage-abandoned';
    case 'belltower':
      return 'hotel-grand-overlook';
    case 'village':
      return 'cabin-mountain';
    case 'mansion':
      return 'mansion-blackwood-manor';
    case 'forest':
    case 'church':
    default:
      return 'convent-haunted-sanctum';
  }
}

export default function App() {
  const [screen, setScreen] = useState<ScreenView>('menu');
  const [previousScreen, setPreviousScreen] = useState<ScreenView>('menu');
  const [progress, setProgress] = useState<SaveProgress>(() =>
    loadFromStorage(STORAGE_PROGRESS_KEY, DEFAULT_PROGRESS)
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
      unlockedChapters: Math.max(progress.unlockedChapters, 2),
      activeZone: 'forest',
    });
    setScreen('gameplay');
  };

  const handleContinue = () => {
    setScreen('gameplay');
  };

  const handleSelectChapter = (chapterId: number, zoneId: ZoneId) => {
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
      <EscapeForgeViewport
        initialMapId={zoneTo3DMapId(progress.activeZone)}
        settings={settings}
        onUpdateSettings={setSettings}
        onOpenParishMap={() => navigateTo('map')}
        onOpenCodex={() => navigateTo('codex')}
        onQuitToMenu={() => setScreen('menu')}
      />
    );
  }

  if (screen === 'map') {
    return (
      <EscapeMapView
        progress={progress}
        onBack={() => setScreen(previousScreen === 'gameplay' ? 'gameplay' : 'menu')}
        onEnterZone={(zoneId, chapterId) => handleSelectChapter(chapterId, zoneId)}
      />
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

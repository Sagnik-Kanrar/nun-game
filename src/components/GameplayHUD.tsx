import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BatteryCharging,
  BookOpen,
  Compass,
  DoorClosed,
  Flashlight,
  FlashlightOff,
  Footprints,
  Heart,
  KeyRound,
  Pause,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { ASSETS, CHAPTERS } from '../data/gameData';
import { GameSettings, InventoryItem, ZoneId } from '../types/game';
import { SettingsModal } from './SettingsModal';
import { soundEngine } from '../utils/audio';

interface GameplayHUDProps {
  chapterId: number;
  zoneId: ZoneId;
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onOpenMap: () => void;
  onOpenCodex: () => void;
  onQuitToMenu: () => void;
  onResetProgress: () => void;
  onObjectiveAdvance: (completedVestry: boolean, chapterCleared: boolean) => void;
}

type Stance = 'walk' | 'crouch' | 'run';
type ToastState = { title: string; subtitle: string; tone: 'gold' | 'blue' | 'danger' } | null;

export function GameplayHUD({
  chapterId,
  settings,
  onUpdateSettings,
  onOpenMap,
  onOpenCodex,
  onQuitToMenu,
  onResetProgress,
  onObjectiveAdvance,
}: GameplayHUDProps) {
  const chapter = CHAPTERS.find((c) => c.id === chapterId) || CHAPTERS[2];

  // Core HUD state seeded faithfully to the Stitch design screenshot
  const [health, setHealth] = useState(82);
  const [stamina, setStamina] = useState(74);
  const [battery, setBattery] = useState(68);
  const [flashlightOn, setFlashlightOn] = useState(true);
  const [stance, setStance] = useState<Stance>('walk');
  const [selectedSlot, setSelectedSlot] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  // Interactive scene progression
  const [doorUnlocked, setDoorUnlocked] = useState(false);
  const [relicCollected, setRelicCollected] = useState(false);
  const [hiding, setHiding] = useState(false);
  const [threatActive, setThreatActive] = useState(false);
  const [chapterComplete, setChapterComplete] = useState(false);
  const [caught, setCaught] = useState(false);

  const [inventory, setInventory] = useState<InventoryItem[]>([
    {
      slot: 0,
      id: 'flashlight',
      label: 'Flashlight',
      icon: 'flashlight',
      usable: true,
      description: 'Tactical beam. Conserve batteries in darkness.',
    },
    {
      slot: 1,
      id: 'vestry-key',
      label: 'Brass Vestry Key',
      icon: 'key',
      usable: true,
      description: 'Unlocks the carved oak Sanctuary Vestry Door.',
    },
    {
      slot: 2,
      id: 'battery',
      label: 'Spare Battery',
      icon: 'battery',
      usable: true,
      description: 'Restores +32% flashlight charge.',
    },
    {
      slot: 3,
      id: null,
      label: 'Empty',
      icon: null,
      usable: false,
    },
  ]);

  const [toast, setToast] = useState<ToastState>({
    title: 'Item Collected',
    subtitle: 'Brass Vestry Key',
    tone: 'gold',
  });

  // Pointer-tracked flashlight position (percentage of viewport)
  const [beamPos, setBeamPos] = useState({ x: 52, y: 48 });
  const containerRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((next: ToastState, autoDismissMs = 0) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(next);
    if (next && autoDismissMs > 0) {
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, autoDismissMs);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const difficultyDrainMult =
    settings.difficulty === 'story' ? 0.45 : settings.difficulty === 'nightmare' ? 1.85 : 1;

  // Dynamic gameplay loop: battery drain, stamina recovery/drain, Nun patrol encounter
  useEffect(() => {
    if (isPaused || showSettings || chapterComplete || caught) return;

    const timer = window.setInterval(() => {
      setBattery((prev) => {
        if (!flashlightOn) return prev;
        const drain = (threatActive ? 1.4 : 0.45) * difficultyDrainMult;
        const next = Math.max(0, Number((prev - drain).toFixed(1)));
        if (next === 0) {
          setFlashlightOn(false);
          soundEngine.playFlashlight(false);
          showToast(
            { title: 'Battery Depleted', subtitle: 'Use Spare Battery [3]', tone: 'danger' },
            4500
          );
        }
        return next;
      });

      setStamina((prev) => {
        if (stance === 'run') {
          const next = Math.max(0, Number((prev - 3.2 * difficultyDrainMult).toFixed(1)));
          if (next === 0) {
            setStance('walk');
          }
          return next;
        }
        const regen = stance === 'crouch' ? 2.4 : 1.5;
        return Math.min(100, Number((prev + regen).toFixed(1)));
      });
    }, 450);

    return () => window.clearInterval(timer);
  }, [
    isPaused,
    showSettings,
    chapterComplete,
    caught,
    flashlightOn,
    stance,
    threatActive,
    difficultyDrainMult,
    showToast,
  ]);

  // If the Nun patrol is active and player stands uncovered with flashlight on, drain health slowly
  useEffect(() => {
    if (!threatActive || isPaused || showSettings || chapterComplete || caught) return;

    if (hiding) {
      const clearTimer = window.setTimeout(() => {
        setThreatActive(false);
        showToast(
          { title: 'Safe for Now', subtitle: 'Sister Agatha passed the altar', tone: 'blue' },
          3500
        );
      }, 3200);
      return () => window.clearTimeout(clearTimer);
    }

    const damageTick = window.setInterval(() => {
      const exposure = stance === 'run' ? 9 : flashlightOn ? 5.5 : 1.8;
      setHealth((prev) => {
        const next = Math.max(0, Math.round(prev - exposure * difficultyDrainMult));
        if (next === 0) {
          setCaught(true);
          soundEngine.playDangerSting();
        }
        return next;
      });
    }, 900);

    return () => window.clearInterval(damageTick);
  }, [
    threatActive,
    hiding,
    stance,
    flashlightOn,
    isPaused,
    showSettings,
    chapterComplete,
    caught,
    difficultyDrainMult,
    showToast,
  ]);

  const toggleFlashlight = useCallback(() => {
    if (battery <= 0 && !flashlightOn) {
      showToast(
        { title: 'No Charge', subtitle: 'Select slot [3] for Spare Battery', tone: 'danger' },
        3000
      );
      return;
    }
    setFlashlightOn((prev) => {
      const next = !prev;
      soundEngine.playFlashlight(next);
      return next;
    });
  }, [battery, flashlightOn, showToast]);

  const useSpareBattery = useCallback(() => {
    const batItem = inventory.find((i) => i.id === 'battery');
    if (!batItem) return;
    setBattery((prev) => Math.min(100, Math.round(prev + 32)));
    setFlashlightOn(true);
    setInventory((prev) =>
      prev.map((item) =>
        item.id === 'battery'
          ? { slot: item.slot, id: null, label: 'Empty', icon: null, usable: false }
          : item
      )
    );
    soundEngine.playPickup();
    showToast(
      { title: 'Flashlight Recharged', subtitle: '+32% Battery Restored', tone: 'gold' },
      3500
    );
  }, [inventory, showToast]);

  const handleSelectSlot = useCallback(
    (slotIdx: number) => {
      setSelectedSlot(slotIdx);
      soundEngine.playClick();
      const item = inventory[slotIdx];
      if (!item || !item.id) return;
      if (item.id === 'flashlight') {
        toggleFlashlight();
      } else if (item.id === 'battery') {
        useSpareBattery();
      } else {
        showToast({ title: 'Equipped', subtitle: item.label, tone: 'blue' }, 2500);
      }
    },
    [inventory, toggleFlashlight, useSpareBattery, showToast]
  );

  const toggleStance = useCallback((mode: 'crouch' | 'run') => {
    soundEngine.playClick();
    setHiding(false);
    setStance((prev) => (prev === mode ? 'walk' : mode));
  }, []);

  const toggleHide = useCallback(() => {
    soundEngine.playClick();
    setHiding((prev) => {
      const next = !prev;
      if (next) {
        setFlashlightOn(false);
        showToast(
          { title: 'Hidden in Cupboard', subtitle: 'Hold still until footsteps fade', tone: 'blue' },
          3500
        );
      }
      return next;
    });
  }, [showToast]);

  const handleInteract = useCallback(() => {
    if (hiding) {
      setHiding(false);
      soundEngine.playClick();
      return;
    }

    if (!doorUnlocked) {
      soundEngine.playUnlock();
      setDoorUnlocked(true);
      onObjectiveAdvance(true, false);
      showToast(
        { title: 'Door Unlocked', subtitle: 'Sanctuary Vestry Door Opened', tone: 'gold' },
        4000
      );
      // Trigger eerie Sister Agatha patrol shortly after the loud door latch
      window.setTimeout(() => {
        soundEngine.playDangerSting();
        setThreatActive(true);
        showToast(
          { title: 'Choir Hymn Echoing', subtitle: 'Press [H] to hide in the cupboard!', tone: 'danger' },
          5500
        );
      }, 1500);
      return;
    }

    if (!relicCollected) {
      soundEngine.playPickup();
      setRelicCollected(true);
      setInventory((prev) =>
        prev.map((item) =>
          item.slot === 3
            ? {
                slot: 3,
                id: 'relic',
                label: 'Bell Tower Seal',
                icon: 'relic',
                usable: false,
                description: 'Unlocks the stairwell to the Church Bell Tower.',
              }
            : item
        )
      );
      showToast(
        { title: 'Relic Discovered', subtitle: 'Bell Tower Seal added to Slot 4', tone: 'gold' },
        4000
      );
      return;
    }

    // Escape through the vestry stairwell
    soundEngine.playBellToll();
    onObjectiveAdvance(true, true);
    setChapterComplete(true);
  }, [hiding, doorUnlocked, relicCollected, onObjectiveAdvance, showToast]);

  const restartScene = () => {
    soundEngine.playClick();
    setHealth(82);
    setStamina(74);
    setBattery(68);
    setFlashlightOn(true);
    setStance('walk');
    setDoorUnlocked(false);
    setRelicCollected(false);
    setHiding(false);
    setThreatActive(false);
    setChapterComplete(false);
    setCaught(false);
    setIsPaused(false);
    setInventory([
      {
        slot: 0,
        id: 'flashlight',
        label: 'Flashlight',
        icon: 'flashlight',
        usable: true,
      },
      {
        slot: 1,
        id: 'vestry-key',
        label: 'Brass Vestry Key',
        icon: 'key',
        usable: true,
      },
      {
        slot: 2,
        id: 'battery',
        label: 'Spare Battery',
        icon: 'battery',
        usable: true,
      },
      {
        slot: 3,
        id: null,
        label: 'Empty',
        icon: null,
        usable: false,
      },
    ]);
    showToast({ title: 'Checkpoint Restored', subtitle: 'Brass Vestry Key', tone: 'gold' }, 3500);
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showSettings) return;
      const k = e.key.toLowerCase();
      if (k === 'escape' || k === 'p') {
        setIsPaused((prev) => !prev);
      } else if (isPaused || chapterComplete || caught) {
        return;
      } else if (k === 'f') {
        toggleFlashlight();
      } else if (k === 'e') {
        handleInteract();
      } else if (k === 'c') {
        toggleStance('crouch');
      } else if (e.key === 'Shift') {
        toggleStance('run');
      } else if (k === 'h') {
        toggleHide();
      } else if (k === 'm') {
        onOpenMap();
      } else if (k === '1' || k === '2' || k === '3' || k === '4') {
        handleSelectSlot(Number(k) - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isPaused,
    showSettings,
    chapterComplete,
    caught,
    toggleFlashlight,
    handleInteract,
    toggleStance,
    toggleHide,
    onOpenMap,
    handleSelectSlot,
  ]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!settings.flashlightTracking || !containerRef.current || hiding) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setBeamPos({ x: Math.max(10, Math.min(90, x)), y: Math.max(10, Math.min(90, y)) });
  };

  const objectiveProgress = !doorUnlocked ? '01 / 02' : '02 / 02';
  const objectiveText = !doorUnlocked
    ? 'Unlock the Sanctuary Vestry Door'
    : !relicCollected
      ? 'Hide from Sister Agatha & Recover the Seal'
      : 'Ascend to the Church Bell Tower';

  const interactLabel = hiding
    ? 'Exit Cupboard'
    : !doorUnlocked
      ? 'Unlock Vestry Door'
      : !relicCollected
        ? 'Recover Bell Tower Seal'
        : 'Enter Bell Tower Stairwell';

  const stanceScale = stance === 'crouch' ? 'scale-[1.03] translate-y-2' : stance === 'run' ? 'scale-[1.05]' : 'scale-100';
  const isFlickering = flashlightOn && (battery < 22 || threatActive);

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      className="screen-enter relative min-h-screen w-full flex flex-col justify-between overflow-hidden bg-[#0A0E14] select-none"
    >
      {/* First-Person Flashlight Gameplay Scene */}
      <img
        src={ASSETS.gameplayChurch}
        alt="First-person flashlight view inside a frost-covered Gothic Christmas church facing a locked oak door"
        referrerPolicy="no-referrer"
        className={`absolute inset-0 w-full h-full object-cover object-center transition-all duration-300 ease-out ${stanceScale} ${
          isFlickering ? 'beam-flicker' : ''
        }`}
        style={{
          opacity: hiding ? 0.28 : flashlightOn ? 1 : 0.3,
          filter: doorUnlocked ? 'brightness(1.08) contrast(1.02)' : 'none',
        }}
      />

      {/* Interactive Flashlight Cone Mask when enabled */}
      {flashlightOn && !hiding && settings.flashlightTracking && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none transition-opacity duration-200"
          style={{
            background: `radial-gradient(circle 340px at ${beamPos.x}% ${beamPos.y}%, rgba(238,192,104,0.06) 0%, rgba(10,14,20,0.22) 55%, rgba(10,14,20,0.72) 100%)`,
          }}
        />
      )}

      {/* Cupboard Wooden Slats Overlay when hiding */}
      {hiding && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'repeating-linear-gradient(90deg, rgba(10,14,20,0.92) 0px, rgba(10,14,20,0.92) 48px, rgba(10,14,20,0.18) 48px, rgba(10,14,20,0.18) 72px)',
          }}
        />
      )}

      {/* Subtle Perimeter Vignette */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-[#0A0E14]/75 via-transparent to-[#0A0E14]/82 pointer-events-none"
      />

      {/* Crimson Danger Vignette when Sister Agatha approaches */}
      {threatActive && !hiding && (
        <div
          aria-hidden="true"
          className="danger-vignette absolute inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 120px rgba(147, 0, 10, 0.72)',
          }}
        />
      )}

      {/* TOP HUD BAR */}
      <header className="relative z-10 flex items-start justify-between gap-4 p-4 md:p-8">
        {/* Top-Left Cluster: Health + Objective Tracker */}
        <div className="flex flex-col gap-2 max-w-xs sm:max-w-sm">
          {/* Health Indicator */}
          <div className="inline-flex items-center gap-2.5 px-2.5 py-1.5 rounded-sm bg-[#0A0E14]/85 border border-[#44474E]/70 w-fit">
            <Heart
              className={`w-4 h-4 ${health < 35 ? 'text-[#FD706B]' : 'text-[#FFB3AE]'} fill-current`}
            />
            <div
              className="w-24 h-1.5 rounded-full bg-[#31353C] overflow-hidden"
              role="progressbar"
              aria-label="Health"
              aria-valuenow={health}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full bg-[#FFB3AE] rounded-full transition-all duration-200"
                style={{ width: `${health}%` }}
              />
            </div>
            <span className="font-mono text-xs text-[#DFE2EB] tabular-nums">{health}%</span>
          </div>

          {/* Objective Tracker */}
          <article className="flex flex-col gap-1 px-4 py-2.5 rounded-sm bg-[#0A0E14]/82 border border-[#44474E]/70">
            <div className="flex items-center justify-between gap-4">
              <span className="font-label text-[11px] font-semibold text-[#EEC068] tracking-widest">
                Objective
              </span>
              <span className="font-mono text-xs text-[#C4C6CF] tabular-nums">
                {objectiveProgress}
              </span>
            </div>
            <p className="font-body text-sm text-[#DFE2EB]">{objectiveText}</p>
            {threatActive && (
              <p className="font-label text-[11px] font-semibold text-[#FD706B] tracking-wider">
                {hiding ? 'Threat nearby · Stay hidden' : 'Sister Agatha hears movement · Hide [H]'}
              </p>
            )}
          </article>
        </div>

        {/* Top-Right Cluster: Toast + Pause Button */}
        <div className="flex items-start gap-2.5">
          {toast && (
            <div
              role="status"
              className={`hidden sm:flex items-center gap-3 px-4 py-2 rounded-sm bg-[#0A0E14]/90 border ${
                toast.tone === 'danger'
                  ? 'border-[#FFB4AB]/70'
                  : toast.tone === 'blue'
                    ? 'border-[#B0C7F1]/70'
                    : 'border-[#EEC068]/70'
              }`}
            >
              {toast.tone === 'danger' ? (
                <Sparkles className="w-5 h-5 text-[#FD706B] shrink-0" />
              ) : (
                <KeyRound
                  className={`w-5 h-5 shrink-0 ${
                    toast.tone === 'blue' ? 'text-[#B0C7F1]' : 'text-[#EEC068]'
                  }`}
                />
              )}
              <div className="flex flex-col">
                <span
                  className={`font-label text-[11px] font-semibold tracking-wider ${
                    toast.tone === 'danger'
                      ? 'text-[#FD706B]'
                      : toast.tone === 'blue'
                        ? 'text-[#B0C7F1]'
                        : 'text-[#EEC068]'
                  }`}
                >
                  {toast.title}
                </span>
                <span className="font-body text-sm text-[#DFE2EB]">{toast.subtitle}</span>
              </div>
            </div>
          )}

          <button
            type="button"
            aria-label="Pause game"
            onClick={() => {
              soundEngine.playClick();
              setIsPaused(true);
            }}
            className="inline-flex items-center justify-center w-10 h-10 rounded-sm bg-[#0A0E14]/85 text-[#DFE2EB] border border-[#44474E] transition-colors hover:border-[#EEC068] hover:text-[#EEC068]"
          >
            <Pause className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* CENTER VIEWPORT: Reticle + Contextual Interaction Prompts */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 pointer-events-none gap-4">
        <div
          aria-hidden="true"
          className={`w-1.5 h-1.5 rounded-full transition-colors ${
            threatActive && !hiding ? 'bg-[#FD706B]' : 'bg-[#DFE2EB]/80'
          }`}
        />

        <div className="flex flex-wrap items-center justify-center gap-2.5 pointer-events-auto">
          <button
            type="button"
            onClick={handleInteract}
            className="inline-flex items-center justify-center gap-2.5 px-4 py-2 rounded-sm bg-[#0A0E14]/90 text-[#DFE2EB] border border-[#EEC068]/75 transition-colors hover:bg-[#181C22] hover:border-[#EEC068]"
          >
            <span className="font-mono text-xs text-[#412D00] bg-[#EEC068] px-1.5 py-0.5 rounded-sm font-semibold">
              E
            </span>
            <span className="font-label text-sm font-semibold tracking-wider whitespace-nowrap">
              {interactLabel}
            </span>
          </button>

          {threatActive && !hiding && (
            <button
              type="button"
              onClick={toggleHide}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-sm bg-[#6F030E]/90 text-[#FFDAD6] border border-[#FFB4AB]/60 transition-colors hover:bg-[#93000A]"
            >
              <span className="font-mono text-xs bg-[#0A0E14]/80 text-[#FFB3AE] px-1.5 py-0.5 rounded-sm">
                H
              </span>
              <span className="font-label text-sm font-semibold tracking-wider whitespace-nowrap">
                Hide in Cupboard
              </span>
            </button>
          )}
        </div>
      </main>

      {/* BOTTOM HUD BAR */}
      <footer className="relative z-10 grid grid-cols-1 md:grid-cols-3 items-end gap-4 p-4 md:p-8">
        {/* Bottom-Left: Stamina Bar + Crouch & Run Controls */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-sm bg-[#0A0E14]/85 border border-[#44474E]/70 w-fit">
            <Footprints className="w-4 h-4 text-[#B0C7F1]" />
            <div
              className="w-32 h-1.5 rounded-full bg-[#31353C] overflow-hidden"
              role="progressbar"
              aria-label="Stamina"
              aria-valuenow={Math.round(stamina)}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full bg-[#B0C7F1] rounded-full transition-all duration-150"
                style={{ width: `${stamina}%` }}
              />
            </div>
            <span className="font-mono text-xs text-[#C4C6CF] tabular-nums">
              {Math.round(stamina)}%
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => toggleStance('crouch')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-sm bg-[#0A0E14]/85 border transition-colors whitespace-nowrap ${
                stance === 'crouch'
                  ? 'border-[#EEC068] text-[#EEC068]'
                  : 'border-[#44474E]/70 text-[#C4C6CF] hover:border-[#B0C7F1] hover:text-[#DFE2EB]'
              }`}
            >
              <span className="font-mono text-xs text-[#B0C7F1]">[C]</span>
              <span className="font-label text-[11px] font-semibold tracking-wider">Crouch</span>
            </button>

            <button
              type="button"
              onClick={() => toggleStance('run')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-sm bg-[#0A0E14]/85 border transition-colors whitespace-nowrap ${
                stance === 'run'
                  ? 'border-[#EEC068] text-[#EEC068]'
                  : 'border-[#44474E]/70 text-[#C4C6CF] hover:border-[#B0C7F1] hover:text-[#DFE2EB]'
              }`}
            >
              <span className="font-mono text-xs text-[#B0C7F1]">[SHIFT]</span>
              <span className="font-label text-[11px] font-semibold tracking-wider">Run</span>
            </button>

            <button
              type="button"
              onClick={toggleHide}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-sm bg-[#0A0E14]/85 border transition-colors whitespace-nowrap ${
                hiding
                  ? 'border-[#EEC068] text-[#EEC068]'
                  : 'border-[#44474E]/70 text-[#C4C6CF] hover:border-[#B0C7F1] hover:text-[#DFE2EB]'
              }`}
            >
              <DoorClosed className="w-3.5 h-3.5 text-[#B0C7F1]" />
              <span className="font-label text-[11px] font-semibold tracking-wider">Hide</span>
            </button>
          </div>
        </div>

        {/* Bottom-Center: Quick Inventory Slots */}
        <div
          className="flex items-center justify-start md:justify-center gap-2"
          role="toolbar"
          aria-label="Quick Inventory"
        >
          {inventory.map((item, idx) => {
            const isSelected = selectedSlot === idx;
            const isEmpty = !item.id;
            return (
              <button
                key={item.slot}
                type="button"
                title={item.label}
                aria-label={`Slot ${idx + 1}: ${item.label}`}
                onClick={() => handleSelectSlot(idx)}
                className={`relative flex flex-col items-center justify-center w-14 h-14 rounded-sm border transition-colors ${
                  isSelected
                    ? 'bg-[#0A0E14]/95 border-[#EEC068] text-[#EEC068]'
                    : isEmpty
                      ? 'bg-[#0A0E14]/60 border-[#44474E]/50 text-[#8E9099]'
                      : 'bg-[#0A0E14]/85 border-[#44474E] text-[#DFE2EB] hover:border-[#EEC068]'
                }`}
              >
                {item.icon === 'flashlight' && <Flashlight className="w-5 h-5" />}
                {item.icon === 'key' && <KeyRound className="w-5 h-5" />}
                {item.icon === 'battery' && <BatteryCharging className="w-5 h-5" />}
                {item.icon === 'relic' && <Sparkles className="w-5 h-5 text-[#EEC068]" />}
                <span className="font-mono text-[11px] text-[#C4C6CF] tabular-nums mt-0.5">
                  {idx + 1}
                </span>
              </button>
            );
          })}
        </div>

        {/* Bottom-Right: Flashlight Battery Indicator */}
        <div className="flex items-center justify-start md:justify-end">
          <button
            type="button"
            onClick={toggleFlashlight}
            className={`inline-flex items-center gap-3 px-4 py-2 rounded-sm bg-[#0A0E14]/85 border transition-colors ${
              flashlightOn ? 'border-[#EEC068]/70 hover:border-[#EEC068]' : 'border-[#44474E]/70 hover:border-[#B0C7F1]'
            }`}
          >
            {flashlightOn ? (
              <Flashlight className="w-5 h-5 text-[#EEC068]" />
            ) : (
              <FlashlightOff className="w-5 h-5 text-[#8E9099]" />
            )}
            <div className="flex flex-col items-start gap-1">
              <div className="flex items-center justify-between w-24">
                <span className="font-mono text-[11px] text-[#C4C6CF]">[F] BEAM</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    battery < 22 ? 'text-[#FD706B]' : 'text-[#EEC068]'
                  }`}
                >
                  {Math.round(battery)}%
                </span>
              </div>
              <div className="w-24 h-1.5 rounded-full bg-[#31353C] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-200 ${
                    battery < 22 ? 'bg-[#FD706B]' : 'bg-[#EEC068]'
                  }`}
                  style={{ width: `${battery}%` }}
                />
              </div>
            </div>
          </button>
        </div>
      </footer>

      {/* Pause Overlay */}
      {isPaused && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pause-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#000000]/80 backdrop-blur-[2px]"
        >
          <article className="screen-enter w-full max-w-sm flex flex-col gap-5 p-6 rounded-sm bg-[#181C22] border border-[#44474E]">
            <header className="flex flex-col gap-1 border-b border-[#44474E]/60 pb-3">
              <h2 id="pause-title" className="font-headline text-2xl font-semibold text-[#DFE2EB]">
                Game Paused
              </h2>
              <p className="font-label text-xs font-semibold text-[#EEC068] tracking-widest">
                Chapter {String(chapter.id).padStart(2, '0')} — {chapter.title}
              </p>
            </header>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setIsPaused(false);
                }}
                className="w-full px-5 py-2.5 rounded-sm bg-[#EEC068] text-[#412D00] font-label text-sm font-semibold hover:bg-[#F9CA71] transition-colors"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onOpenMap();
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-sm bg-[#1C2026] text-[#DFE2EB] border border-[#44474E] font-label text-sm font-semibold hover:border-[#EEC068] transition-colors"
              >
                <Compass className="w-4 h-4 text-[#B0C7F1]" />
                <span>Escape Map</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onOpenCodex();
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-sm bg-[#1C2026] text-[#DFE2EB] border border-[#44474E] font-label text-sm font-semibold hover:border-[#EEC068] transition-colors"
              >
                <BookOpen className="w-4 h-4 text-[#EEC068]" />
                <span>Character Codex</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setShowSettings(true);
                }}
                className="w-full px-5 py-2.5 rounded-sm bg-[#1C2026] text-[#DFE2EB] border border-[#44474E] font-label text-sm font-semibold hover:border-[#EEC068] transition-colors"
              >
                Settings
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onQuitToMenu();
                }}
                className="w-full px-5 py-2.5 rounded-sm bg-[#6F030E] text-[#FD706B] border border-[#FFB4AB]/40 font-label text-sm font-semibold hover:bg-[#93000A] hover:text-[#FFDAD6] transition-colors"
              >
                Quit to Menu
              </button>
            </div>
          </article>
        </div>
      )}

      {/* Caught / Game Over Overlay */}
      {caught && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A0E14]/90 backdrop-blur-sm"
        >
          <article className="screen-enter w-full max-w-md flex flex-col gap-5 p-6 rounded-sm bg-[#181C22] border border-[#FFB4AB]/50">
            <header className="border-b border-[#44474E]/60 pb-3">
              <p className="font-label text-xs font-semibold text-[#FD706B] tracking-widest">
                Sister Agatha Found You
              </p>
              <h2 className="font-display text-3xl font-bold text-[#DFE2EB] mt-1">
                The Curse Claims Another
              </h2>
            </header>
            <p className="font-body text-sm text-[#C4C6CF] leading-relaxed">
              Cut your flashlight and slip inside wooden cupboards with <span className="font-mono text-[#EEC068]">[H]</span> when the choir hymn grows loud.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onQuitToMenu}
                className="px-4 py-2 rounded-sm bg-[#1C2026] text-[#DFE2EB] border border-[#44474E] text-sm font-semibold hover:border-[#EEC068]"
              >
                Main Menu
              </button>
              <button
                type="button"
                onClick={restartScene}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-sm bg-[#EEC068] text-[#412D00] text-sm font-semibold hover:bg-[#F9CA71]"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Play Again</span>
              </button>
            </div>
          </article>
        </div>
      )}

      {/* Chapter Cleared Overlay */}
      {chapterComplete && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A0E14]/90 backdrop-blur-sm"
        >
          <article className="screen-enter w-full max-w-md flex flex-col gap-5 p-6 rounded-sm bg-[#181C22] border border-[#EEC068]/60">
            <header className="border-b border-[#44474E]/60 pb-3">
              <p className="font-label text-xs font-semibold text-[#EEC068] tracking-widest">
                Sanctuary Cleared
              </p>
              <h2 className="font-display text-3xl font-bold text-[#DFE2EB] mt-1">
                Vestry Stairwell Unlocked
              </h2>
            </header>
            <p className="font-body text-sm text-[#C4C6CF] leading-relaxed">
              You recovered the Bell Tower Seal and slipped past Sister Agatha into the ascending timber belfry.
            </p>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-sm bg-[#0A0E14]/90 border border-[#44474E]/60">
                <span className="text-[#8E9099] block">Health Remaining</span>
                <span className="font-mono text-base text-[#DFE2EB] tabular-nums">{health}%</span>
              </div>
              <div className="p-3 rounded-sm bg-[#0A0E14]/90 border border-[#44474E]/60">
                <span className="text-[#8E9099] block">Battery Remaining</span>
                <span className="font-mono text-base text-[#EEC068] tabular-nums">
                  {Math.round(battery)}%
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={onOpenMap}
                className="px-4 py-2 rounded-sm bg-[#1C2026] text-[#DFE2EB] border border-[#44474E] text-sm font-semibold hover:border-[#EEC068]"
              >
                View Escape Map
              </button>
              <button
                type="button"
                onClick={restartScene}
                className="px-5 py-2 rounded-sm bg-[#EEC068] text-[#412D00] text-sm font-semibold hover:bg-[#F9CA71]"
              >
                Play Again
              </button>
            </div>
          </article>
        </div>
      )}

      {/* Settings Modal from Pause */}
      {showSettings && (
        <SettingsModal
          settings={settings}
          onUpdate={onUpdateSettings}
          onClose={() => setShowSettings(false)}
          onResetProgress={() => {
            onResetProgress();
            setShowSettings(false);
            restartScene();
          }}
        />
      )}
    </div>
  );
}

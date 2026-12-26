import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Compass,
  Crosshair,
  Eye,
  EyeOff,
  KeyRound,
  Layers,
  Lock,
  MapPin,
  Maximize2,
  Navigation,
  RotateCcw,
  Skull,
  Sparkles,
  Target,
  Unlock,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { FLOOR_META } from './mansionData';
import type { SaveProgress, ZoneId } from '../types/game';
import type { FloorFilterId } from './types';
import { getAdaptedMapById, useMansionMapStore } from './useMansionMapStore';
import { MansionScene3D } from './components/MansionScene3D';
import { ErrorBoundary } from '../components/ErrorBoundary';

interface CampaignLevelDef {
  level: number;
  title: string;
  mapId: string;
  roomId: string;
  zoneId: ZoneId;
  subtitle: string;
}

const CAMPAIGN_LEVELS: CampaignLevelDef[] = [
  { level: 1, title: 'Main Entrance', mapId: 'convent-haunted-sanctum', roomId: 'ground-entrance', zoneId: 'forest', subtitle: 'St. Jude Haunted Convent' },
  { level: 2, title: 'Living Room', mapId: 'cabin-mountain', roomId: 'ground-living', zoneId: 'village', subtitle: 'Snowbound Timber Lodge' },
  { level: 3, title: 'Library', mapId: 'school-boarding', roomId: 'ground-library', zoneId: 'orphanage', subtitle: 'Abandoned Boarding School' },
  { level: 4, title: 'Kitchen', mapId: 'hospital-st-jude-ward', roomId: 'ground-kitchen', zoneId: 'church', subtitle: 'St. Jude Triage & Kitchen' },
  { level: 5, title: 'Attic', mapId: 'mansion-blackwood-manor', roomId: 'attic-main', zoneId: 'mansion', subtitle: 'Blackwood Manor & Attic' },
  { level: 6, title: 'Underground Prison', mapId: 'prison-underground', roomId: 'basement-prison', zoneId: 'belltower', subtitle: 'Cell Block C & Isolation' },
  { level: 7, title: 'Secret Laboratory', mapId: 'lab-research', roomId: 'basement-lab', zoneId: 'crypt', subtitle: 'Abandoned Research Lab' },
  { level: 8, title: 'Final Escape Chamber', mapId: 'bunker-sublevel-09', roomId: 'basement-escape', zoneId: 'crypt', subtitle: 'Sublevel 09 Escape Bunker' },
];

interface HauntedMansionMapProps {
  progress?: SaveProgress;
  onClose: () => void;
  onSelectLevel?: (zoneId: ZoneId, chapterId: number, mapId: string) => void;
}

const FLOOR_BUTTONS: { id: FloorFilterId; label: string; sub: string }[] = [
  { id: 'ground', label: 'GROUND FLOOR', sub: 'F1 · 9 Rooms' },
  { id: 'upper', label: 'UPPER FLOOR', sub: 'F2 · 8 Rooms' },
  { id: 'attic', label: 'ATTIC', sub: 'F3 · 4 Rooms' },
  { id: 'basement', label: 'BASEMENT', sub: 'B1 · 10 Rooms' },
  { id: 'all', label: 'ALL FLOORS', sub: 'Cutaway View' },
];

export const HauntedMansionMap: React.FC<HauntedMansionMapProps> = ({
  progress,
  onClose,
  onSelectLevel,
}) => {
  const unlockedChapters = progress?.unlockedChapters ?? 1;
  const currentChapter = progress?.currentChapter ?? 1;
  const activeMapId = useMansionMapStore((s) => s.activeMapId);
  const setActiveMapId = useMansionMapStore((s) => s.setActiveMapId);
  const activeFloor = useMansionMapStore((s) => s.activeFloor);
  const selectedRoomId = useMansionMapStore((s) => s.selectedRoomId);
  const currentRoomId = useMansionMapStore((s) => s.currentRoomId);
  const discoveredRoomIds = useMansionMapStore((s) => s.discoveredRoomIds);
  const unlockedRoomIds = useMansionMapStore((s) => s.unlockedRoomIds);
  const collectedItemIds = useMansionMapStore((s) => s.collectedItemIds);
  const completedCheckpointIds = useMansionMapStore((s) => s.completedCheckpointIds);
  const activeCheckpointId = useMansionMapStore((s) => s.activeCheckpointId);
  const selectedDestinationRoomId = useMansionMapStore((s) => s.selectedDestinationRoomId);
  const basementTopDown = useMansionMapStore((s) => s.basementTopDown);
  const showSecretPassages = useMansionMapStore((s) => s.showSecretPassages);

  const setActiveFloor = useMansionMapStore((s) => s.setActiveFloor);
  const selectRoom = useMansionMapStore((s) => s.selectRoom);
  const focusOnRoom = useMansionMapStore((s) => s.focusOnRoom);
  const requestZoom = useMansionMapStore((s) => s.requestZoom);
  const setDestinationRoom = useMansionMapStore((s) => s.setDestinationRoom);
  const setBasementTopDown = useMansionMapStore((s) => s.setBasementTopDown);
  const setShowSecretPassages = useMansionMapStore((s) => s.setShowSecretPassages);
  const syncPlayerPosition = useMansionMapStore((s) => s.syncPlayerPosition);
  const unlockRoom = useMansionMapStore((s) => s.unlockRoom);
  const collectItem = useMansionMapStore((s) => s.collectItem);
  const completeCheckpoint = useMansionMapStore((s) => s.completeCheckpoint);
  const resetMapDiscovery = useMansionMapStore((s) => s.resetMapDiscovery);

  const [showObjectives, setShowObjectives] = useState(true);

  const adapted = useMemo(() => getAdaptedMapById(activeMapId), [activeMapId]);

  useEffect(() => {
    const currentRoute = CAMPAIGN_LEVELS.find((l) => l.level === currentChapter);
    if (currentRoute && currentRoute.mapId !== activeMapId) {
      setActiveMapId(currentRoute.mapId);
    }
  }, [currentChapter]);

  // ESC key closes the map
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const selectedRoom = useMemo(
    () => (selectedRoomId ? adapted.roomById[selectedRoomId] ?? null : null),
    [selectedRoomId, adapted]
  );

  const currentRoom = adapted.roomById[currentRoomId];
  const activeCheckpoint = adapted.checkpoints.find((c) => c.id === activeCheckpointId);

  const selectedCheckpoint = selectedRoom?.checkpointId
    ? adapted.checkpoints.find((c) => c.id === selectedRoom.checkpointId)
    : undefined;

  const previewLevel = CAMPAIGN_LEVELS.find((l) => l.mapId === activeMapId) ?? CAMPAIGN_LEVELS[0];

  const isSelectedDiscovered = selectedRoom ? discoveredRoomIds.includes(selectedRoom.id) : false;
  const isSelectedUnlocked = selectedRoom ? unlockedRoomIds.includes(selectedRoom.id) : false;

  return (
    <div className="relative w-screen h-screen bg-[#07090e] text-[#e5e7eb] overflow-hidden select-none">
      {/* Full-Screen 3D Interactive Map */}
      <div className="absolute inset-0 z-0">
        <ErrorBoundary fallbackTitle="Map Canvas Unavailable" resetLabel="Close Map" onReset={onClose}>
          <MansionScene3D />
        </ErrorBoundary>
      </div>

      {/* Subtle Vignette Overlay */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(circle_at_center,transparent_58%,rgba(3,4,7,0.78)_100%)]"
      />

      {/* TOP BAR */}
      <header className="relative z-20 flex flex-wrap items-center justify-between gap-3 px-4 md:px-6 py-3 bg-[#090c12]/85 border-b border-[#dc2626]/30 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-[#141821] hover:bg-[#1f2430] border border-[#374151] hover:border-[#dc2626] text-xs font-medium tracking-wider transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#ef4444]" />
            <span>CLOSE MAP (ESC)</span>
          </button>

          <div>
            <h1 className="font-display text-lg md:text-2xl font-bold tracking-wider text-[#f3f4f6]">
              EVIL NUN: <span className="text-[#ef4444]">THE HAUNTED MANSION</span>
            </h1>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#9ca3af]">
              Architectural 3D Escape Map · Blackwood Manor
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Current Player Location Pill */}
          <button
            type="button"
            onClick={() => focusOnRoom(currentRoomId)}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-sm bg-[#141821]/90 border border-[#eec068]/40 hover:border-[#eec068] text-xs transition-colors"
            title="Focus camera on player's current room"
          >
            <MapPin className="w-3.5 h-3.5 text-[#eec068]" />
            <span className="text-[#9ca3af]">YOU:</span>
            <span className="font-semibold text-[#fef08a]">{currentRoom?.name ?? 'Unknown'}</span>
          </button>

          {/* Discovery Counter */}
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-sm bg-[#141821]/90 border border-[#374151] text-xs font-mono">
            <Compass className="w-3.5 h-3.5 text-[#ef4444]" />
            <span>
              {adapted.rooms.length} ROOMS · {previewLevel.subtitle}
            </span>
          </div>

          {onSelectLevel && previewLevel.level <= unlockedChapters && (
            <button
              type="button"
              onClick={() => onSelectLevel(previewLevel.zoneId, previewLevel.level, previewLevel.mapId)}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-sm bg-[#93000a] hover:bg-[#b91c1c] text-white text-xs font-bold tracking-wider transition-colors shadow-[0_0_12px_rgba(239,68,68,0.4)]"
            >
              <span>PLAY LEVEL {previewLevel.level}</span>
            </button>
          )}
        </div>
      </header>

      {/* CONNECTED CAMPAIGN LEVELS BAR (Level 1..6 Progression) */}
      {onSelectLevel && (
        <div className="relative z-20 px-4 md:px-6 py-2 bg-[#0b0f17]/90 border-b border-[#262b36] backdrop-blur-md">
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#eec068] shrink-0 mr-1">
              Connected Levels:
            </span>
            {CAMPAIGN_LEVELS.map((lvl) => {
              const isCleared = lvl.level < unlockedChapters;
              const isUnlocked = lvl.level <= unlockedChapters;
              const isPreviewing = lvl.mapId === activeMapId;

              return (
                <button
                  key={lvl.level}
                  type="button"
                  disabled={!isUnlocked}
                  onClick={() => {
                    if (!isUnlocked) return;
                    if (isPreviewing) {
                      onSelectLevel(lvl.zoneId, lvl.level, lvl.mapId);
                    } else {
                      setActiveMapId(lvl.mapId);
                    }
                  }}
                  title={
                    isUnlocked
                      ? isPreviewing
                        ? `Click again to play Level ${lvl.level}: ${lvl.subtitle}`
                        : `Preview Level ${lvl.level}: ${lvl.subtitle}`
                      : `Complete Level ${lvl.level - 1} to unlock`
                  }
                  className={`shrink-0 inline-flex items-center gap-2 px-3 py-1.5 rounded-sm border text-left transition-all ${
                    !isUnlocked
                      ? 'bg-[#0f131a]/70 border-[#1f2430] text-[#6b7280] cursor-not-allowed opacity-70'
                      : isPreviewing
                      ? 'bg-[#93000a]/85 border-[#ef4444] text-white shadow-[0_0_10px_rgba(239,68,68,0.35)]'
                      : isCleared
                      ? 'bg-[#12261c]/85 border-[#22c55e]/60 text-[#bbf7d0] hover:border-[#4ade80]'
                      : 'bg-[#141821] border-[#374151] hover:border-[#eec068] text-[#e5e7eb]'
                  }`}
                >
                  {!isUnlocked ? (
                    <Lock className="w-3.5 h-3.5 text-[#6b7280]" />
                  ) : isCleared ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#4ade80]" />
                  ) : (
                    <Target className="w-3.5 h-3.5 text-[#eec068]" />
                  )}
                  <div className="leading-tight">
                    <div className="text-[11px] font-bold tracking-wide">
                      LVL {lvl.level}: {lvl.subtitle}
                    </div>
                    <div className="text-[9px] opacity-75">
                      {!isUnlocked
                        ? `Locked (Clear Lvl ${lvl.level - 1})`
                        : isPreviewing
                        ? 'Previewing · Click Again to Play'
                        : isCleared
                        ? 'Completed · Click to Preview'
                        : 'Unlocked · Click to Preview'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* LEFT FLOATING PANEL: FLOOR SELECTOR + OBJECTIVE TRACKER */}
      <aside
        className={`absolute left-3 md:left-5 ${
          onSelectLevel ? 'top-[132px]' : 'top-[72px]'
        } bottom-20 z-20 w-64 flex flex-col gap-3 pointer-events-none`}
      >
        {/* Floor Navigation */}
        <div className="pointer-events-auto rounded-sm bg-[#090c12]/88 border border-[#2d323e] backdrop-blur-md p-3 shadow-2xl">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#ef4444] flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" />
              Mansion Levels
            </span>
            <button
              type="button"
              onClick={() => setShowSecretPassages(!showSecretPassages)}
              className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-sm bg-[#141821] border border-[#374151] hover:border-[#a855f7] text-[#c4b5fd]"
              title="Toggle hidden & secret passages"
            >
              {showSecretPassages ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              <span>Secrets</span>
            </button>
          </div>

          <div className="flex flex-col gap-1.5">
            {FLOOR_BUTTONS.map((fb) => {
              const isActive = activeFloor === fb.id;
              const floorCount =
                fb.id === 'all'
                  ? adapted.rooms.length
                  : adapted.rooms.filter((r) => r.floor === fb.id).length;
              const subText =
                fb.id === 'all'
                  ? `Cutaway · ${floorCount} Rooms`
                  : `${fb.id === 'ground' ? 'F1' : fb.id === 'upper' ? 'F2' : fb.id === 'attic' ? 'F3' : 'B1'} · ${floorCount} ${floorCount === 1 ? 'Room' : 'Rooms'}`;

              return (
                <button
                  key={fb.id}
                  type="button"
                  onClick={() => setActiveFloor(fb.id)}
                  className={`flex items-center justify-between px-3 py-2 rounded-sm border text-left transition-all ${
                    isActive
                      ? 'bg-[#93000a]/80 border-[#ef4444] text-white shadow-[0_0_12px_rgba(239,68,68,0.28)]'
                      : 'bg-[#12161f]/90 border-[#262b36] hover:border-[#6b7280] text-[#d1d5db]'
                  }`}
                >
                  <span className="font-display text-xs font-bold tracking-wider">{fb.label}</span>
                  <span className="text-[10px] font-mono text-[#9ca3af]">{subText}</span>
                </button>
              );
            })}
          </div>

          {/* Special Basement Navigation Mode */}
          {activeFloor === 'basement' && (
            <div className="mt-2.5 pt-2.5 border-t border-[#262b36]">
              <p className="text-[10px] uppercase tracking-wider text-[#60a5fa] mb-1.5 font-semibold">
                Basement View Mode
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setBasementTopDown(false)}
                  className={`px-2 py-1.5 rounded-sm text-[11px] font-semibold border transition-colors ${
                    !basementTopDown
                      ? 'bg-[#1d3557] border-[#60a5fa] text-white'
                      : 'bg-[#12161f] border-[#262b36] text-[#9ca3af]'
                  }`}
                >
                  3D Perspective
                </button>
                <button
                  type="button"
                  onClick={() => setBasementTopDown(true)}
                  className={`px-2 py-1.5 rounded-sm text-[11px] font-semibold border transition-colors ${
                    basementTopDown
                      ? 'bg-[#1d3557] border-[#60a5fa] text-white'
                      : 'bg-[#12161f] border-[#262b36] text-[#9ca3af]'
                  }`}
                >
                  Top-Down
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Objective & Checkpoint Tracker */}
        <div className="pointer-events-auto flex-1 min-h-0 flex flex-col rounded-sm bg-[#090c12]/88 border border-[#2d323e] backdrop-blur-md p-3 shadow-2xl">
          <button
            type="button"
            onClick={() => setShowObjectives((p) => !p)}
            className="flex items-center justify-between w-full text-left mb-2"
          >
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#eec068] flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5" />
              Rooms ({adapted.checkpoints.length})
            </span>
            <span className="text-[10px] text-[#9ca3af]">{showObjectives ? 'Hide' : 'Show'}</span>
          </button>

          {activeCheckpoint && (
            <div className="mb-2 px-2.5 py-2 rounded-sm bg-[#755400]/25 border border-[#eec068]/40 text-[11px]">
              <div className="font-semibold text-[#fef08a] mb-0.5">Active: {activeCheckpoint.name}</div>
              <div className="text-[#d1d5db] leading-snug">{activeCheckpoint.objective}</div>
            </div>
          )}

          {showObjectives && (
            <div className="flex-1 overflow-y-auto pr-1 space-y-1">
              {adapted.checkpoints.map((cp) => {
                const isDone = completedCheckpointIds.includes(cp.id);
                const isActive = activeCheckpointId === cp.id;
                const isDiscovered = discoveredRoomIds.includes(cp.roomId);

                return (
                  <button
                    key={cp.id}
                    type="button"
                    onClick={() => {
                      focusOnRoom(cp.roomId);
                    }}
                    className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-sm border text-left transition-colors ${
                      selectedRoomId === cp.roomId
                        ? 'bg-[#1f2430] border-[#ef4444]'
                        : 'bg-[#11151d]/80 border-[#232834] hover:border-[#4b5563]'
                    }`}
                  >
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                        isDone
                          ? 'bg-[#22c55e] shadow-[0_0_6px_#22c55e]'
                          : isActive
                          ? 'bg-[#eab308] shadow-[0_0_6px_#eab308]'
                          : isDiscovered
                          ? 'bg-[#94a3b8]'
                          : 'bg-[#475569]'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-medium text-[#e5e7eb] truncate">{cp.name}</div>
                      <div className="text-[10px] text-[#9ca3af] uppercase">{FLOOR_META[cp.floor].shortLabel}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </aside>

      {/* RIGHT FLOATING PANEL: ROOM INFORMATION */}
      {selectedRoom && (
        <aside
          className={`absolute right-3 md:right-5 ${
            onSelectLevel ? 'top-[132px]' : 'top-[72px]'
          } bottom-20 z-20 w-72 md:w-80 flex flex-col rounded-sm bg-[#090c12]/90 border border-[#2d323e] backdrop-blur-md p-4 shadow-2xl overflow-y-auto`}
        >
          <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#262b36]">
            <div>
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-[#ef4444] font-semibold">
                <span>{FLOOR_META[selectedRoom.floor].label}</span>
                {selectedRoom.isSecret && (
                  <span className="px-1.5 py-0.2 bg-[#5b21b6]/40 border border-[#a855f7]/50 text-[#d8b4fe] rounded-sm">
                    SECRET
                  </span>
                )}
                {selectedRoom.dangerZone && (
                  <span className="px-1.5 py-0.2 bg-[#7f1d1d]/50 border border-[#ef4444]/60 text-[#fca5a5] rounded-sm flex items-center gap-0.5">
                    <Skull className="w-2.5 h-2.5" /> DANGER
                  </span>
                )}
              </div>
              <h2 className="font-display text-xl font-bold text-[#f3f4f6] mt-0.5">{selectedRoom.name}</h2>
            </div>

            <button
              type="button"
              onClick={() => selectRoom(null)}
              className="text-xs text-[#9ca3af] hover:text-white px-1.5 py-0.5"
            >
              ✕
            </button>
          </div>

          {/* Status Badges */}
          <div className="grid grid-cols-2 gap-2 my-3">
            <div className="px-2.5 py-1.5 rounded-sm bg-[#12161f] border border-[#262b36]">
              <div className="text-[10px] uppercase text-[#9ca3af]">Exploration</div>
              <div className="text-xs font-semibold mt-0.5">
                {currentRoomId === selectedRoom.id ? (
                  <span className="text-[#fef08a]">Current Location</span>
                ) : isSelectedDiscovered ? (
                  <span className="text-[#60a5fa]">Explored</span>
                ) : (
                  <span className="text-[#6b7280]">Undiscovered</span>
                )}
              </div>
            </div>

            <div className="px-2.5 py-1.5 rounded-sm bg-[#12161f] border border-[#262b36]">
              <div className="text-[10px] uppercase text-[#9ca3af]">Access Status</div>
              <div className="text-xs font-semibold mt-0.5 flex items-center gap-1">
                {isSelectedUnlocked ? (
                  <>
                    <Unlock className="w-3 h-3 text-[#4ade80]" />
                    <span className="text-[#4ade80]">Unlocked</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-3 h-3 text-[#f87171]" />
                    <span className="text-[#f87171]">Locked</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {!isSelectedUnlocked && selectedRoom.requiredKey && (
            <div className="mb-3 px-2.5 py-2 rounded-sm bg-[#7f1d1d]/25 border border-[#ef4444]/40 text-xs flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[#fca5a5]">
                <KeyRound className="w-3.5 h-3.5 shrink-0" />
                <span>Requires: {selectedRoom.requiredKey}</span>
              </div>
              <button
                type="button"
                onClick={() => unlockRoom(selectedRoom.id)}
                className="px-2 py-0.5 rounded-sm bg-[#93000a] hover:bg-[#b91c1c] text-[10px] text-white font-semibold"
              >
                Unlock
              </button>
            </div>
          )}

          <p className="text-xs text-[#cbd5e1] leading-relaxed mb-3">{selectedRoom.description}</p>

          {/* Checkpoint Info */}
          {selectedCheckpoint && (
            <div className="mb-3 p-2.5 rounded-sm bg-[#12161f] border border-[#374151]">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-semibold text-[#eec068] flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {selectedCheckpoint.name}
                </span>
                {!completedCheckpointIds.includes(selectedCheckpoint.id) && (
                  <button
                    type="button"
                    onClick={() => completeCheckpoint(selectedCheckpoint.id)}
                    className="px-2 py-0.5 rounded-sm bg-[#14532d] hover:bg-[#166534] text-[#bbf7d0] text-[10px] font-semibold"
                  >
                    Complete
                  </button>
                )}
              </div>
              <p className="text-[11px] text-[#9ca3af]">{selectedCheckpoint.objective}</p>
            </div>
          )}

          {/* Important Items */}
          <div className="mb-3">
            <h3 className="text-[10px] uppercase tracking-[0.16em] text-[#9ca3af] font-semibold mb-1.5">
              Items & Clues ({selectedRoom.items.length})
            </h3>
            {selectedRoom.items.length === 0 ? (
              <p className="text-xs text-[#6b7280] italic">No key items recorded in this room.</p>
            ) : (
              <div className="space-y-1">
                {selectedRoom.items.map((item) => {
                  const collected = collectedItemIds.includes(item.id);
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded-sm bg-[#12161f] border border-[#262b36] text-xs"
                    >
                      <span className={collected ? 'line-through text-[#6b7280]' : 'text-[#e5e7eb]'}>
                        {item.name}
                      </span>
                      {collected ? (
                        <span className="text-[10px] text-[#4ade80]">Collected</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => collectItem(item.id)}
                          className="text-[10px] px-1.5 py-0.5 rounded-sm bg-[#1f2937] hover:bg-[#374151] text-[#eec068]"
                        >
                          Collect
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Entrances & Exits */}
          <div className="mb-4">
            <h3 className="text-[10px] uppercase tracking-[0.16em] text-[#9ca3af] font-semibold mb-1.5">
              Entrances & Exits ({selectedRoom.connections.length})
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {selectedRoom.connections.map((connId) => {
                const target = adapted.roomById[connId];
                if (!target) return null;
                const targetUnlocked = unlockedRoomIds.includes(connId);
                return (
                  <button
                    key={connId}
                    type="button"
                    onClick={() => focusOnRoom(connId)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-sm bg-[#141821] hover:bg-[#1f2430] border border-[#2e3440] text-[11px] text-[#d1d5db] transition-colors"
                  >
                    {!targetUnlocked && <Lock className="w-2.5 h-2.5 text-[#f87171]" />}
                    {target.isSecret && <Sparkles className="w-2.5 h-2.5 text-[#c084fc]" />}
                    <span>{target.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="mt-auto pt-3 border-t border-[#262b36] flex flex-col gap-2">
            <button
              type="button"
              onClick={() =>
                setDestinationRoom(selectedDestinationRoomId === selectedRoom.id ? null : selectedRoom.id)
              }
              className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-sm text-xs font-semibold tracking-wider transition-colors ${
                selectedDestinationRoomId === selectedRoom.id
                  ? 'bg-[#eab308] text-[#1f1600]'
                  : 'bg-[#93000a] hover:bg-[#b91c1c] text-white'
              }`}
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>
                {selectedDestinationRoomId === selectedRoom.id ? 'CLEAR NAVIGATION' : 'SET AS DESTINATION'}
              </span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => focusOnRoom(selectedRoom.id)}
                className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-sm bg-[#141821] hover:bg-[#1f2430] border border-[#374151] text-[11px]"
              >
                <Maximize2 className="w-3 h-3" />
                <span>Focus</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  syncPlayerPosition(selectedRoom.bounds.x, selectedRoom.floorY, selectedRoom.bounds.z, 0)
                }
                className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-sm bg-[#141821] hover:bg-[#1f2430] border border-[#374151] text-[11px] text-[#eec068]"
                title="Move player marker here (for testing standalone)"
              >
                <Crosshair className="w-3 h-3" />
                <span>Move Player</span>
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* BOTTOM BAR: ZOOM CONTROLS + MAP LEGEND */}
      <footer className="absolute bottom-3 left-3 right-3 md:left-5 md:right-5 z-20 flex flex-wrap items-center justify-between gap-3 pointer-events-none">
        {/* Legend */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-3 px-3.5 py-2 rounded-sm bg-[#090c12]/88 border border-[#2d323e] backdrop-blur-md text-[11px]">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#4ade80]" /> Escape Point
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#eab308]" /> Active Objective
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#ef4444]" /> Nun Patrol / Danger
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#38bdf8]" /> Hiding Spot
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#60a5fa]" /> Room Route
          </span>
          <span className="hidden lg:inline text-[#6b7280] pl-2 border-l border-[#2d323e]">
            LMB: Rotate · RMB: Pan · Wheel: Zoom · Dbl-Click: Focus · WASD/QE/RF
          </span>
        </div>

        {/* Zoom & Utility Controls */}
        <div className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-1.5 rounded-sm bg-[#090c12]/88 border border-[#2d323e] backdrop-blur-md">
          <button
            type="button"
            onClick={() => requestZoom(-4)}
            className="p-1.5 rounded-sm bg-[#141821] hover:bg-[#1f2430] border border-[#374151]"
            title="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => requestZoom(4)}
            className="p-1.5 rounded-sm bg-[#141821] hover:bg-[#1f2430] border border-[#374151]"
            title="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => focusOnRoom(currentRoomId)}
            className="p-1.5 rounded-sm bg-[#141821] hover:bg-[#1f2430] border border-[#374151] text-[#eec068]"
            title="Focus on Player"
          >
            <Crosshair className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={resetMapDiscovery}
            className="p-1.5 rounded-sm bg-[#141821] hover:bg-[#1f2430] border border-[#374151] text-[#9ca3af] hover:text-white"
            title="Reset Map Discovery"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </footer>
    </div>
  );
};

import { create } from 'zustand';
import type { QualityTier } from '../engine/PostProcessing';

export type ViewerMode = 'first-person' | 'orbit' | 'overview';
export type DayNightMode = 'night' | 'dusk' | 'overcast';

interface GameStoreState {
  viewerMode: ViewerMode;
  dayNight: DayNightMode;
  quality: QualityTier;
  bloomEnabled: boolean;
  ssaoEnabled: boolean;
  wireframe: boolean;
  showColliders: boolean;
  setViewerMode: (mode: ViewerMode) => void;
  setDayNight: (mode: DayNightMode) => void;
  setQuality: (q: QualityTier) => void;
  setBloomEnabled: (v: boolean) => void;
  setSsaoEnabled: (v: boolean) => void;
  setWireframe: (v: boolean) => void;
  setShowColliders: (v: boolean) => void;
}

export const useGameStore = create<GameStoreState>((set) => ({
  viewerMode: 'first-person',
  dayNight: 'night',
  quality: 'high',
  bloomEnabled: true,
  ssaoEnabled: false,
  wireframe: false,
  showColliders: false,
  setViewerMode: (viewerMode) => set({ viewerMode }),
  setDayNight: (dayNight) => set({ dayNight }),
  setQuality: (quality) => set({ quality }),
  setBloomEnabled: (bloomEnabled) => set({ bloomEnabled }),
  setSsaoEnabled: (ssaoEnabled) => set({ ssaoEnabled }),
  setWireframe: (wireframe) => set({ wireframe }),
  setShowColliders: (showColliders) => set({ showColliders }),
}));

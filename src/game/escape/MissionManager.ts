import { ESCAPE_ROUTES, getItemById } from './routes';
import type {
  DifficultyLevel,
  EscapeRouteId,
  EscapeSaveState,
  MissionObjectiveDef,
  MissionSnapshot,
} from './types';

const STORAGE_KEY = 'st_jude_escape_mission_save_v1';

export class MissionManager {
  private mapId: string;
  private activeRoute: EscapeRouteId = 'main_door';
  private difficulty: DifficultyLevel = 'normal';
  private collected = new Set<string>();
  private flags = new Set<string>();
  private readDocs = new Set<string>();
  private selectedItemId: string | null = null;
  private checkpoint: { x: number; y: number; z: number; yaw: number } | null = null;
  private escapedRoute: EscapeRouteId | null = null;
  private listeners = new Set<(snap: MissionSnapshot) => void>();

  constructor(mapId: string) {
    this.mapId = mapId;
    this.loadFromStorage(mapId);
  }

  subscribe(listener: (snap: MissionSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    this.saveToStorage();
    const snap = this.getSnapshot();
    for (const fn of this.listeners) fn(snap);
  }

  private isObjectiveDone(obj: MissionObjectiveDef): boolean {
    if (obj.completedByItemIds && !obj.completedByItemIds.every((id) => this.collected.has(id))) {
      return false;
    }
    if (obj.completedByFlags && !obj.completedByFlags.every((f) => this.flags.has(f))) {
      return false;
    }
    return true;
  }

  getSnapshot(): MissionSnapshot {
    const route = ESCAPE_ROUTES[this.activeRoute];
    const routeObjectives = route.objectives.map((o) => ({
      ...o,
      completed: this.isObjectiveDone(o),
    }));
    const completedCount = routeObjectives.filter((o) => o.completed).length;
    const currentObjective = routeObjectives.find((o) => !o.completed) ?? null;

    const allRouteProgress: Record<EscapeRouteId, { done: number; total: number }> = {
      main_door: {
        done: ESCAPE_ROUTES.main_door.objectives.filter((o) => this.isObjectiveDone(o)).length,
        total: ESCAPE_ROUTES.main_door.objectives.length,
      },
      basement: {
        done: ESCAPE_ROUTES.basement.objectives.filter((o) => this.isObjectiveDone(o)).length,
        total: ESCAPE_ROUTES.basement.objectives.length,
      },
      attic: {
        done: ESCAPE_ROUTES.attic.objectives.filter((o) => this.isObjectiveDone(o)).length,
        total: ESCAPE_ROUTES.attic.objectives.length,
      },
    };

    return {
      activeRoute: this.activeRoute,
      difficulty: this.difficulty,
      collectedItemIds: Array.from(this.collected),
      flags: Array.from(this.flags),
      readDocumentIds: Array.from(this.readDocs),
      selectedItemId: this.selectedItemId,
      currentObjective,
      completedCount,
      totalCount: routeObjectives.length,
      routeObjectives,
      allRouteProgress,
      escapedRoute: this.escapedRoute,
    };
  }

  setRoute(route: EscapeRouteId): void {
    this.activeRoute = route;
    this.emit();
  }

  setDifficulty(diff: DifficultyLevel): void {
    this.difficulty = diff;
    this.emit();
  }

  getDifficulty(): DifficultyLevel {
    return this.difficulty;
  }

  hasItem(idOrName: string): boolean {
    if (this.collected.has(idOrName)) return true;
    const byName = Array.from(this.collected).some((cid) => getItemById(cid)?.name === idOrName);
    return byName;
  }

  hasFlag(flag: string): boolean {
    return this.flags.has(flag);
  }

  collectItem(id: string): boolean {
    if (this.collected.has(id)) return false;
    this.collected.add(id);
    const def = getItemById(id);
    if (def?.readableText) this.readDocs.add(id);
    if (def && !this.selectedItemId) {
      this.selectedItemId = id;
    }
    this.emit();
    return true;
  }

  markDocumentRead(id: string): void {
    if (!this.collected.has(id)) return;
    this.readDocs.add(id);
    this.emit();
  }

  selectItem(id: string | null): boolean {
    if (id !== null && !this.collected.has(id)) return false;
    this.selectedItemId = id;
    this.emit();
    return true;
  }

  setFlag(flag: string): boolean {
    if (this.flags.has(flag)) return false;
    this.flags.add(flag);
    this.emit();
    return true;
  }

  triggerEscape(route: EscapeRouteId): void {
    this.activeRoute = route;
    this.flags.add(`escaped_${route}`);
    this.escapedRoute = route;
    this.emit();
  }

  setCheckpoint(pos: { x: number; y: number; z: number; yaw: number }): void {
    this.checkpoint = { ...pos };
    this.saveToStorage();
  }

  getCheckpoint(): { x: number; y: number; z: number; yaw: number } | null {
    return this.checkpoint ? { ...this.checkpoint } : null;
  }

  reset(mapId?: string): void {
    if (mapId) this.mapId = mapId;
    this.collected.clear();
    this.flags.clear();
    this.readDocs.clear();
    this.selectedItemId = null;
    this.checkpoint = null;
    this.escapedRoute = null;
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    this.emit();
  }

  loadFromStorage(mapId: string): void {
    this.mapId = mapId;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<EscapeSaveState>;
      if (parsed.mapId !== mapId) return;
      this.activeRoute = parsed.activeRoute ?? 'main_door';
      this.difficulty = parsed.difficulty ?? 'normal';
      this.collected = new Set(parsed.collectedItemIds ?? []);
      this.flags = new Set(parsed.flags ?? []);
      this.readDocs = new Set(parsed.readDocumentIds ?? []);
      this.selectedItemId = parsed.selectedItemId ?? null;
      this.checkpoint = parsed.checkpoint ?? null;
    } catch {
      // ignore corrupt save
    }
  }

  saveToStorage(): void {
    try {
      const payload: EscapeSaveState = {
        mapId: this.mapId,
        activeRoute: this.activeRoute,
        difficulty: this.difficulty,
        collectedItemIds: Array.from(this.collected),
        flags: Array.from(this.flags),
        readDocumentIds: Array.from(this.readDocs),
        selectedItemId: this.selectedItemId,
        checkpoint: this.checkpoint,
        elapsedSeconds: 0,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore quota errors
    }
  }
}

import { useState } from 'react';
import {
  Backpack,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Circle,
  Cpu,
  KeyRound,
  Link2,
  Lock,
  Sparkles,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  DIFFICULTY_MULTIPLIERS,
  ESCAPE_ITEMS,
  ESCAPE_ROUTES,
  GLOW_PALETTE,
  type DifficultyLevel,
  type EscapeItemDef,
  type EscapeRouteId,
  type MissionSnapshot,
} from '../game/escape';

function ItemIcon({ icon, color }: { icon: string; color: string }) {
  const props = { size: 18, style: { color } };
  switch (icon) {
    case 'key':
      return <KeyRound {...props} />;
    case 'wrench':
      return <Wrench {...props} />;
    case 'zap':
      return <Zap {...props} />;
    case 'book':
      return <BookOpen {...props} />;
    case 'cpu':
      return <Cpu {...props} />;
    case 'sparkles':
      return <Sparkles {...props} />;
    case 'link':
      return <Link2 {...props} />;
    default:
      return <Backpack {...props} />;
  }
}

interface MissionHUDProps {
  snapshot: MissionSnapshot;
  showInventory: boolean;
  onToggleInventory: () => void;
  onSelectRoute: (route: EscapeRouteId) => void;
  onSelectItem: (id: string) => void;
  onInspectDocument: (item: EscapeItemDef) => void;
  onSetDifficulty: (d: DifficultyLevel) => void;
  onResetProgress: () => void;
  keypad: {
    id: 'main_security' | 'attic_chest';
    title: string;
    hint: string;
    expectedCode: string;
    onSuccess: () => void;
  } | null;
  onCloseKeypad: () => void;
  onQuitToMenu: () => void;
}

export function MissionHUD({
  snapshot,
  showInventory,
  onToggleInventory,
  onSelectRoute,
  onSelectItem,
  onInspectDocument,
  onSetDifficulty,
  onResetProgress,
  keypad,
  onCloseKeypad,
  onQuitToMenu,
}: MissionHUDProps) {
  const [expanded, setExpanded] = useState(true);
  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState(false);

  const route = ESCAPE_ROUTES[snapshot.activeRoute];
  const collectedSet = new Set(snapshot.collectedItemIds);
  const activeEnding = snapshot.escapedRoute ? ESCAPE_ROUTES[snapshot.escapedRoute] : null;

  const submitCode = () => {
    if (!keypad) return;
    if (codeInput === keypad.expectedCode) {
      setCodeInput('');
      setCodeError(false);
      const cb = keypad.onSuccess;
      onCloseKeypad();
      cb();
    } else {
      setCodeError(true);
      setCodeInput('');
    }
  };

  return (
    <>
      {/* ── Top-Left Survival Mission Tracker ── */}
      <div className="fixed top-4 left-4 z-20 w-[268px] pointer-events-auto">
        <div className="bg-[#090c11]/82 backdrop-blur-md border border-[#3a4250]/70 rounded-sm shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2 border-b border-[#252c38]">
            <div className="min-w-0">
              <div className="text-[9px] font-bold tracking-[0.2em] text-[#d8b45c]">
                CURRENT OBJECTIVE
              </div>
              <div className="text-[12px] font-semibold text-[#f1f5f9] truncate">
                {snapshot.currentObjective ? snapshot.currentObjective.title : 'Escape Ready!'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="p-1 text-[#94a3b8] hover:text-white"
              aria-label="Toggle mission list"
            >
              {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>
          </div>

          {/* Progress counter + route selector */}
          <div className="px-3 py-1.5 bg-[#0d1118]/80 flex items-center justify-between text-[10px]">
            <span className="text-[#cbd5e1] font-semibold tracking-wider">
              PROGRESS: {snapshot.completedCount}/{snapshot.totalCount}
            </span>
            <button
              type="button"
              onClick={onToggleInventory}
              className="flex items-center gap-1 px-2 py-0.5 rounded-sm bg-[#1f2633] hover:bg-[#2d3748] border border-[#3c4657] text-[#e2e8f0] font-bold tracking-wider"
            >
              <Backpack size={11} />
              <span>ITEMS [I] ({snapshot.collectedItemIds.length})</span>
            </button>
          </div>

          {expanded && (
            <div className="px-3 py-2 space-y-2">
              {/* 3 Independent Escape Route Tabs */}
              <div className="grid grid-cols-3 gap-1">
                {(['main_door', 'basement', 'attic'] as EscapeRouteId[]).map((rid) => {
                  const p = snapshot.allRouteProgress[rid];
                  const active = snapshot.activeRoute === rid;
                  return (
                    <button
                      key={rid}
                      type="button"
                      onClick={() => onSelectRoute(rid)}
                      className={`px-1.5 py-1 rounded-sm text-[9px] font-bold tracking-wide border transition-colors ${
                        active
                          ? 'bg-[#2a2216] border-[#d8b45c] text-[#f6dfa2]'
                          : 'bg-[#11151d] border-[#262d3a] text-[#94a3b8] hover:text-[#e2e8f0]'
                      }`}
                    >
                      {ESCAPE_ROUTES[rid].shortName} {p.done}/{p.total}
                    </button>
                  );
                })}
              </div>

              {/* Route Objective Checklist */}
              <ul className="space-y-1">
                {snapshot.routeObjectives.map((obj) => (
                  <li
                    key={obj.id}
                    className={`flex items-start gap-1.5 text-[10.5px] leading-tight ${
                      obj.completed ? 'text-[#86efac]/85 line-through' : 'text-[#dbe2ec]'
                    }`}
                  >
                    {obj.completed ? (
                      <Check size={12} className="shrink-0 mt-0.5 text-[#4ade80]" />
                    ) : (
                      <Circle size={10} className="shrink-0 mt-0.5 text-[#64748b]" />
                    )}
                    <span>{obj.title}</span>
                  </li>
                ))}
              </ul>
              {snapshot.currentObjective && (
                <p className="text-[9.5px] text-[#94a3b8] italic border-t border-[#1e2430] pt-1.5">
                  Hint: {snapshot.currentObjective.hint}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Interactive Inventory & Difficulty Modal ── */}
      {showInventory && (
        <div className="fixed inset-0 z-40 bg-[#05070b]/82 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-3xl max-h-[88vh] bg-[#0e1219] border border-[#3a4352] rounded-sm shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#242b38] flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold tracking-wider text-[#f3e1b2]">
                  SURVIVAL INVENTORY & ROUTES
                </h2>
                <p className="text-[11px] text-[#94a3b8]">
                  Active route: <span className="text-[#e2e8f0] font-semibold">{route.name}</span> —{' '}
                  {route.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleInventory}
                className="p-1.5 rounded-sm bg-[#1c222d] hover:bg-[#2a3342] text-[#cbd5e1]"
              >
                <X size={16} />
              </button>
            </div>

            {/* Difficulty Progression Bar */}
            <div className="px-5 py-2.5 bg-[#0a0d12] border-b border-[#1f2633] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[10px] font-bold tracking-widest text-[#94a3b8]">
                <span>DIFFICULTY:</span>
                {(['normal', 'hard', 'nightmare'] as DifficultyLevel[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => onSetDifficulty(d)}
                    className={`px-2.5 py-1 rounded-sm border text-[10px] font-bold tracking-wider ${
                      snapshot.difficulty === d
                        ? d === 'nightmare'
                          ? 'bg-[#5c1414] border-[#dc2626] text-white'
                          : 'bg-[#2a2216] border-[#d8b45c] text-[#f6dfa2]'
                        : 'bg-[#141923] border-[#2c3442] text-[#94a3b8] hover:text-white'
                    }`}
                  >
                    {DIFFICULTY_MULTIPLIERS[d].label}
                  </button>
                ))}
              </div>
              <div className="text-[10px] text-[#64748b]">
                {DIFFICULTY_MULTIPLIERS[snapshot.difficulty].desc}
              </div>
            </div>

            {/* Item Grid */}
            <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {ESCAPE_ITEMS.filter((it) => it.route === snapshot.activeRoute || collectedSet.has(it.id)).map(
                (item) => {
                  const has = collectedSet.has(item.id);
                  const selected = snapshot.selectedItemId === item.id;
                  const pal = GLOW_PALETTE[item.category];
                  return (
                    <div
                      key={item.id}
                      className={`p-3 rounded-sm border transition-colors ${
                        has
                          ? selected
                            ? 'bg-[#1d2330] border-[#d8b45c]'
                            : 'bg-[#131822] border-[#2c3648] hover:border-[#4b5870]'
                          : 'bg-[#0b0e14] border-[#1a202c] opacity-60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <div
                            className="w-8 h-8 rounded-sm flex items-center justify-center border shrink-0"
                            style={{
                              borderColor: has ? pal.color : '#2a3240',
                              backgroundColor: has ? `${pal.emissive}22` : '#0f131a',
                            }}
                          >
                            {has ? <ItemIcon icon={item.icon} color={pal.color} /> : <Lock size={14} className="text-[#475569]" />}
                          </div>
                          <div className="min-w-0">
                            <div className="text-[12px] font-bold text-[#e2e8f0] truncate">
                              {has ? item.name : 'Undiscovered Item'}
                            </div>
                            <div className="text-[9px] font-semibold tracking-wider uppercase" style={{ color: pal.color }}>
                              {pal.label}
                            </div>
                          </div>
                        </div>
                      </div>
                      <p className="text-[10.5px] text-[#94a3b8] leading-snug mb-2">
                        {has ? item.description : `Location clue: ${item.locationHint}`}
                      </p>
                      {has ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onSelectItem(item.id)}
                            className={`flex-1 py-1 rounded-sm text-[10px] font-bold tracking-wider border ${
                              selected
                                ? 'bg-[#d8b45c] text-[#0b0e14] border-[#d8b45c]'
                                : 'bg-[#1f2633] text-[#e2e8f0] border-[#3a4557] hover:bg-[#2a3446]'
                            }`}
                          >
                            {selected ? 'EQUIPPED' : 'SELECT'}
                          </button>
                          {item.readableText && (
                            <button
                              type="button"
                              onClick={() => onInspectDocument(item)}
                              className="px-2 py-1 rounded-sm text-[10px] font-bold border bg-[#262015] border-[#a8893c] text-[#f5df98]"
                            >
                              READ
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="text-[9.5px] text-[#475569] font-semibold tracking-wider">
                          NOT COLLECTED
                        </div>
                      )}
                    </div>
                  );
                }
              )}
            </div>

            <div className="px-5 py-2.5 border-t border-[#242b38] flex items-center justify-between text-[10px] text-[#64748b]">
              <span>Saved automatically at checkpoints.</span>
              <button
                type="button"
                onClick={onResetProgress}
                className="text-[#ef4444]/80 hover:text-[#ef4444] font-bold tracking-wider"
              >
                RESET MISSION PROGRESS
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Numeric Keypad / Combination Lock Modal ── */}
      {keypad && (
        <div className="fixed inset-0 z-50 bg-[#05070b]/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-xs bg-[#10141c] border border-[#4a5568] rounded-sm p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-extrabold tracking-widest text-[#f3e1b2]">
                {keypad.title}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setCodeInput('');
                  setCodeError(false);
                  onCloseKeypad();
                }}
                className="text-[#94a3b8] hover:text-white"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-[11px] text-[#94a3b8] mb-3">{keypad.hint}</p>
            <div
              className={`mb-3 h-11 rounded-sm border flex items-center justify-center font-mono text-xl tracking-[0.4em] ${
                codeError
                  ? 'bg-[#2a0f12] border-[#dc2626] text-[#fca5a5]'
                  : 'bg-[#070a0f] border-[#334155] text-[#f8fafc]'
              }`}
            >
              {codeInput || '—'.repeat(keypad.expectedCode.length)}
            </div>
            <div className="grid grid-cols-3 gap-2 mb-3">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK'].map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setCodeError(false);
                    if (k === 'C') setCodeInput('');
                    else if (k === 'OK') submitCode();
                    else if (codeInput.length < keypad.expectedCode.length) {
                      setCodeInput((prev) => prev + k);
                    }
                  }}
                  className={`py-2.5 rounded-sm font-bold text-sm border ${
                    k === 'OK'
                      ? 'bg-[#2a2216] border-[#d8b45c] text-[#f6dfa2] hover:bg-[#3a2f1e]'
                      : 'bg-[#19202c] border-[#2e3848] text-[#e2e8f0] hover:bg-[#253042]'
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Cinematic Multi-Route Escape Victory Ending ── */}
      {activeEnding && (
        <div className="fixed inset-0 z-50 bg-gradient-to-b from-[#070b12]/92 via-[#090d14]/96 to-[#040507]/98 backdrop-blur-md flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#0f131b] border border-[#d8b45c]/70 rounded-sm p-7 text-center shadow-2xl">
            <div className="text-[10px] font-bold tracking-[0.28em] text-[#d8b45c] mb-2">
              {activeEnding.endingSceneLabel.toUpperCase()}
            </div>
            <h2 className="font-display text-3xl font-bold text-[#f8fafc] tracking-wider mb-3">
              {activeEnding.endingTitle}
            </h2>
            <p className="text-sm text-[#cbd5e1] leading-relaxed mb-6">
              {activeEnding.endingDescription}
            </p>
            <div className="grid grid-cols-3 gap-2 mb-6 text-[10px]">
              {(['main_door', 'basement', 'attic'] as EscapeRouteId[]).map((rid) => {
                const done = snapshot.allRouteProgress[rid].done;
                const total = snapshot.allRouteProgress[rid].total;
                return (
                  <div
                    key={rid}
                    className={`p-2 rounded-sm border ${
                      snapshot.escapedRoute === rid
                        ? 'bg-[#2a2216] border-[#d8b45c] text-[#f6dfa2]'
                        : 'bg-[#121720] border-[#242c3b] text-[#94a3b8]'
                    }`}
                  >
                    <div className="font-bold">{ESCAPE_ROUTES[rid].shortName}</div>
                    <div>
                      {done}/{total} Objectives
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
              <button
                type="button"
                onClick={() => {
                  onResetProgress();
                }}
                className="px-4 py-2.5 rounded-sm bg-[#d8b45c] hover:bg-[#e5c470] text-[#090c11] text-xs font-extrabold tracking-wider"
              >
                PLAY AGAIN / TRY ANOTHER ROUTE
              </button>
              <button
                type="button"
                onClick={onQuitToMenu}
                className="px-4 py-2.5 rounded-sm bg-[#1f2633] hover:bg-[#2c3648] border border-[#3a4557] text-[#e2e8f0] text-xs font-bold tracking-wider"
              >
                MAIN MENU
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

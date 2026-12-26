import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Compass,
  Headphones,
  HelpCircle,
  Lock,
  Power,
  SlidersHorizontal,
  VolumeX,
  X,
} from 'lucide-react';
import { ASSETS, CHAPTERS } from '../data/gameData';
import { GameSettings, SaveProgress, ZoneId } from '../types/game';
import { SnowfallLayer } from './SnowfallLayer';
import { SettingsModal } from './SettingsModal';
import { soundEngine } from '../utils/audio';

interface MainMenuProps {
  progress: SaveProgress;
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onNewGame: () => void;
  onContinue: () => void;
  onOpenMap: () => void;
  onOpenCodex: () => void;
  onSelectChapter: (chapterId: number, zoneId: ZoneId) => void;
  onResetProgress: () => void;
}

export function MainMenu({
  progress,
  settings,
  onUpdateSettings,
  onNewGame,
  onContinue,
  onOpenMap,
  onOpenCodex,
  onSelectChapter,
  onResetProgress,
}: MainMenuProps) {
  const [statusMessage, setStatusMessage] = useState(
    'Survive until dawn. Do not let her hear your footsteps in the snow.'
  );
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [showChapters, setShowChapters] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showExitModal, setShowExitModal] = useState(false);

  const chapterCode = `CH. ${String(progress.currentChapter).padStart(2, '0')}`;
  const chaptersCount = `${String(progress.unlockedChapters).padStart(2, '0')} / 06`;
  const zonesCount = `${String(progress.clearedZones.length).padStart(2, '0')} / 07`;

  const toggleAudioQuick = () => {
    const next = !settings.audioEnabled;
    onUpdateSettings({ ...settings, audioEnabled: next });
    soundEngine.configure(next, settings.volume);
    if (next) {
      soundEngine.startAmbience();
      soundEngine.playClick();
    }
    setStatusMessage(next ? 'Ambient parish audio enabled.' : 'Audio muted. Subtitles remain active.');
  };

  return (
    <div className="screen-enter relative min-h-screen w-full flex flex-col justify-between overflow-hidden bg-[#0A0E14]">
      {/* Background 3D Gothic Church Scene */}
      <img
        src={ASSETS.mainMenuChurch}
        alt="Snowbound Gothic church under a full moon with a lit Christmas tree and the Nun standing in the fog"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-center select-none"
      />

      {/* Atmospheric Left-Weighted Scrim for Readability */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#0A0E14]/95 via-[#0A0E14]/72 to-[#0A0E14]/15 pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#0A0E14]/90 via-transparent to-[#0A0E14]/50 pointer-events-none"
      />

      {/* Falling Snow Layer */}
      <SnowfallLayer intensity={settings.snowIntensity} />

      {/* Top Utility Bar */}
      <header className="relative z-10 flex items-center justify-between gap-4 px-4 md:px-8 pt-6">
        <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-sm bg-[#0A0E14]/80 border border-[#44474E]/60">
          <span className="font-mono text-xs text-[#C4C6CF] tracking-wider whitespace-nowrap">
            St. Jude Parish · Dec 24, 23:47
          </span>
        </div>

        <button
          type="button"
          onClick={toggleAudioQuick}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-sm bg-[#0A0E14]/80 border border-[#44474E]/60 hover:border-[#EEC068] transition-colors whitespace-nowrap shrink-0"
        >
          {settings.audioEnabled ? (
            <Headphones className="w-4 h-4 text-[#B0C7F1]" />
          ) : (
            <VolumeX className="w-4 h-4 text-[#8E9099]" />
          )}
          <span className="hidden sm:inline font-mono text-xs text-[#C4C6CF]">
            {settings.audioEnabled ? '3D Audio Recommended' : 'Audio Muted'}
          </span>
        </button>
      </header>

      {/* Main Content: Title + Navigation Stack */}
      <main className="relative z-10 flex-1 flex flex-col justify-center px-4 md:px-8 py-10 max-w-2xl">
        <div className="flex flex-col gap-2 mb-8">
          <div className="flex items-center gap-2.5">
            <span className="h-px w-8 bg-[#EEC068]" aria-hidden="true" />
            <p className="font-label text-xs font-semibold text-[#EEC068] tracking-[0.2em]">
              Survival Horror Experience
            </p>
          </div>

          <h1 className="font-display text-4xl sm:text-5xl md:text-[56px] md:leading-[62px] font-bold text-[#DFE2EB] tracking-[0.04em] text-balance">
            Christmas Nightmare
          </h1>

          <p className="font-headline text-xl sm:text-2xl font-semibold text-[#EEC068] tracking-[0.14em]">
            The Nun&apos;s Curse
          </p>
        </div>

        {/* Menu Navigation Stack */}
        <nav aria-label="Main Menu" className="flex flex-col gap-2 w-full max-w-xs sm:max-w-sm">
          <button
            type="button"
            onClick={() => {
              soundEngine.startAmbience();
              soundEngine.playBellToll();
              onNewGame();
            }}
            onMouseEnter={() => setStatusMessage('Starting Chapter 01: The Christmas Arrival...')}
            className="w-full inline-flex items-center justify-between gap-2 px-6 py-3.5 rounded-sm bg-[#EEC068] text-[#412D00] border border-[#EEC068] transition-colors duration-150 hover:bg-[#F9CA71] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B0C7F1]"
          >
            <span className="font-label text-sm font-semibold tracking-wider whitespace-nowrap">
              New Game
            </span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.startAmbience();
              soundEngine.playClick();
              onContinue();
            }}
            onMouseEnter={() => {
              const ch = CHAPTERS[Math.min(CHAPTERS.length - 1, Math.max(0, progress.currentChapter - 1))];
              setStatusMessage(`Resuming ${ch.code}: ${ch.title}.`);
            }}
            className="w-full inline-flex items-center justify-between gap-2 px-6 py-3.5 rounded-sm bg-[#181C22]/90 text-[#DFE2EB] border border-[#44474E] transition-colors duration-150 hover:border-[#EEC068] hover:text-[#EEC068] hover:bg-[#1C2026] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B0C7F1]"
          >
            <span className="font-label text-sm font-semibold tracking-wider whitespace-nowrap">
              Continue
            </span>
            <span className="font-mono text-xs text-[#EEC068] tabular-nums whitespace-nowrap">
              {chapterCode}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setShowChapters(true);
            }}
            onMouseEnter={() =>
              setStatusMessage(`${progress.unlockedChapters} of 6 chapters unlocked. Select a chapter to play.`)
            }
            className="w-full inline-flex items-center justify-between gap-2 px-6 py-3.5 rounded-sm bg-[#181C22]/90 text-[#DFE2EB] border border-[#44474E] transition-colors duration-150 hover:border-[#EEC068] hover:text-[#EEC068] hover:bg-[#1C2026] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B0C7F1]"
          >
            <span className="font-label text-sm font-semibold tracking-wider whitespace-nowrap">
              Chapters
            </span>
            <span className="font-mono text-xs text-[#C4C6CF] tabular-nums whitespace-nowrap">
              {chaptersCount}
            </span>
          </button>

          {/* Direct access to stitched Escape Map & Character Codex screens */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onOpenMap();
              }}
              onMouseEnter={() =>
                setStatusMessage('Inspect the full 7-zone parish escape route and landmarks.')
              }
              className="inline-flex items-center justify-between gap-2 px-4 py-3 rounded-sm bg-[#181C22]/90 text-[#DFE2EB] border border-[#44474E] transition-colors duration-150 hover:border-[#EEC068] hover:text-[#EEC068] hover:bg-[#1C2026] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B0C7F1]"
            >
              <span className="inline-flex items-center gap-1.5 font-label text-xs font-semibold tracking-wider whitespace-nowrap">
                <Compass className="w-3.5 h-3.5 text-[#B0C7F1]" />
                <span>Escape Map</span>
              </span>
              <span className="hidden sm:inline font-mono text-[11px] text-[#8E9099] tabular-nums">
                {zonesCount.split(' / ')[0]}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onOpenCodex();
              }}
              onMouseEnter={() =>
                setStatusMessage('Read dossiers on Sister Agatha, Cursed Santa, Clara, and The Survivor.')
              }
              className="inline-flex items-center justify-between gap-2 px-4 py-3 rounded-sm bg-[#181C22]/90 text-[#DFE2EB] border border-[#44474E] transition-colors duration-150 hover:border-[#EEC068] hover:text-[#EEC068] hover:bg-[#1C2026] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B0C7F1]"
            >
              <span className="inline-flex items-center gap-1.5 font-label text-xs font-semibold tracking-wider whitespace-nowrap">
                <BookOpen className="w-3.5 h-3.5 text-[#EEC068]" />
                <span>Codex</span>
              </span>
              <span className="hidden sm:inline font-mono text-[11px] text-[#8E9099] tabular-nums">
                04
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setShowSettings(true);
            }}
            onMouseEnter={() =>
              setStatusMessage('Adjust audio levels, difficulty, snowfall, and flashlight tracking.')
            }
            className="w-full inline-flex items-center justify-between gap-2 px-6 py-3.5 rounded-sm bg-[#181C22]/90 text-[#DFE2EB] border border-[#44474E] transition-colors duration-150 hover:border-[#EEC068] hover:text-[#EEC068] hover:bg-[#1C2026] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B0C7F1]"
          >
            <span className="font-label text-sm font-semibold tracking-wider whitespace-nowrap">
              Settings
            </span>
            <SlidersHorizontal className="w-4 h-4 text-[#C4C6CF] shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setShowHowToPlay(true);
            }}
            onMouseEnter={() =>
              setStatusMessage('Review controls, battery conservation, and stealth rules.')
            }
            className="w-full inline-flex items-center justify-between gap-2 px-6 py-3.5 rounded-sm bg-[#181C22]/90 text-[#DFE2EB] border border-[#44474E] transition-colors duration-150 hover:border-[#EEC068] hover:text-[#EEC068] hover:bg-[#1C2026] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B0C7F1]"
          >
            <span className="font-label text-sm font-semibold tracking-wider whitespace-nowrap">
              How to Play
            </span>
            <HelpCircle className="w-4 h-4 text-[#C4C6CF] shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setShowExitModal(true);
            }}
            onMouseEnter={() =>
              setStatusMessage('Progress is auto-saved at every sanctuary checkpoint.')
            }
            className="w-full inline-flex items-center justify-between gap-2 px-6 py-3.5 rounded-sm bg-[#6F030E]/80 text-[#FD706B] border border-[#FFB4AB]/40 transition-colors duration-150 hover:bg-[#93000A] hover:text-[#FFDAD6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FFB4AB]"
          >
            <span className="font-label text-sm font-semibold tracking-wider whitespace-nowrap">
              Exit
            </span>
            <Power className="w-4 h-4 shrink-0" />
          </button>
        </nav>
      </main>

      {/* Bottom Footer */}
      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-4 px-4 md:px-8 pb-6">
        <p className="font-body text-sm text-[#C4C6CF]">{statusMessage}</p>
        <div className="flex items-center gap-3 font-mono text-xs text-[#8E9099] tabular-nums">
          <span>Zones cleared {zonesCount}</span>
          <span aria-hidden="true">·</span>
          <span>Auto-save active</span>
        </div>
      </footer>

      {/* Chapters Select Modal */}
      {showChapters && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="chapters-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#000000]/80 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowChapters(false);
          }}
        >
          <article className="screen-enter w-full max-w-2xl max-h-[85vh] overflow-y-auto flex flex-col gap-5 p-6 rounded-sm bg-[#181C22] border border-[#44474E]">
            <header className="flex items-center justify-between gap-3 border-b border-[#44474E]/60 pb-3">
              <div>
                <h2 id="chapters-title" className="font-headline text-2xl font-semibold text-[#DFE2EB]">
                  Select Chapter
                </h2>
                <p className="font-label text-xs font-semibold text-[#EEC068] tracking-widest mt-0.5">
                  {chaptersCount} Unlocked · St. Jude Parish
                </p>
              </div>
              <button
                type="button"
                aria-label="Close chapters"
                onClick={() => setShowChapters(false)}
                className="inline-flex items-center justify-center w-10 h-10 rounded-sm bg-[#1C2026] text-[#DFE2EB] border border-[#44474E] hover:border-[#EEC068] hover:text-[#EEC068]"
              >
                <X className="w-5 h-5" />
              </button>
            </header>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {CHAPTERS.map((ch) => {
                const isUnlocked = ch.id <= progress.unlockedChapters;
                const isCurrent = ch.id === progress.currentChapter;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      soundEngine.startAmbience();
                      soundEngine.playClick();
                      setShowChapters(false);
                      onSelectChapter(ch.id, ch.zoneId);
                    }}
                    className={`flex flex-col items-start gap-1.5 p-4 rounded-sm border text-left transition-colors ${
                      isCurrent
                        ? 'bg-[#1C2026] border-[#EEC068]'
                        : isUnlocked
                          ? 'bg-[#1C2026]/80 border-[#44474E] hover:border-[#EEC068]'
                          : 'bg-[#0A0E14]/70 border-[#44474E]/50 hover:border-[#B0C7F1]/60'
                    }`}
                  >
                    <div className="w-full flex items-center justify-between gap-2">
                      <span
                        className={`font-mono text-xs tabular-nums ${
                          isCurrent ? 'text-[#EEC068]' : 'text-[#B0C7F1]'
                        }`}
                      >
                        {ch.code} · {ch.location}
                      </span>
                      {!isUnlocked && <Lock className="w-3.5 h-3.5 text-[#8E9099]" />}
                    </div>
                    <span className="font-headline text-lg font-semibold text-[#DFE2EB]">
                      {ch.title}
                    </span>
                    <span className="font-body text-xs text-[#C4C6CF] leading-relaxed">
                      {ch.summary}
                    </span>
                  </button>
                );
              })}
            </div>
          </article>
        </div>
      )}

      {/* How To Play Modal */}
      {showHowToPlay && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="how-to-play-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#000000]/80 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowHowToPlay(false);
          }}
        >
          <article className="screen-enter w-full max-w-lg flex flex-col gap-5 p-6 rounded-sm bg-[#181C22] border border-[#44474E]">
            <header className="flex items-center justify-between gap-3 border-b border-[#44474E]/60 pb-3">
              <div>
                <h2 id="how-to-play-title" className="font-headline text-2xl font-semibold text-[#DFE2EB]">
                  Survival Guide
                </h2>
                <p className="font-label text-xs font-semibold text-[#EEC068] tracking-widest mt-0.5">
                  Controls & Core Mechanics
                </p>
              </div>
              <button
                type="button"
                aria-label="Close guide"
                onClick={() => setShowHowToPlay(false)}
                className="inline-flex items-center justify-center w-10 h-10 rounded-sm bg-[#1C2026] text-[#DFE2EB] border border-[#44474E] hover:border-[#EEC068] hover:text-[#EEC068]"
              >
                <X className="w-5 h-5" />
              </button>
            </header>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[
                ['Flashlight', '[F]'],
                ['Interact / Unlock', '[E]'],
                ['Sprint', '[SHIFT]'],
                ['Crouch', '[C]'],
                ['Quick Inventory', '[1–4]'],
                ['Hide in Cupboard', '[H]'],
              ].map(([label, key]) => (
                <div
                  key={label}
                  className="flex items-center justify-between px-3 py-2.5 rounded-sm bg-[#1C2026] border border-[#44474E]/60"
                >
                  <span className="font-body text-sm text-[#C4C6CF]">{label}</span>
                  <span className="font-mono text-xs text-[#EEC068] px-1.5 py-0.5 rounded-sm bg-[#262A31]">
                    {key}
                  </span>
                </div>
              ))}
            </div>

            <p className="font-body text-sm text-[#C4C6CF] leading-relaxed">
              Conserve flashlight batteries in dark corridors, hide inside cupboards when Sister Agatha&apos;s hymn grows louder, and gather keys to unlock the village escape route.
            </p>

            <footer className="flex justify-end pt-3 border-t border-[#44474E]/60">
              <button
                type="button"
                onClick={() => setShowHowToPlay(false)}
                className="px-6 py-2 rounded-sm bg-[#EEC068] text-[#412D00] font-label text-sm font-semibold hover:bg-[#F9CA71] transition-colors"
              >
                Close
              </button>
            </footer>
          </article>
        </div>
      )}

      {/* Settings Modal */}
      {showSettings && (
        <SettingsModal
          settings={settings}
          onUpdate={onUpdateSettings}
          onClose={() => setShowSettings(false)}
          onResetProgress={() => {
            onResetProgress();
            setShowSettings(false);
            setStatusMessage('Save data reset to Chapter 02 checkpoint.');
          }}
        />
      )}

      {/* Exit Confirmation Modal */}
      {showExitModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="exit-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#000000]/80 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowExitModal(false);
          }}
        >
          <article className="screen-enter w-full max-w-sm flex flex-col gap-4 p-6 rounded-sm bg-[#181C22] border border-[#44474E]">
            <header className="border-b border-[#44474E]/60 pb-3">
              <h2 id="exit-title" className="font-headline text-2xl font-semibold text-[#DFE2EB]">
                Leave the Parish?
              </h2>
              <p className="text-xs text-[#C4C6CF] mt-1">
                Your progress is automatically saved at every sanctuary checkpoint.
              </p>
            </header>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowExitModal(false)}
                className="px-4 py-2 rounded-sm bg-[#1C2026] text-[#DFE2EB] border border-[#44474E] text-sm font-semibold hover:border-[#EEC068] transition-colors"
              >
                Stay
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setShowExitModal(false);
                  setStatusMessage('Checkpoint saved. Close this tab whenever you wish to exit.');
                }}
                className="px-4 py-2 rounded-sm bg-[#6F030E] text-[#FD706B] border border-[#FFB4AB]/40 text-sm font-semibold hover:bg-[#93000A] hover:text-[#FFDAD6] transition-colors"
              >
                Save & Pause
              </button>
            </div>
          </article>
        </div>
      )}
    </div>
  );
}

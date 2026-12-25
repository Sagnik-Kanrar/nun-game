import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Backpack,
  Bell,
  BookOpen,
  Church,
  DoorClosed,
  DoorOpen,
  Ear,
  Eye,
  FileText,
  Flame,
  Flashlight,
  Footprints,
  Lightbulb,
  Shield,
  Snowflake,
  Sparkles,
  Waves,
  Wind,
} from 'lucide-react';
import { ASSETS, CHARACTERS } from '../data/gameData';
import { CharacterAbility, CharacterId } from '../types/game';
import { SurvivorPortrait } from './SurvivorPortrait';
import { soundEngine } from '../utils/audio';

interface CharacterCodexViewProps {
  onBack: () => void;
}

function AbilityIcon({ name }: { name: CharacterAbility['iconName'] }) {
  const cls = 'w-5 h-5 text-[#EEC068] shrink-0';
  switch (name) {
    case 'waves':
      return <Waves className={cls} />;
    case 'footprints':
      return <Footprints className={cls} />;
    case 'ear':
      return <Ear className={cls} />;
    case 'church':
      return <Church className={cls} />;
    case 'bell':
      return <Bell className={cls} />;
    case 'flame':
      return <Flame className={cls} />;
    case 'snowflake':
      return <Snowflake className={cls} />;
    case 'door-open':
      return <DoorOpen className={cls} />;
    case 'lightbulb':
      return <Lightbulb className={cls} />;
    case 'sparkles':
      return <Sparkles className={cls} />;
    case 'shield':
      return <Shield className={cls} />;
    case 'eye':
      return <Eye className={cls} />;
    case 'flashlight':
      return <Flashlight className={cls} />;
    case 'door-closed':
      return <DoorClosed className={cls} />;
    case 'wind':
      return <Wind className={cls} />;
    case 'backpack':
      return <Backpack className={cls} />;
  }
}

export function CharacterCodexView({ onBack }: CharacterCodexViewProps) {
  const [selectedId, setSelectedId] = useState<CharacterId>('evil-nun');

  const activeIndex = CHARACTERS.findIndex((c) => c.id === selectedId);
  const active = CHARACTERS[activeIndex >= 0 ? activeIndex : 0];

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        const nextIdx = (activeIndex + 1) % CHARACTERS.length;
        setSelectedId(CHARACTERS[nextIdx].id);
        soundEngine.playClick();
      } else if (e.key === 'ArrowLeft') {
        const prevIdx = (activeIndex - 1 + CHARACTERS.length) % CHARACTERS.length;
        setSelectedId(CHARACTERS[prevIdx].id);
        soundEngine.playClick();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activeIndex]);

  const badgeStyles: Record<'error' | 'primary' | 'secondary', string> = {
    error: 'bg-[#93000A] text-[#FFDAD6] border-[#FFB4AB]/40',
    primary: 'bg-[#1D3557] text-[#B0C7F1] border-[#B0C7F1]/40',
    secondary: 'bg-[#755400] text-[#F9CA71] border-[#EEC068]/40',
  };

  const roleStyles: Record<'tertiary' | 'primary' | 'secondary', string> = {
    tertiary: 'text-[#FFB3AE]',
    primary: 'text-[#B0C7F1]',
    secondary: 'text-[#EEC068]',
  };

  return (
    <div className="screen-enter relative min-h-screen w-full flex flex-col bg-[#0A0E14] overflow-hidden">
      {/* Atmospheric Background */}
      <img
        src={ASSETS.mainMenuChurch}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-center opacity-20 pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-[#0A0E14]/95 via-[#0A0E14]/85 to-[#0A0E14]/95 pointer-events-none"
      />

      {/* Top Navigation Header */}
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-4 px-4 md:px-8 py-5 border-b border-[#44474E]/50">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onBack();
            }}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-sm bg-[#181C22]/90 text-[#DFE2EB] border border-[#44474E] transition-colors hover:border-[#EEC068] hover:text-[#EEC068] whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="font-label text-xs font-semibold tracking-wider">Menu</span>
          </button>

          <div className="flex flex-col">
            <h1 className="font-display text-2xl sm:text-3xl md:text-4xl font-bold text-[#DFE2EB] tracking-wider">
              Character Codex
            </h1>
            <p className="font-label text-xs font-semibold text-[#EEC068] tracking-[0.16em]">
              St. Jude Parish · Entities & Survivors
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 px-4 py-2 rounded-sm bg-[#0A0E14]/85 border border-[#44474E]/60">
          <BookOpen className="w-4 h-4 text-[#EEC068]" />
          <span className="font-mono text-xs text-[#DFE2EB] tabular-nums">{active.counter}</span>
        </div>
      </header>

      {/* Main Codex Layout */}
      <main className="relative z-10 flex-1 flex flex-col gap-6 px-4 md:px-8 py-6 max-w-7xl w-full mx-auto">
        {/* Character Roster Selector (4 Tabs) */}
        <section aria-label="Character Roster" className="grid grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
          {CHARACTERS.map((ch) => {
            const isActive = ch.id === selectedId;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setSelectedId(ch.id);
                }}
                className={`h-full flex items-center gap-3 p-2.5 rounded-sm border text-left transition-colors duration-150 ${
                  isActive
                    ? 'bg-[#181C22]/95 border-[#EEC068]'
                    : 'bg-[#0A0E14]/85 border-[#44474E] hover:border-[#EEC068]'
                }`}
              >
                {ch.image ? (
                  <img
                    src={ch.image}
                    alt={ch.name}
                    referrerPolicy="no-referrer"
                    className="w-12 h-14 object-cover object-top rounded-sm shrink-0"
                  />
                ) : (
                  <SurvivorPortrait compact />
                )}
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span
                    className={`font-label text-[11px] font-semibold tracking-wider ${roleStyles[ch.roleTone]}`}
                  >
                    {ch.roleLabel}
                  </span>
                  <span className="font-title text-sm sm:text-base font-semibold text-[#DFE2EB] truncate">
                    {ch.name}
                  </span>
                </div>
              </button>
            );
          })}
        </section>

        {/* Active Character Dossier */}
        <section
          aria-label="Character Profile Dossier"
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
        >
          {/* Left Column: Portrait & Classification */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="relative overflow-hidden rounded-sm border border-[#44474E] bg-[#0A0E14]">
              {active.image ? (
                <img
                  src={active.image}
                  alt={`${active.name} portrait`}
                  referrerPolicy="no-referrer"
                  className="w-full aspect-[3/4] object-cover object-top"
                />
              ) : (
                <SurvivorPortrait />
              )}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#0A0E14]/95 via-transparent to-transparent"
              />
              <div className="absolute bottom-0 inset-x-0 p-6 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-sm border font-label text-[11px] font-semibold tracking-wider ${badgeStyles[active.badgeTone]}`}
                  >
                    {active.badge}
                  </span>
                  <span className="font-mono text-xs text-[#C4C6CF] tabular-nums">
                    {active.code}
                  </span>
                </div>
                <h2 className="font-headline text-3xl sm:text-4xl font-semibold text-[#DFE2EB]">
                  {active.name}
                </h2>
                <p className="font-label text-sm font-semibold text-[#EEC068] tracking-wider">
                  {active.epithet}
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Description, Abilities & Encounter Intel */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            {/* Description Panel */}
            <article className="flex flex-col gap-3 p-6 rounded-sm bg-[#181C22]/90 border border-[#44474E]">
              <header className="flex items-center gap-2.5 border-b border-[#44474E]/50 pb-3">
                <FileText className="w-5 h-5 text-[#EEC068]" />
                <h3 className="font-headline text-2xl font-semibold text-[#DFE2EB]">
                  Dossier & Lore
                </h3>
              </header>
              <p className="font-body text-base text-[#C4C6CF] leading-relaxed max-w-prose">
                {active.description}
              </p>
            </article>

            {/* Abilities Section */}
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h3 className="font-headline text-2xl font-semibold text-[#DFE2EB]">
                  Abilities & Traits
                </h3>
                <span className="font-label text-xs font-semibold text-[#8E9099] tracking-wider">
                  Observed Behavior
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
                {active.abilities.map((ab) => (
                  <article
                    key={ab.title}
                    className="h-full flex flex-col gap-2 p-4 rounded-sm bg-[#181C22]/90 border border-[#44474E]"
                  >
                    <div className="flex items-center gap-2.5">
                      <AbilityIcon name={ab.iconName} />
                      <h4 className="font-title text-base font-semibold text-[#DFE2EB]">
                        {ab.title}
                      </h4>
                    </div>
                    <p className="font-body text-sm text-[#C4C6CF] leading-relaxed">{ab.desc}</p>
                  </article>
                ))}
              </div>
            </div>

            {/* Encounter Intel Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="flex flex-col gap-1 p-4 rounded-sm bg-[#0A0E14]/90 border border-[#44474E]/70">
                <span className="font-label text-[11px] font-semibold text-[#8E9099] tracking-wider">
                  Territory
                </span>
                <span className="font-body text-sm text-[#DFE2EB]">{active.territory}</span>
              </div>
              <div className="flex flex-col gap-1 p-4 rounded-sm bg-[#0A0E14]/90 border border-[#44474E]/70">
                <span className="font-label text-[11px] font-semibold text-[#8E9099] tracking-wider">
                  Audio Cue
                </span>
                <span className="font-body text-sm text-[#DFE2EB]">{active.audio}</span>
              </div>
              <div className="flex flex-col gap-1 p-4 rounded-sm bg-[#0A0E14]/90 border border-[#44474E]/70">
                <span className="font-label text-[11px] font-semibold text-[#8E9099] tracking-wider">
                  Countermeasure
                </span>
                <span className="font-body text-sm text-[#EEC068]">{active.countermeasure}</span>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

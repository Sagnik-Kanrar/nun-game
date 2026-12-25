import { useMemo } from 'react';

interface SnowfallLayerProps {
  intensity?: 'low' | 'normal' | 'blizzard';
}

export function SnowfallLayer({ intensity = 'normal' }: SnowfallLayerProps) {
  const count = intensity === 'low' ? 14 : intensity === 'blizzard' ? 46 : 28;

  const flakes = useMemo(() => {
    return Array.from({ length: count }, (_, i) => {
      const size = i % 3 === 0 ? 4 : i % 5 === 0 ? 3 : 2;
      const left = ((i * 37 + (i % 7) * 5) % 100) + '%';
      const duration = intensity === 'blizzard' ? 4 + (i % 5) * 1.4 : 7 + (i % 6) * 2;
      const delay = -1 * (i % 10) * 1.2;
      return { id: i, size, left, duration, delay };
    });
  }, [count, intensity]);

  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden pointer-events-none">
      {flakes.map((f) => (
        <span
          key={f.id}
          className="snowflake bg-[#DFE2EB]/55"
          style={{
            width: `${f.size}px`,
            height: `${f.size}px`,
            left: f.left,
            animationDuration: `${f.duration}s`,
            animationDelay: `${f.delay}s`,
          }}
        />
      ))}
    </div>
  );
}

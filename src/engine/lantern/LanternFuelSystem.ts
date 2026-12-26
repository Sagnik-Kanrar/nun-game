/**
 * Computes realistic burning oil flame intensity, sputtering low-fuel flicker,
 * and dynamic fear instability triggered as the Evil Nun approaches.
 */
export class LanternFuelSystem {
  private flickerPhase = 0;
  private fearPhase = 0;
  private chokeTimer = 0;
  private chokeDuration = 0;

  evaluate(
    dt: number,
    fuelPercent: number,
    lanternOn: boolean,
    fearLevel = 0
  ): {
    active: boolean;
    flickerMul: number;
    flameScaleY: number;
    flameSwayX: number;
    lowFuel: boolean;
  } {
    const active = lanternOn && fuelPercent > 0.2;
    const lowFuel = active && fuelPercent < 24;
    const fear = Math.max(0, Math.min(1, fearLevel));

    if (!active) {
      return { active: false, flickerMul: 0, flameScaleY: 0, flameSwayX: 0, lowFuel: false };
    }

    // 1. Base organic kerosene flicker (accelerates smoothly with fear)
    this.flickerPhase += dt * (lowFuel ? 22 : 9.5 + fear * 19.0);
    this.fearPhase += dt * (11.0 + fear * 26.0);

    const organic =
      Math.sin(this.flickerPhase) * (0.055 + fear * 0.14) +
      Math.sin(this.flickerPhase * 2.13) * (0.032 + fear * 0.09) +
      Math.cos(this.flickerPhase * 0.57) * (0.025 + fear * 0.06);

    let flickerMul = 0.86 + 0.14 * Math.min(1, fuelPercent / 50) + organic;

    // 2. Low fuel sputter
    if (lowFuel) {
      const sputter = Math.sin(this.flickerPhase * 1.7) * Math.cos(this.flickerPhase * 0.63);
      flickerMul = sputter > 0.35 ? 0.26 : 0.55 + 0.35 * (fuelPercent / 24) + organic * 1.8;
    }

    // 3. Unstable light jitter when Evil Nun is nearby
    if (fear > 0.18) {
      const spike = Math.sin(this.fearPhase) * Math.cos(this.fearPhase * 0.43);
      if (spike > 0.62 - fear * 0.22) {
        flickerMul *= 0.48 + (1 - fear) * 0.28;
      }
    }

    // 4. When Nun is VERY close, flame periodically chokes & briefly becomes weak
    if (fear > 0.7) {
      if (this.chokeTimer > 0) {
        this.chokeTimer -= dt;
        const weakFactor = 0.22 + 0.14 * Math.abs(Math.sin(this.fearPhase * 1.6));
        flickerMul = Math.min(flickerMul, weakFactor);
      } else {
        this.chokeDuration -= dt;
        if (this.chokeDuration <= 0) {
          this.chokeTimer = 0.45 + Math.random() * 0.55;
          this.chokeDuration = 1.4 + Math.random() * 1.5;
        }
      }
    } else {
      this.chokeTimer = 0;
      this.chokeDuration = 0.8;
    }

    flickerMul = Math.max(0.16, Math.min(1.18, flickerMul));
    const flameScaleY = 0.68 + flickerMul * 0.44;
    const flameSwayX =
      Math.sin(this.flickerPhase * 0.9) * (lowFuel ? 0.22 : 0.08 + fear * 0.28) +
      Math.cos(this.fearPhase * 1.3) * fear * 0.12;

    return { active, flickerMul, flameScaleY, flameSwayX, lowFuel };
  }
}

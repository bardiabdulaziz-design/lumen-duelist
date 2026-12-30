export interface WindSample {
  x: number;
  y: number;
}

/**
 * Samples a deterministic, smooth 2D wind field with layered traveling sine gusts
 * and subtle micro-turbulence. Values stay roughly in [-1.5, 2.2] * stormMultiplier
 * so callers can scale appropriately for scarves, foliage, vines, or particles.
 * Safe in headless Node tests (pure math, zero DOM).
 */
export function sampleWind(
  x: number,
  y: number,
  time: number,
  stormMultiplier = 1,
): WindSample {
  const safeX = Number.isFinite(x) ? x : 0;
  const safeY = Number.isFinite(y) ? y : 0;
  const safeTime = Number.isFinite(time) ? time : 0;
  const safeStorm = Number.isFinite(stormMultiplier) ? stormMultiplier : 1;

  // Primary sweeping canopy gust rolling left-to-right.
  const gustPrimary = Math.sin(safeX * 0.0021 + safeY * 0.0007 - safeTime * 1.12) * 0.68;
  // Secondary oblique cross-breeze for non-repetitive foliage motion.
  const gustSecondary = Math.sin(safeX * 0.0052 - safeY * 0.0026 - safeTime * 2.25) * 0.3;
  // Fine micro-turbulence curl so nearby blades and scarf nodes separate organically.
  const microX = Math.cos(safeX * 0.0135 - safeY * 0.0108 + safeTime * 3.9) * 0.16;

  // Vertical updraft/eddy ripple.
  const eddyY =
    Math.sin(safeX * 0.0038 + safeTime * 1.78) * 0.24 +
    Math.cos(safeY * 0.0064 - safeTime * 2.85) * 0.14 +
    Math.sin((safeX + safeY) * 0.009 - safeTime * 4.4) * 0.08;

  // Gentle positive prevailing breeze so ribbons naturally trail.
  const wx = (0.28 + gustPrimary + gustSecondary + microX) * safeStorm;
  const wy = (-0.05 + eddyY) * safeStorm;

  return { x: wx, y: wy };
}

import { describe, expect, it } from 'vitest';
import { JoystickController } from '../input/TouchInput';

describe('JoystickController multi-touch & gesture logic', () => {
  it('handles 4 concurrent pointerId sessions with zero cross-talk', () => {
    const sticks = [
      new JoystickController(50, { x: 100, y: 700 }),
      new JoystickController(50, { x: 100, y: 100 }),
      new JoystickController(50, { x: 1000, y: 700 }),
      new JoystickController(50, { x: 1000, y: 100 }),
    ];

    expect(sticks[0].pointerDown(101, 100, 700, 0, 'both')).toBe(true);
    expect(sticks[1].pointerDown(202, 100, 100, 0, 'both')).toBe(true);
    expect(sticks[2].pointerDown(303, 1000, 700, 0, 'both')).toBe(true);
    expect(sticks[3].pointerDown(404, 1000, 100, 0, 'both')).toBe(true);

    // Duplicate down on occupied stick must fail
    expect(sticks[0].pointerDown(999, 100, 700, 5, 'both')).toBe(false);

    // Move each stick with its own ID into a unique quadrant
    expect(sticks[0].pointerMove(101, 145, 700)).toBe(true); // right
    expect(sticks[1].pointerMove(202, 55, 100)).toBe(true); // left
    expect(sticks[2].pointerMove(303, 1000, 655)).toBe(true); // up
    expect(sticks[3].pointerMove(404, 1000, 145)).toBe(true); // down

    // Wrong pointer ID move/up returns false / no-op
    expect(sticks[0].pointerMove(202, 50, 700)).toBe(false);
    expect(sticks[1].pointerMove(303, 145, 100)).toBe(false);
    const wrongUp = sticks[2].pointerUp(101, 1000, 700, 100, 'both');
    expect(wrongUp.abilityTriggered).toBe(false);
    expect(wrongUp.cancelAim).toBe(false);
    expect(sticks[2].activePointerId).toBe(303);

    // Verify independent snapshots remained intact
    expect(sticks[0].getInputSnapshot().moveX).toBeGreaterThan(0.8);
    expect(sticks[1].getInputSnapshot().moveX).toBeLessThan(-0.8);
    expect(sticks[2].getInputSnapshot().moveY).toBeLessThan(-0.8);
    expect(sticks[3].getInputSnapshot().moveY).toBeGreaterThan(0.8);

    // Release stick 0 only; others stay active
    const up0 = sticks[0].pointerUp(101, 145, 700, 120, 'both');
    expect(up0.abilityTriggered).toBe(true);
    expect(sticks[0].activePointerId).toBeNull();
    expect(sticks[1].activePointerId).toBe(202);
    expect(sticks[2].activePointerId).toBe(303);
    expect(sticks[3].activePointerId).toBe(404);
  });

  it('triggers ability on release from outer ring (> 0.72) along lastAimAngle and cancels inside < 0.35', () => {
    const stick = new JoystickController(50, { x: 200, y: 200 });
    const targetAngle = Math.PI / 4; // 45 degrees down-right
    stick.pointerDown(1, 200, 200, 0, 'both');
    stick.pointerMove(1, 200 + Math.cos(targetAngle) * 45, 200 + Math.sin(targetAngle) * 45);
    expect(stick.primed).toBe(true);

    const releaseRes = stick.pointerUp(
      1,
      200 + Math.cos(targetAngle) * 44,
      200 + Math.sin(targetAngle) * 44,
      180,
      'both'
    );
    expect(releaseRes.abilityTriggered).toBe(true);
    expect(releaseRes.cancelAim).toBe(false);
    expect(releaseRes.aimAngle).toBeCloseTo(targetAngle, 2);

    // Prime beyond 0.72 then slide back inside < 0.35 => cancels cleanly
    stick.pointerDown(2, 200, 200, 400, 'both');
    stick.pointerMove(2, 245, 200);
    expect(stick.primed).toBe(true);
    stick.pointerMove(2, 210, 200); // mag = 0.2 < 0.35
    const cancelRes = stick.pointerUp(2, 210, 200, 560, 'both');
    expect(cancelRes.abilityTriggered).toBe(false);
    expect(cancelRes.cancelAim).toBe(true);
  });

  it('triggers ability on fast double-tap (<= 280ms) and rejects slow double-tap (> 300ms)', () => {
    const stick = new JoystickController(50, { x: 100, y: 100 });

    // Fast double-tap (200ms apart)
    stick.pointerDown(1, 100, 100, 1000, 'both');
    const tap1 = stick.pointerUp(1, 105, 100, 1040, 'both');
    expect(tap1.abilityTriggered).toBe(false);

    stick.pointerDown(2, 100, 100, 1200, 'both');
    const tap2 = stick.pointerUp(2, 105, 100, 1240, 'both');
    expect(tap2.abilityTriggered).toBe(true);

    // Slow double-tap (350ms apart > 300ms)
    stick.pointerDown(3, 100, 100, 2000, 'both');
    expect(stick.pointerUp(3, 105, 100, 2040, 'both').abilityTriggered).toBe(false);
    stick.pointerDown(4, 100, 100, 2360, 'both');
    expect(stick.pointerUp(4, 105, 100, 2390, 'both').abilityTriggered).toBe(false);
  });

  it('gates release and double-tap according to abilityTriggerMode', () => {
    // 'release' mode: outer release triggers, double-tap does NOT
    const releaseOnly = new JoystickController(50, { x: 0, y: 0 });
    releaseOnly.pointerDown(1, 0, 0, 0, 'release');
    releaseOnly.pointerMove(1, 45, 0);
    expect(releaseOnly.pointerUp(1, 45, 0, 120, 'release').abilityTriggered).toBe(true);

    releaseOnly.pointerDown(2, 0, 0, 500, 'release');
    releaseOnly.pointerUp(2, 2, 0, 530, 'release');
    releaseOnly.pointerDown(3, 0, 0, 650, 'release');
    expect(releaseOnly.pointerUp(3, 2, 0, 680, 'release').abilityTriggered).toBe(false);

    // 'double_tap' mode: outer release does NOT trigger, fast double-tap triggers
    const dtOnly = new JoystickController(50, { x: 0, y: 0 });
    dtOnly.pointerDown(4, 0, 0, 0, 'double_tap');
    dtOnly.pointerMove(4, 45, 0);
    expect(dtOnly.pointerUp(4, 45, 0, 120, 'double_tap').abilityTriggered).toBe(false);

    dtOnly.pointerDown(5, 0, 0, 500, 'double_tap');
    dtOnly.pointerUp(5, 2, 0, 530, 'double_tap');
    dtOnly.pointerDown(6, 0, 0, 660, 'double_tap');
    expect(dtOnly.pointerUp(6, 2, 0, 690, 'double_tap').abilityTriggered).toBe(true);
  });

  it('requires holding UP via tick() for jumpHoldTime (0.85s) before jumping, supports repeat air jumps, and decays/resets off UP or on lift', () => {
    const stick = new JoystickController(50, { x: 100, y: 100 });
    stick.pointerDown(1, 100, 100, 0, 'both');

    // Too shallow (dy = -0.4, mag = 0.4): never charges
    stick.pointerMove(1, 100, 80);
    stick.tick(0.5, 0.85);
    expect(stick.getInputSnapshot().jumpHeld).toBe(false);
    expect(stick.getInputSnapshot().jumpHoldProgress).toBe(0);
    expect(stick.consumeJumpPressed()).toBe(false);

    // Drag steeply UP (dy = -0.8, mag = 0.8): brief upward aim (0.2s < 0.85s) does NOT jump
    stick.pointerMove(1, 100, 60);
    stick.tick(0.2, 0.85);
    expect(stick.getInputSnapshot().jumpHeld).toBe(true);
    expect(stick.getInputSnapshot().jumpHoldProgress).toBeCloseTo(0.2 / 0.85, 3);
    expect(stick.consumeJumpPressed()).toBe(false);

    // Holding UP through 0.85s triggers jump #1 and resets charge bar
    stick.tick(0.66, 0.85);
    expect(stick.consumeJumpPressed()).toBe(true);
    expect(stick.consumeJumpPressed()).toBe(false); // edge consumed
    expect(stick.getInputSnapshot().jumpHoldProgress).toBe(0);

    // Continuing to hold UP another 0.85s triggers air jump #2
    stick.tick(0.4, 0.85);
    expect(stick.getInputSnapshot().jumpHoldProgress).toBeGreaterThan(0.4);
    expect(stick.consumeJumpPressed()).toBe(false);
    stick.tick(0.46, 0.85);
    expect(stick.consumeJumpPressed()).toBe(true);
    expect(stick.getInputSnapshot().jumpHoldProgress).toBe(0);

    // Partially charge, then move off UP (sideways right): progress decays cleanly
    stick.tick(0.5, 0.85);
    const partial = stick.getInputSnapshot().jumpHoldProgress;
    expect(partial).toBeGreaterThan(0.5);
    stick.pointerMove(1, 145, 100);
    stick.tick(0.1, 0.85);
    expect(stick.getInputSnapshot().jumpHoldProgress).toBeLessThan(partial);
    expect(stick.consumeJumpPressed()).toBe(false);
    stick.tick(0.3, 0.85);
    expect(stick.getInputSnapshot().jumpHoldProgress).toBe(0);

    // Partially charge, then lift pointer: resets immediately
    stick.pointerMove(1, 100, 60);
    stick.tick(0.5, 0.85);
    expect(stick.getInputSnapshot().jumpHoldProgress).toBeGreaterThan(0.5);
    stick.pointerUp(1, 100, 60, 2500, 'both');
    expect(stick.getInputSnapshot().jumpHoldProgress).toBe(0);
    expect(stick.getInputSnapshot().jumpHeld).toBe(false);
    expect(stick.consumeJumpPressed()).toBe(false);
  });
});

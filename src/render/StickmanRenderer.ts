import { UNO_COLOR_MAP } from '../constants';
import type { GameState, PlayerState, Vec2 } from '../types';
import { renderWeapon } from '../weapons/weaponRenderer';
import { WEAPON_META } from '../weapons/weaponRegistry';
import { hexToRgba, hslToHex } from './colorScripts';

const OUTLINE = '#0d1117';

function drawCapsule(
  ctx: CanvasRenderingContext2D,
  a: Vec2,
  b: Vec2,
  width: number,
  color: string,
): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, width);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

export class StickmanRenderer {
  public renderPlayers(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    state: GameState,
    time: number,
  ): void {
    for (let i = 0; i < state.players.length; i += 1) {
      const player = state.players[i];
      if (!player.alive) continue;
      this.renderPlayer(ctx, emissiveCtx, player, state, time);
    }
  }

  private renderPlayer(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    player: PlayerState,
    state: GameState,
    time: number,
  ): void {
    const rig = player.rig;
    const isDomain = state.activeDomain !== null;
    const isRainbow = player.status.unoMode === 'rainbow';
    const rainbowHex = hslToHex((time * 240 + player.id * 90) % 360, 0.96, 0.58);
    const flashing = player.hitFlashTimer > 0;
    const bodyColor = flashing ? '#ffffff' : isRainbow ? rainbowHex : player.color;
    const rim = isRainbow ? rainbowHex : player.rimColor || player.color;

    // 1. Subtle aura ONLY during Domain Expansion or Rainbow mode (keeps normal play razor crisp!).
    if (isDomain || isRainbow) {
      const auraR = player.domainCharge >= 100 || isRainbow ? 46 : 36;
      const auraGrad = ctx.createRadialGradient(
        rig.hip.x,
        rig.hip.y - 12,
        2,
        rig.hip.x,
        rig.hip.y - 12,
        auraR,
      );
      auraGrad.addColorStop(0, hexToRgba(bodyColor, isRainbow ? 0.34 : 0.24));
      auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(rig.hip.x, rig.hip.y - 12, auraR, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Clean dotted linear aim trajectory arc (exact joystick angle, zero auto-aim!).
    const hasRanged = WEAPON_META[player.weaponId]?.hasRangedAim ?? false;
    if (state.settings.showAimArc && player.aiming && hasRanged) {
      this.drawAimArc(ctx, emissiveCtx, player, bodyColor, isDomain);
    }

    // 3. Flowing scarf ribbon only during Domain Expansion or UNO Rainbow (keeps normal stickmen ultra-clean).
    if (isDomain || isRainbow) {
      this.drawScarf(ctx, emissiveCtx, player, bodyColor, rim, isRainbow, time);
    }

    // 4. Jump-hold charge arc right under feet when holding UP (~0.85s charge feel).
    const jumpCharge = player.input.jumpHoldProgress ?? 0;
    if (jumpCharge > 0.08) {
      this.drawJumpChargeArc(ctx, player, jumpCharge, bodyColor);
    }

    // 5. Time-slow ring under feet if slowed.
    if (player.status.slowedByTime) {
      ctx.save();
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 4.2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.ellipse(player.x, player.y + player.height * 0.45, 26, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#2de64b';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 6. Bold Classic Supreme Duelist Stickman: thick crisp BLACK outline + SOLID vibrant player-color fill!
    ctx.save();
    const pivotX = rig.hip.x;
    const pivotY = rig.hip.y;
    ctx.translate(pivotX, pivotY);
    ctx.scale(rig.squashX || 1, rig.squashY || 1);
    ctx.translate(-pivotX, -pivotY);

    const torsoOut = 12.5;
    const torsoFill = 7.5;
    const limbOut = 10.0;
    const limbFill = 5.5;

    // Back leg
    drawCapsule(ctx, rig.hip, rig.kneeL, limbOut, OUTLINE);
    drawCapsule(ctx, rig.kneeL, rig.footL, limbOut, OUTLINE);
    drawCapsule(ctx, rig.hip, rig.kneeL, limbFill, bodyColor);
    drawCapsule(ctx, rig.kneeL, rig.footL, limbFill, bodyColor);

    // Back arm
    drawCapsule(ctx, rig.shoulder, rig.elbowL, limbOut, OUTLINE);
    drawCapsule(ctx, rig.elbowL, rig.handL, limbOut, OUTLINE);
    drawCapsule(ctx, rig.shoulder, rig.elbowL, limbFill, bodyColor);
    drawCapsule(ctx, rig.elbowL, rig.handL, limbFill, bodyColor);

    // Torso
    drawCapsule(ctx, rig.hip, rig.shoulder, torsoOut, OUTLINE);
    drawCapsule(ctx, rig.hip, rig.shoulder, torsoFill, bodyColor);

    if (player.status.kineticCharge > 0.5) {
      const kcAlpha = Math.min(1, player.status.kineticCharge / 30);
      drawCapsule(ctx, rig.hip, rig.shoulder, 3.4, hexToRgba('#b84dff', kcAlpha));
    }

    // Front leg
    drawCapsule(ctx, rig.hip, rig.kneeR, limbOut, OUTLINE);
    drawCapsule(ctx, rig.kneeR, rig.footR, limbOut, OUTLINE);
    drawCapsule(ctx, rig.hip, rig.kneeR, limbFill, bodyColor);
    drawCapsule(ctx, rig.kneeR, rig.footR, limbFill, bodyColor);

    // Front weapon arm
    drawCapsule(ctx, rig.shoulder, rig.elbowR, limbOut, OUTLINE);
    drawCapsule(ctx, rig.elbowR, rig.handR, limbOut, OUTLINE);
    drawCapsule(ctx, rig.shoulder, rig.elbowR, limbFill, bodyColor);
    drawCapsule(ctx, rig.elbowR, rig.handR, limbFill, bodyColor);

    // Head: solid vibrant player-color circle with crisp 3px black outline!
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.arc(rig.head.x, rig.head.y, 11.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Head accessory (only drawn if player picked one, crisp black outline).
    this.drawAccessory(ctx, player, bodyColor, time, false);

    ctx.restore();

    // Emissive pass kept very subtle in normal play (stronger on hit flash, rainbow, or Domain Expansion).
    if (emissiveCtx && (flashing || isRainbow || isDomain)) {
      emissiveCtx.save();
      emissiveCtx.translate(pivotX, pivotY);
      emissiveCtx.scale(rig.squashX || 1, rig.squashY || 1);
      emissiveCtx.translate(-pivotX, -pivotY);
      emissiveCtx.globalAlpha = flashing ? 0.85 : isRainbow ? 0.52 : 0.34;

      drawCapsule(emissiveCtx, rig.hip, rig.kneeL, limbFill + 2, bodyColor);
      drawCapsule(emissiveCtx, rig.kneeL, rig.footL, limbFill + 2, bodyColor);
      drawCapsule(emissiveCtx, rig.shoulder, rig.elbowL, limbFill + 2, bodyColor);
      drawCapsule(emissiveCtx, rig.elbowL, rig.handL, limbFill + 2, bodyColor);
      drawCapsule(emissiveCtx, rig.hip, rig.shoulder, torsoFill + 2.5, bodyColor);
      drawCapsule(emissiveCtx, rig.hip, rig.kneeR, limbFill + 2, bodyColor);
      drawCapsule(emissiveCtx, rig.kneeR, rig.footR, limbFill + 2, bodyColor);
      drawCapsule(emissiveCtx, rig.shoulder, rig.elbowR, limbFill + 2, bodyColor);
      drawCapsule(emissiveCtx, rig.elbowR, rig.handR, limbFill + 2, bodyColor);
      emissiveCtx.fillStyle = bodyColor;
      emissiveCtx.beginPath();
      emissiveCtx.arc(rig.head.x, rig.head.y, 12, 0, Math.PI * 2);
      emissiveCtx.fill();
      this.drawAccessory(emissiveCtx, player, bodyColor, time, true);
      emissiveCtx.restore();
    }

    // 7. Equipped weapon rendering (peer contract!).
    renderWeapon(ctx, player, time, false);
    if (emissiveCtx) {
      renderWeapon(emissiveCtx, player, time, true);
    }

    // 8. UNO Deck floating active card aura pip near hand.
    if (player.weaponId === 'uno_deck') {
      this.drawUnoCardPip(ctx, emissiveCtx, player, time, isRainbow);
    }

    // 9. Status effect VFX (glue, frost, burn, reverse, pin, bubble).
    this.drawStatusVfx(ctx, emissiveCtx, player, time);

    // 10. Crisp classic Supreme Duelist HP bar + bold white outlined numeric HP directly above head.
    this.drawPlayerTag(ctx, emissiveCtx, player, bodyColor, time);
  }

  private drawJumpChargeArc(
    ctx: CanvasRenderingContext2D,
    player: PlayerState,
    charge: number,
    bodyColor: string,
  ): void {
    const k = Math.max(0, Math.min(1, charge));
    const cx = player.x;
    const cy = player.y + player.height * 0.44;
    const rx = 24;
    const ry = 7.5;
    const startAngle = Math.PI * 0.1;
    const span = Math.PI * 0.8;
    const full = k >= 0.96;

    ctx.save();
    // Crisp dark backing arc.
    ctx.strokeStyle = 'rgba(13, 17, 23, 0.72)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, startAngle, startAngle + span);
    ctx.stroke();

    // Vibrant charge fill arc.
    ctx.strokeStyle = full ? '#ffe600' : bodyColor;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, startAngle, startAngle + span * k);
    ctx.stroke();

    // Tiny vertical upward chevron pop when fully charged.
    if (full) {
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx - 7, cy - 2);
      ctx.lineTo(cx, cy - 9);
      ctx.lineTo(cx + 7, cy - 2);
      ctx.stroke();
      ctx.strokeStyle = '#ffe600';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawAimArc(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    player: PlayerState,
    bodyColor: string,
    isDomain: boolean,
  ): void {
    const startX = player.rig.weaponTip.x || player.x;
    const startY = player.rig.weaponTip.y || player.y - 10;
    const cos = Math.cos(player.aimAngle);
    const sin = Math.sin(player.aimAngle);
    const dots = 9;
    const spacing = 26;

    ctx.save();
    for (let i = 1; i <= dots; i += 1) {
      const dist = i * spacing;
      const dx = startX + cos * dist;
      const dy = startY + sin * dist;
      const fade = (1 - i / (dots + 1)) * 0.9;
      const r = 3.8 - (i / dots) * 1.4;
      ctx.globalAlpha = fade;
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      if (emissiveCtx && isDomain && i <= 6) {
        emissiveCtx.fillStyle = hexToRgba(bodyColor, fade * 0.45);
        emissiveCtx.beginPath();
        emissiveCtx.arc(dx, dy, r * 1.5, 0, Math.PI * 2);
        emissiveCtx.fill();
      }
    }
    ctx.restore();
  }

  private drawScarf(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    player: PlayerState,
    bodyColor: string,
    rim: string,
    isRainbow: boolean,
    time: number,
  ): void {
    const nodes = player.rig.scarfNodes;
    if (!nodes || nodes.length < 2) return;

    const drawRibbon = (target: CanvasRenderingContext2D, emissive: boolean) => {
      target.save();
      target.lineCap = 'round';
      target.lineJoin = 'round';
      for (let i = 0; i < nodes.length - 1; i += 1) {
        const a = nodes[i];
        const b = nodes[i + 1];
        const t = i / (nodes.length - 1);
        const w = 7.0 * (1 - t * 0.72) + (emissive ? 2 : 0);
        const segColor = isRainbow
          ? hslToHex((time * 260 + i * 52) % 360, 0.95, 0.62)
          : i === nodes.length - 2
            ? rim
            : bodyColor;

        if (!emissive) {
          target.strokeStyle = OUTLINE;
          target.lineWidth = w + 3.2;
          target.beginPath();
          target.moveTo(a.x, a.y);
          target.lineTo(b.x, b.y);
          target.stroke();
        }
        target.strokeStyle = hexToRgba(segColor, emissive ? 0.48 * (1 - t * 0.45) : 0.95);
        target.lineWidth = w;
        target.beginPath();
        target.moveTo(a.x, a.y);
        target.lineTo(b.x, b.y);
        target.stroke();
      }
      target.restore();
    };

    drawRibbon(ctx, false);
    if (emissiveCtx) drawRibbon(emissiveCtx, true);
  }

  private drawAccessory(
    ctx: CanvasRenderingContext2D,
    player: PlayerState,
    bodyColor: string,
    time: number,
    emissive: boolean,
  ): void {
    const acc = player.accessory;
    if (acc === 'none') return;
    const hx = player.rig.head.x;
    const hy = player.rig.head.y;
    const f = player.facing;

    ctx.save();
    ctx.strokeStyle = emissive ? bodyColor : OUTLINE;
    ctx.fillStyle = bodyColor;
    ctx.lineWidth = emissive ? 2.4 : 2.6;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    switch (acc) {
      case 'spirit_ears': {
        for (const scale of [1, 0.76]) {
          ctx.beginPath();
          ctx.moveTo(hx - f * 2 * scale, hy - 8);
          ctx.quadraticCurveTo(
            hx - f * 12 * scale,
            hy - 19,
            hx - f * 23 * scale,
            hy - 14 - (scale === 1 ? 3 : 0),
          );
          ctx.quadraticCurveTo(hx - f * 10 * scale, hy - 9, hx - f * 5 * scale, hy - 5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        break;
      }

      case 'halo': {
        const hover = Math.sin(time * 4 + player.id) * 1.8;
        if (!emissive) {
          ctx.strokeStyle = OUTLINE;
          ctx.lineWidth = 5.4;
          ctx.beginPath();
          ctx.ellipse(hx, hy - 20 + hover, 11.5, 3.6, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.strokeStyle = '#ffe600';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.ellipse(hx, hy - 20 + hover, 11.5, 3.6, 0, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      case 'crown': {
        ctx.fillStyle = '#ffe13b';
        ctx.strokeStyle = emissive ? '#ffe13b' : OUTLINE;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(hx - 9, hy - 9);
        ctx.lineTo(hx - 11, hy - 19);
        ctx.lineTo(hx - 4, hy - 14);
        ctx.lineTo(hx, hy - 22);
        ctx.lineTo(hx + 4, hy - 14);
        ctx.lineTo(hx + 11, hy - 19);
        ctx.lineTo(hx + 9, hy - 9);
        ctx.closePath();
        ctx.fill();
        if (!emissive) ctx.stroke();
        break;
      }

      case 'horns': {
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(hx + side * 6, hy - 8);
          ctx.quadraticCurveTo(hx + side * 14, hy - 16, hx + side * 10, hy - 24);
          if (!emissive) {
            ctx.strokeStyle = OUTLINE;
            ctx.lineWidth = 6.2;
            ctx.stroke();
          }
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.8;
          ctx.stroke();
        }
        break;
      }

      case 'leaf_crest': {
        ctx.fillStyle = '#2de64b';
        ctx.strokeStyle = emissive ? '#2de64b' : OUTLINE;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(hx, hy - 11);
        ctx.quadraticCurveTo(hx - f * 10, hy - 21, hx - f * 4, hy - 26);
        ctx.quadraticCurveTo(hx + f * 3, hy - 19, hx, hy - 11);
        ctx.fill();
        if (!emissive) ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(hx + f * 1, hy - 11);
        ctx.quadraticCurveTo(hx + f * 11, hy - 16, hx + f * 12, hy - 21);
        ctx.quadraticCurveTo(hx + f * 5, hy - 15, hx + f * 1, hy - 11);
        ctx.fill();
        if (!emissive) ctx.stroke();
        break;
      }
    }

    ctx.restore();
  }

  private drawUnoCardPip(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    player: PlayerState,
    time: number,
    isRainbow: boolean,
  ): void {
    const hoverX = player.rig.handR.x + player.facing * 12;
    const hoverY = player.rig.handR.y - 12 + Math.sin(time * 5 + player.id) * 2.5;
    const hex = isRainbow
      ? hslToHex((time * 280) % 360, 0.96, 0.58)
      : UNO_COLOR_MAP[player.status.unoColor]?.hex ?? '#38e878';

    ctx.save();
    ctx.translate(hoverX, hoverY);
    ctx.rotate(player.facing * 0.28 + Math.sin(time * 3.5) * 0.12);
    ctx.fillStyle = hex;
    ctx.beginPath();
    ctx.roundRect(-6.5, -9, 13, 18, 2.5);
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 3.8, 5.2, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (emissiveCtx) {
      emissiveCtx.save();
      emissiveCtx.fillStyle = hexToRgba(hex, 0.55);
      emissiveCtx.beginPath();
      emissiveCtx.arc(hoverX, hoverY, 11, 0, Math.PI * 2);
      emissiveCtx.fill();
      emissiveCtx.restore();
    }
  }

  private drawStatusVfx(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    player: PlayerState,
    time: number,
  ): void {
    const st = player.status;
    const cx = player.x;
    const cy = player.y;

    // Green UNO Glue web on legs.
    if (st.gluedTimer > 0) {
      ctx.save();
      const fy = player.y + player.height * 0.42;
      ctx.fillStyle = 'rgba(45, 230, 75, 0.58)';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(cx, fy, 22, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#2de64b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 12, fy);
      ctx.lineTo(player.rig.kneeL.x, player.rig.kneeL.y);
      ctx.moveTo(cx + 12, fy);
      ctx.lineTo(player.rig.kneeR.x, player.rig.kneeR.y);
      ctx.stroke();
      ctx.restore();
    }

    // Blue UNO Frost crystal cage.
    if (st.frozenTimer > 0) {
      ctx.save();
      ctx.translate(cx, cy - 2);
      ctx.fillStyle = 'rgba(130, 225, 255, 0.42)';
      ctx.strokeStyle = '#144466';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, -40);
      ctx.lineTo(22, -16);
      ctx.lineTo(18, 30);
      ctx.lineTo(0, 34);
      ctx.lineTo(-18, 30);
      ctx.lineTo(-22, -16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -39);
      ctx.lineTo(2, 32);
      ctx.moveTo(-20, -16);
      ctx.lineTo(2, -4);
      ctx.lineTo(20, -16);
      ctx.stroke();
      if (emissiveCtx) {
        emissiveCtx.strokeStyle = 'rgba(92, 222, 255, 0.45)';
        emissiveCtx.lineWidth = 3;
        emissiveCtx.strokeRect(cx - 18, cy - 32, 36, 60);
      }
      ctx.restore();
    }

    // Red UNO / Burn rising flame embers.
    if (st.burnTimer > 0) {
      ctx.save();
      for (let i = 0; i < 4; i += 1) {
        const phase = (time * 5 + i * 1.4) % 1;
        const fx = cx + Math.sin(time * 9 + i * 2.1) * 14;
        const fy = cy + 16 - phase * 48;
        const r = (1 - phase) * 7 + 2;
        ctx.fillStyle = hexToRgba(i % 2 === 0 ? '#ff4e1a' : '#ffe03b', (1 - phase) * 0.92);
        ctx.strokeStyle = hexToRgba('#1a0a06', (1 - phase) * 0.7);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(fx, fy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Yellow UNO Reverse spinning double arrows above head.
    if (st.reversedTimer > 0) {
      const rx = player.rig.head.x;
      const ry = player.rig.head.y - 28;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(time * 4.5);
      ctx.lineCap = 'round';
      for (const pass of [0, 1]) {
        ctx.strokeStyle = pass === 0 ? OUTLINE : '#ffe600';
        ctx.lineWidth = pass === 0 ? 5.2 : 2.8;
        ctx.beginPath();
        ctx.arc(0, 0, 9.5, 0.2, Math.PI - 0.35);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 9.5, Math.PI + 0.2, Math.PI * 2 - 0.35);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffe600';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(9.5, 1.5);
      ctx.lineTo(13.5, -4);
      ctx.lineTo(5.5, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-9.5, -1.5);
      ctx.lineTo(-13.5, 4);
      ctx.lineTo(-5.5, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Mjolnir Worthy Judgment pinned runes.
    if (st.pinnedTimer > 0) {
      const py = player.y + player.height * 0.42;
      ctx.save();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(cx, py, 24, 6.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#ffe03b';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.strokeStyle = '#00b7ff';
      ctx.beginPath();
      ctx.moveTo(cx - 18, py - 12);
      ctx.lineTo(cx + 18, py + 2);
      ctx.moveTo(cx + 18, py - 12);
      ctx.lineTo(cx - 18, py + 2);
      ctx.stroke();
      ctx.restore();
    }

    // Vortex Watergun iridescent capture bubble dome.
    if (st.bubbledTimer > 0) {
      const br = 36 + Math.sin(time * 6) * 2;
      ctx.save();
      const bg = ctx.createRadialGradient(cx - 10, cy - 14, 4, cx, cy, br);
      bg.addColorStop(0, 'rgba(255, 255, 255, 0.2)');
      bg.addColorStop(0.75, 'rgba(110, 224, 255, 0.3)');
      bg.addColorStop(1, 'rgba(165, 130, 255, 0.56)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(cx, cy - 4, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.92)';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(cx, cy - 4, br * 0.78, Math.PI * 1.12, Math.PI * 1.48);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawPlayerTag(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    player: PlayerState,
    bodyColor: string,
    time: number,
  ): void {
    const tagX = player.rig.head.x;
    const tagY = player.rig.head.y - (player.status.reversedTimer > 0 ? 52 : 34);
    const barW = 48;
    const barH = 7;
    const hpFrac = Math.max(0, Math.min(1, player.hp / Math.max(1, player.maxHp)));
    const domainReady = player.domainCharge >= 100;
    const hpText = `${Math.max(0, Math.ceil(player.hp))}`;

    ctx.save();

    // Classic Supreme Duelist Domain-Ready gold crown/ring pulsing above numeric HP.
    if (domainReady) {
      const pulse = 0.72 + 0.28 * Math.sin(time * 7 + player.id);
      const cy = tagY - 22;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(tagX, cy, 5 + pulse * 1.1, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#ffe13b';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = '#fff5a6';
      ctx.beginPath();
      ctx.arc(tagX, cy, 2.1, 0, Math.PI * 2);
      ctx.fill();

      if (emissiveCtx) {
        emissiveCtx.fillStyle = hexToRgba('#ffd85c', 0.6 * pulse);
        emissiveCtx.beginPath();
        emissiveCtx.arc(tagX, cy, 9, 0, Math.PI * 2);
        emissiveCtx.fill();
      }
    }

    // Bold white numeric HP with crisp 3px dark stroke outline (NO dark pill box!)
    ctx.font = '800 13px "Fredoka", "Nunito", "Inter", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 3.2;
    ctx.strokeText(hpText, tagX, tagY - 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(hpText, tagX, tagY - 2);

    // Subtle tiny colored player-identity dot to left of HP number for instant 4P readability.
    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 1.6;
    const textHalf = Math.max(9, ctx.measureText(hpText).width * 0.5);
    ctx.beginPath();
    ctx.arc(tagX - textHalf - 7, tagY - 8.5, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Classic horizontal green/yellow/red HP bar with crisp 2px #111111 outline.
    const barX = tagX - barW * 0.5;
    ctx.fillStyle = '#1e242b';
    ctx.fillRect(barX, tagY, barW, barH);

    const fillHex = hpFrac > 0.55 ? '#2de64b' : hpFrac > 0.28 ? '#ffe600' : '#ff3b4e';
    if (hpFrac > 0.01) {
      ctx.fillStyle = fillHex;
      ctx.fillRect(barX, tagY, barW * hpFrac, barH);
    }

    ctx.strokeStyle = domainReady ? '#ffe13b' : '#111111';
    ctx.lineWidth = 2;
    ctx.strokeRect(barX, tagY, barW, barH);

    ctx.restore();
  }
}

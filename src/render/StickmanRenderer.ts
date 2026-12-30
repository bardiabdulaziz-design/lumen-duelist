import { UNO_COLOR_MAP } from '../constants';
import type { GameState, PlayerState, Vec2 } from '../types';
import { renderWeapon } from '../weapons/weaponRenderer';
import { WEAPON_META } from '../weapons/weaponRegistry';
import { hexToRgba, hslToHex } from './colorScripts';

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
    const isRainbow = player.status.unoMode === 'rainbow';
    const rainbowHex = hslToHex((time * 240 + player.id * 90) % 360, 0.96, 0.7);
    const rim = isRainbow ? rainbowHex : player.rimColor || player.color;
    const spirit = isRainbow ? hslToHex((time * 240 + 110) % 360, 0.95, 0.62) : player.color;
    const flashing = player.hitFlashTimer > 0;
    const coreColor = flashing ? '#f4feff' : '#071019';

    // 1. Subtle luminous ambient aura behind stickman.
    const auraR = player.domainCharge >= 100 || isRainbow ? 48 : 34;
    const auraGrad = ctx.createRadialGradient(rig.hip.x, rig.hip.y - 12, 2, rig.hip.x, rig.hip.y - 12, auraR);
    auraGrad.addColorStop(0, hexToRgba(spirit, player.domainCharge >= 100 ? 0.34 : 0.18));
    auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(rig.hip.x, rig.hip.y - 12, auraR, 0, Math.PI * 2);
    ctx.fill();

    // 2. Subtle dotted linear aim trajectory arc (exact joystick angle, zero auto-aim!).
    const hasRanged = WEAPON_META[player.weaponId]?.hasRangedAim ?? false;
    if (state.settings.showAimArc && player.aiming && hasRanged) {
      this.drawAimArc(ctx, emissiveCtx, player, rim);
    }

    // 3. Flowing 5-node Verlet spirit scarf ribbon behind body.
    this.drawScarf(ctx, emissiveCtx, player, spirit, rim, isRainbow, time);

    // 4. Time-slow ring under feet if slowed.
    if (player.status.slowedByTime) {
      ctx.save();
      ctx.strokeStyle = hexToRgba('#32e875', 0.78);
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.ellipse(player.x, player.y + player.height * 0.45, 26, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 5. IK Silhouette body (outer vivid rim + inner dark-velvet core) with subtle squash-and-stretch.
    const drawLimbs = (target: CanvasRenderingContext2D, emissive: boolean) => {
      target.save();
      const pivotX = rig.hip.x;
      const pivotY = rig.hip.y;
      target.translate(pivotX, pivotY);
      target.scale(rig.squashX || 1, rig.squashY || 1);
      target.translate(-pivotX, -pivotY);

      const rimW = emissive ? 4.4 : 3.2;
      const limbBase = 6.2;
      const legBase = 6.8;

      if (emissive) {
        target.globalAlpha = flashing ? 0.95 : 0.62;
        drawCapsule(target, rig.hip, rig.kneeL, legBase + rimW * 0.7, spirit);
        drawCapsule(target, rig.kneeL, rig.footL, legBase * 0.8 + rimW * 0.7, spirit);
        drawCapsule(target, rig.shoulder, rig.elbowL, limbBase * 0.88 + rimW * 0.6, spirit);
        drawCapsule(target, rig.elbowL, rig.handL, limbBase * 0.72 + rimW * 0.6, spirit);

        drawCapsule(target, rig.hip, rig.shoulder, 9.6 + rimW * 0.7, rim);
        drawCapsule(target, rig.hip, rig.kneeR, legBase + rimW * 0.7, rim);
        drawCapsule(target, rig.kneeR, rig.footR, legBase * 0.8 + rimW * 0.7, rim);
        drawCapsule(target, rig.shoulder, rig.elbowR, limbBase * 0.9 + rimW * 0.6, rim);
        drawCapsule(target, rig.elbowR, rig.handR, limbBase * 0.76 + rimW * 0.6, rim);

        target.fillStyle = rim;
        target.beginPath();
        target.arc(rig.head.x, rig.head.y, 11.4, 0, Math.PI * 2);
        target.fill();
      } else {
        // Back leg & arm slightly dimmed for readable depth.
        const backRim = hexToRgba(spirit, 0.74);
        drawCapsule(target, rig.hip, rig.kneeL, legBase + rimW, backRim);
        drawCapsule(target, rig.kneeL, rig.footL, legBase * 0.78 + rimW, backRim);
        drawCapsule(target, rig.hip, rig.kneeL, legBase, coreColor);
        drawCapsule(target, rig.kneeL, rig.footL, legBase * 0.78, coreColor);

        drawCapsule(target, rig.shoulder, rig.elbowL, limbBase * 0.86 + rimW, backRim);
        drawCapsule(target, rig.elbowL, rig.handL, limbBase * 0.72 + rimW, backRim);
        drawCapsule(target, rig.shoulder, rig.elbowL, limbBase * 0.86, coreColor);
        drawCapsule(target, rig.elbowL, rig.handL, limbBase * 0.72, coreColor);

        // Torso with kinetic energy vein overlay when Black Panther kineticCharge > 0.
        drawCapsule(target, rig.hip, rig.shoulder, 9.4 + rimW + 0.6, rim);
        drawCapsule(target, rig.hip, rig.shoulder, 9.4, coreColor);

        if (player.status.kineticCharge > 0.5) {
          const kcAlpha = Math.min(1, player.status.kineticCharge / 30);
          drawCapsule(target, rig.hip, rig.shoulder, 3.6, hexToRgba('#c26bff', kcAlpha));
        }

        // Front leg & weapon arm.
        drawCapsule(target, rig.hip, rig.kneeR, legBase + rimW, rim);
        drawCapsule(target, rig.kneeR, rig.footR, legBase * 0.78 + rimW, rim);
        drawCapsule(target, rig.hip, rig.kneeR, legBase, coreColor);
        drawCapsule(target, rig.kneeR, rig.footR, legBase * 0.78, coreColor);

        drawCapsule(target, rig.shoulder, rig.elbowR, limbBase * 0.88 + rimW, rim);
        drawCapsule(target, rig.elbowR, rig.handR, limbBase * 0.76 + rimW, rim);
        drawCapsule(target, rig.shoulder, rig.elbowR, limbBase * 0.88, coreColor);
        drawCapsule(target, rig.elbowR, rig.handR, limbBase * 0.76, coreColor);

        // Head velvet core + crisp luminous rim ring.
        target.fillStyle = coreColor;
        target.beginPath();
        target.arc(rig.head.x, rig.head.y, 10.2, 0, Math.PI * 2);
        target.fill();
        target.strokeStyle = rim;
        target.lineWidth = 2.6;
        target.stroke();

        // Expressive glowing Ori spirit eyes oriented by facing direction.
        const eyeX = rig.head.x + player.facing * 4.2;
        const eyeY = rig.head.y - 1.2;
        target.fillStyle = '#ffffff';
        target.beginPath();
        target.ellipse(eyeX, eyeY, 2.2, 2.7, player.facing * 0.14, 0, Math.PI * 2);
        target.fill();
        target.fillStyle = spirit;
        target.beginPath();
        target.ellipse(eyeX - player.facing * 4.2, eyeY + 0.5, 1.3, 2.1, player.facing * 0.1, 0, Math.PI * 2);
        target.fill();
      }

      // Spirit head accessory.
      this.drawAccessory(target, player, rim, spirit, time, emissive);

      target.restore();
    };

    drawLimbs(ctx, false);
    if (emissiveCtx) {
      drawLimbs(emissiveCtx, true);
    }

    // 6. Equipped weapon rendering (peer contract!).
    renderWeapon(ctx, player, time, false);
    if (emissiveCtx) {
      renderWeapon(emissiveCtx, player, time, true);
    }

    // 7. UNO Deck floating active card aura pip near hand.
    if (player.weaponId === 'uno_deck') {
      this.drawUnoCardPip(ctx, emissiveCtx, player, time, isRainbow);
    }

    // 8. Status effect VFX (glue, frost, burn, reverse, pin, bubble, kinetic).
    this.drawStatusVfx(ctx, emissiveCtx, player, time);

    // 9. Crisp floating HP pill, numeric HP, P1..P4 tag, and Domain-Ready halo.
    this.drawPlayerTag(ctx, emissiveCtx, player, rim, time);
  }

  private drawAimArc(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    player: PlayerState,
    rim: string,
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
      const fade = (1 - i / (dots + 1)) * 0.72;
      const r = 3.2 - (i / dots) * 1.4;
      ctx.fillStyle = hexToRgba(rim, fade);
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fill();
      if (emissiveCtx && i <= 6) {
        emissiveCtx.fillStyle = hexToRgba(rim, fade * 0.55);
        emissiveCtx.beginPath();
        emissiveCtx.arc(dx, dy, r * 1.6, 0, Math.PI * 2);
        emissiveCtx.fill();
      }
    }
    ctx.restore();
  }

  private drawScarf(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    player: PlayerState,
    spirit: string,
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
        const w = (7.4 * (1 - t * 0.78)) + (emissive ? 2.2 : 0);
        const segColor = isRainbow
          ? hslToHex((time * 260 + i * 52) % 360, 0.95, emissive ? 0.65 : 0.72)
          : i === nodes.length - 2
            ? rim
            : spirit;

        target.strokeStyle = hexToRgba(segColor, emissive ? 0.55 * (1 - t * 0.45) : 0.92 * (1 - t * 0.35));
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
    rim: string,
    spirit: string,
    time: number,
    emissive: boolean,
  ): void {
    const acc = player.accessory;
    if (acc === 'none') return;
    const hx = player.rig.head.x;
    const hy = player.rig.head.y;
    const f = player.facing;

    ctx.save();
    ctx.strokeStyle = rim;
    ctx.fillStyle = emissive ? spirit : '#071019';
    ctx.lineWidth = emissive ? 2.8 : 2.1;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    switch (acc) {
      case 'spirit_ears': {
        // Ori-inspired graceful swept twin spirit ears.
        for (const scale of [1, 0.76]) {
          ctx.beginPath();
          ctx.moveTo(hx - f * 2 * scale, hy - 8);
          ctx.quadraticCurveTo(hx - f * 12 * scale, hy - 18, hx - f * 22 * scale, hy - 14 - (scale === 1 ? 3 : 0));
          ctx.quadraticCurveTo(hx - f * 10 * scale, hy - 9, hx - f * 5 * scale, hy - 5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        break;
      }

      case 'halo': {
        const hover = Math.sin(time * 4 + player.id) * 1.8;
        ctx.strokeStyle = emissive ? spirit : '#fff3b0';
        ctx.lineWidth = emissive ? 3.5 : 2.4;
        ctx.beginPath();
        ctx.ellipse(hx, hy - 19 + hover, 11.5, 3.6, 0, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      case 'crown': {
        ctx.fillStyle = emissive ? '#ffd95e' : '#ffe173';
        ctx.strokeStyle = '#fff5c2';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(hx - 9, hy - 8);
        ctx.lineTo(hx - 10, hy - 17);
        ctx.lineTo(hx - 4, hy - 13);
        ctx.lineTo(hx, hy - 20);
        ctx.lineTo(hx + 4, hy - 13);
        ctx.lineTo(hx + 10, hy - 17);
        ctx.lineTo(hx + 9, hy - 8);
        ctx.closePath();
        ctx.fill();
        if (!emissive) ctx.stroke();
        break;
      }

      case 'horns': {
        ctx.strokeStyle = rim;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(hx + side * 6, hy - 7);
          ctx.quadraticCurveTo(hx + side * 14, hy - 15, hx + side * 10, hy - 23);
          ctx.stroke();
        }
        break;
      }

      case 'leaf_crest': {
        ctx.fillStyle = emissive ? '#5cffb0' : '#3df59b';
        ctx.strokeStyle = '#c4ffe2';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(hx, hy - 10);
        ctx.quadraticCurveTo(hx - f * 10, hy - 20, hx - f * 4, hy - 25);
        ctx.quadraticCurveTo(hx + f * 3, hy - 18, hx, hy - 10);
        ctx.fill();
        if (!emissive) ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(hx + f * 1, hy - 10);
        ctx.quadraticCurveTo(hx + f * 11, hy - 15, hx + f * 12, hy - 20);
        ctx.quadraticCurveTo(hx + f * 5, hy - 14, hx + f * 1, hy - 10);
        ctx.fill();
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
      ? hslToHex((time * 280) % 360, 0.96, 0.65)
      : UNO_COLOR_MAP[player.status.unoColor]?.hex ?? '#38e878';

    ctx.save();
    ctx.translate(hoverX, hoverY);
    ctx.rotate(player.facing * 0.28 + Math.sin(time * 3.5) * 0.12);
    ctx.fillStyle = hex;
    ctx.beginPath();
    ctx.roundRect(-6, -8.5, 12, 17, 2.5);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 3.8, 5.2, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (emissiveCtx) {
      emissiveCtx.save();
      emissiveCtx.fillStyle = hexToRgba(hex, 0.78);
      emissiveCtx.beginPath();
      emissiveCtx.arc(hoverX, hoverY, 12, 0, Math.PI * 2);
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
      ctx.strokeStyle = '#48ff94';
      ctx.fillStyle = 'rgba(32, 212, 108, 0.36)';
      ctx.lineWidth = 2.6;
      const fy = player.y + player.height * 0.42;
      ctx.beginPath();
      ctx.ellipse(cx, fy, 22, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 12, fy);
      ctx.lineTo(player.rig.kneeL.x, player.rig.kneeL.y);
      ctx.moveTo(cx + 12, fy);
      ctx.lineTo(player.rig.kneeR.x, player.rig.kneeR.y);
      ctx.stroke();
      if (emissiveCtx) {
        emissiveCtx.fillStyle = 'rgba(56, 232, 120, 0.4)';
        emissiveCtx.beginPath();
        emissiveCtx.ellipse(cx, fy, 24, 9, 0, 0, Math.PI * 2);
        emissiveCtx.fill();
      }
      ctx.restore();
    }

    // Blue UNO Frost crystal cage.
    if (st.frozenTimer > 0) {
      ctx.save();
      ctx.translate(cx, cy - 2);
      ctx.fillStyle = 'rgba(98, 215, 255, 0.32)';
      ctx.strokeStyle = '#c8f6ff';
      ctx.lineWidth = 2.2;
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
      // Facet ridge lines.
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, -40);
      ctx.lineTo(2, 34);
      ctx.moveTo(-22, -16);
      ctx.lineTo(2, -4);
      ctx.lineTo(22, -16);
      ctx.stroke();
      if (emissiveCtx) {
        emissiveCtx.strokeStyle = 'rgba(92, 222, 255, 0.65)';
        emissiveCtx.lineWidth = 3.5;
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
        ctx.fillStyle = hexToRgba(i % 2 === 0 ? '#ff6a2b' : '#ffd84f', (1 - phase) * 0.85);
        ctx.beginPath();
        ctx.arc(fx, fy, r, 0, Math.PI * 2);
        ctx.fill();
        if (emissiveCtx) {
          emissiveCtx.fillStyle = hexToRgba('#ff6a2b', (1 - phase) * 0.65);
          emissiveCtx.beginPath();
          emissiveCtx.arc(fx, fy, r * 1.5, 0, Math.PI * 2);
          emissiveCtx.fill();
        }
      }
      ctx.restore();
    }

    // Yellow UNO Reverse spinning double arrows above head.
    if (st.reversedTimer > 0) {
      const rx = player.rig.head.x;
      const ry = player.rig.head.y - 30;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(time * 4.5);
      ctx.strokeStyle = '#ffd93d';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 9.5, 0.2, Math.PI - 0.35);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 9.5, Math.PI + 0.2, Math.PI * 2 - 0.35);
      ctx.stroke();
      // Arrowheads.
      ctx.fillStyle = '#fff199';
      ctx.beginPath();
      ctx.moveTo(9.5, 1.5);
      ctx.lineTo(13, -3.5);
      ctx.lineTo(6, -3.5);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-9.5, -1.5);
      ctx.lineTo(-13, 3.5);
      ctx.lineTo(-6, 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Mjolnir Worthy Judgment pinned runes.
    if (st.pinnedTimer > 0) {
      const py = player.y + player.height * 0.42;
      ctx.save();
      ctx.strokeStyle = '#ffe078';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(cx, py, 24, 6.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#70d6ff';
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
      bg.addColorStop(0, 'rgba(220, 252, 255, 0.12)');
      bg.addColorStop(0.75, 'rgba(98, 224, 255, 0.22)');
      bg.addColorStop(1, 'rgba(225, 130, 255, 0.58)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(cx, cy - 4, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d4f7ff';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Specular highlight arc.
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2.4;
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
    rim: string,
    time: number,
  ): void {
    const tagX = player.rig.head.x;
    const tagY = player.rig.head.y - (player.status.reversedTimer > 0 ? 54 : 38);
    const barW = 46;
    const barH = 6;
    const hpFrac = Math.max(0, Math.min(1, player.hp / Math.max(1, player.maxHp)));
    const domainReady = player.domainCharge >= 100;

    // Tiny radiant Domain-Ready rune halo pulsing above tag.
    if (domainReady) {
      const pulse = 0.7 + 0.3 * Math.sin(time * 7 + player.id);
      ctx.save();
      ctx.strokeStyle = hexToRgba('#ffe37a', pulse);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(tagX, tagY - 12, 5.5 + pulse * 1.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fff9d6';
      ctx.beginPath();
      ctx.arc(tagX, tagY - 12, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (emissiveCtx) {
        emissiveCtx.fillStyle = hexToRgba('#ffd85c', 0.65 * pulse);
        emissiveCtx.beginPath();
        emissiveCtx.arc(tagX, tagY - 12, 10, 0, Math.PI * 2);
        emissiveCtx.fill();
      }
    }

    ctx.save();
    // Sleek dark-velvet backing pill so label & HP stay crisp over glowing lanterns/moon.
    const pillW = Math.max(barW + 10, 56);
    const pillH = 22;
    const pillX = tagX - pillW * 0.5;
    const pillY = tagY - 15;
    ctx.fillStyle = 'rgba(4, 14, 24, 0.72)';
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH + 2, 6);
    ctx.fill();
    ctx.strokeStyle = domainReady ? hexToRgba('#ffe37a', 0.65) : hexToRgba(rim, 0.28);
    ctx.lineWidth = 1;
    ctx.stroke();

    // P1..P4 micro label + numeric HP above bar.
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = 'rgba(2, 8, 14, 0.92)';
    ctx.fillText(`P${player.id + 1} ${Math.max(0, Math.ceil(player.hp))}`, tagX + 0.8, tagY - 1.5);
    ctx.fillStyle = rim;
    ctx.fillText(`P${player.id + 1} ${Math.max(0, Math.ceil(player.hp))}`, tagX, tagY - 2.5);

    // HP pill track.
    ctx.fillStyle = 'rgba(6, 18, 28, 0.92)';
    ctx.beginPath();
    ctx.roundRect(tagX - barW * 0.5, tagY, barW, barH, 3);
    ctx.fill();

    // Dynamic HP fill color (emerald -> amber -> crimson).
    const fillHex = hpFrac > 0.55 ? '#3ef59f' : hpFrac > 0.28 ? '#ffd257' : '#ff526d';
    if (hpFrac > 0.01) {
      ctx.fillStyle = fillHex;
      ctx.beginPath();
      ctx.roundRect(tagX - barW * 0.5 + 1, tagY + 1, (barW - 2) * hpFrac, barH - 2, 2);
      ctx.fill();
    }

    // Crisp hairline border in player rim color (gold pulse when Domain ready).
    ctx.strokeStyle = domainReady ? '#ffe37a' : hexToRgba(rim, 0.72);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(tagX - barW * 0.5, tagY, barW, barH, 3);
    ctx.stroke();
    ctx.restore();
  }
}

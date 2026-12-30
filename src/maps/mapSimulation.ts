import { WORLD_WIDTH } from '../constants';
import type { GameState } from '../types';

const WHEEL_OMEGA = 0.62;
const BARGE_SPEED = -145;
const BARGE_MIN_X = -220;
const BARGE_LOOP_SPAN = WORLD_WIDTH + 60 - BARGE_MIN_X; // 1880 px exact loop
const CRUMBLE_DURATION = 1.2;
const CRUMBLE_RESPAWN_DURATION = 5.0;

const RAFT_SPRING_K = 28;
const RAFT_DAMPING = 5.4;
const RAFT_TILT_K = 24;
const RAFT_TILT_DAMPING = 4.8;
const RAFT_MAX_OFFSET = 80;
const RAFT_MAX_VEL = 420;
const RAFT_MAX_TILT = 0.36;

export function updateMapSimulation(state: GameState, dt: number): void {
  if (!Number.isFinite(dt) || dt <= 0) return;
  const step = Math.min(dt, 0.05);
  const t = state.time;

  // Advance fluid / hazard wave phases
  for (let i = 0; i < state.hazards.length; i++) {
    const h = state.hazards[i];
    const rate =
      h.type === 'water'
        ? 2.1
        : h.type === 'acid'
          ? 1.35
          : h.type === 'lava'
            ? 1.1
            : 0.8;
    h.wavePhase = (h.wavePhase ?? 0) + step * rate;
  }

  // Update platforms (iterate backwards so expired constructs can be spliced safely)
  for (let i = state.platforms.length - 1; i >= 0; i--) {
    const p = state.platforms[i];

    switch (p.kind) {
      case 'construct': {
        if (p.ttl > 0) {
          p.ttl -= step;
          if (p.ttl <= 0) {
            state.platforms.splice(i, 1);
            continue;
          }
        }
        break;
      }

      case 'raft': {
        const waveSeed = p.x * 0.0085 + i * 1.15;
        const waveTargetY =
          p.buoyancyBaseY +
          Math.sin(t * 1.9 + waveSeed) * 7.5 +
          Math.cos(t * 1.15 + waveSeed * 0.7) * 3.0;

        const dispY = p.y - waveTargetY;
        p.buoyancyVelY += (-RAFT_SPRING_K * dispY - RAFT_DAMPING * p.buoyancyVelY) * step;
        p.buoyancyVelY = Math.max(-RAFT_MAX_VEL, Math.min(RAFT_MAX_VEL, p.buoyancyVelY));
        p.vy = p.buoyancyVelY;
        p.y += p.vy * step;

        const minY = p.buoyancyBaseY - RAFT_MAX_OFFSET;
        const maxY = p.buoyancyBaseY + RAFT_MAX_OFFSET;
        if (p.y < minY) {
          p.y = minY;
          if (p.buoyancyVelY < 0) p.buoyancyVelY = 0;
          p.vy = 0;
        } else if (p.y > maxY) {
          p.y = maxY;
          if (p.buoyancyVelY > 0) p.buoyancyVelY = 0;
          p.vy = 0;
        }

        const waveTargetTilt = Math.sin(t * 1.35 + waveSeed) * 0.035;
        p.tiltVel += (-RAFT_TILT_K * (p.tiltAngle - waveTargetTilt) - RAFT_TILT_DAMPING * p.tiltVel) * step;
        p.tiltAngle += p.tiltVel * step;
        if (p.tiltAngle > RAFT_MAX_TILT) {
          p.tiltAngle = RAFT_MAX_TILT;
          p.tiltVel = Math.min(0, p.tiltVel);
        } else if (p.tiltAngle < -RAFT_MAX_TILT) {
          p.tiltAngle = -RAFT_MAX_TILT;
          p.tiltVel = Math.max(0, p.tiltVel);
        }
        p.angle = p.tiltAngle;
        p.vx = 0;
        break;
      }

      case 'wheel_segment': {
        const theta = p.wheelAngleOffset + t * WHEEL_OMEGA;
        const cx = p.wheelCenterX + Math.cos(theta) * p.wheelRadius;
        const cy = p.wheelCenterY + Math.sin(theta) * p.wheelRadius;
        p.x = cx - p.w * 0.5;
        p.y = cy - p.h * 0.5;
        p.vx = -Math.sin(theta) * WHEEL_OMEGA * p.wheelRadius;
        p.vy = Math.cos(theta) * WHEEL_OMEGA * p.wheelRadius;
        p.angle = theta + Math.PI * 0.5;
        break;
      }

      case 'crumble': {
        if (p.active) {
          if (p.cracked) {
            p.crumbleTimer += step;
            if (p.crumbleTimer >= CRUMBLE_DURATION) {
              p.active = false;
              p.crumbleTimer = CRUMBLE_DURATION;
              p.respawnTimer = CRUMBLE_RESPAWN_DURATION;
              if (state.spawnParticlesCallback) {
                state.spawnParticlesCallback(
                  p.x + p.w * 0.5,
                  p.y + p.h * 0.5,
                  14,
                  'shard',
                  '#b8f4ff',
                  { gravityScale: 0.9, size: 7, alpha: 0.9 }
                );
              }
              state.pendingSounds.push({
                type: 'ice_freeze',
                volume: 0.28,
                pitch: 1.55,
                x: p.x + p.w * 0.5,
              });
            }
          }
        } else {
          p.respawnTimer -= step;
          if (p.respawnTimer <= 0) {
            p.active = true;
            p.cracked = false;
            p.crumbleTimer = 0;
            p.respawnTimer = 0;
            if (state.spawnParticlesCallback) {
              state.spawnParticlesCallback(
                p.x + p.w * 0.5,
                p.y + p.h * 0.5,
                10,
                'glow',
                '#9ef7ff',
                { gravityScale: -0.05, size: 6, alpha: 0.8 }
              );
            }
          }
        }
        break;
      }

      case 'barge': {
        p.vx = BARGE_SPEED;
        p.vy = 0;
        p.x += BARGE_SPEED * step;
        if (p.x < BARGE_MIN_X) {
          p.x += BARGE_LOOP_SPAN;
        }
        break;
      }

      default:
        break;
    }
  }

  // Update dynamic environmental props
  const windFactor = Math.max(0.6, Math.min(2.0, state.windMultiplier));
  for (let i = 0; i < state.props.length; i++) {
    const prop = state.props[i];
    if (prop.kind === 'lantern') {
      const phase = prop.phase ?? i * 1.1;
      prop.angle =
        Math.sin(t * 1.45 + phase) * (0.14 * windFactor) +
        Math.sin(t * 0.65 + phase * 1.9) * 0.05;
    } else if (prop.kind === 'updraft') {
      prop.active = true;
      prop.timer += step;
      if (prop.timer > 1000) prop.timer -= 1000;
    } else if (prop.kind === 'wheel_hub') {
      prop.angle = t * WHEEL_OMEGA;
      prop.timer += step;
    }
  }
}

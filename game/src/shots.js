// Screenshot scenes for ?shot=start|play|end. Each plays the real rules forward from a
// fresh world for a fixed number of steps, steered by an autopilot so the frame
// is what a real game looks like and the same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { RACE_STATE } from './world.js';
import { getRacingLineTarget } from './track.js';
import { createCar, updateCar } from './car.js';
import { vec2, add, sub, mul, len, norm, dot, lerp } from './track.js';

const START_SECONDS = 3;
const PLAY_SECONDS = 18;
const END_SECONDS = 35;
const HORIZON = 0.6;
const SAMPLE = 1 / 30;
const MARGIN = 15;

function timeToHit(car, track, direction, horizon) {
  const forward = { x: Math.cos(car.angle), y: Math.sin(car.angle) };
  const right = { x: -forward.y, y: forward.x };
  const player = car;

  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = player.pos.x + player.vel.x * t + direction * 200 * t;
    const y = player.pos.y + player.vel.y * t;
    // Check track edges
    const tp = { x, y };
    // Simplified: just check if we're going off track
  }
  return Infinity;
}

function autopilot(car, track, horizon) {
  const tp = { dist: 0, lateral: 0 }; // Will be filled by getTrackPosition
  // Get current track position
  let bestDist = Infinity;
  let bestSeg = -1;
  let bestT = 0;
  for (let i = 0; i < track.segments.length; i++) {
    const seg = track.segments[i];
    const a = seg.centerA;
    const b = seg.centerB;
    const ab = sub(b, a);
    const ap = sub(car.pos, a);
    const abLen2 = dot(ab, ab);
    if (abLen2 === 0) continue;
    let t = dot(ap, ab) / abLen2;
    t = Math.max(0, Math.min(1, t));
    const closest = add(a, mul(ab, t));
    const lateral = len(sub(car.pos, closest));
    const dist = seg.dist + t * seg.length;
    if (lateral < bestDist) {
      bestDist = lateral;
      bestSeg = i;
      bestT = t;
    }
  }

  if (bestSeg < 0) return { accel: 1, brake: 0, steer: 0 };

  const target = getRacingLineTarget(track, track.segments[bestSeg].dist + bestT * track.segments[bestSeg].length + 80);
  const toTarget = sub(target.pos, car.pos);
  const targetAngle = Math.atan2(toTarget.y, toTarget.x);

  let angleDiff = targetAngle - car.angle;
  while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
  while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

  // Speed control
  const cornerTarget = getRacingLineTarget(track, track.segments[bestSeg].dist + bestT * track.segments[bestSeg].length + 150);
  const cornerAngle = Math.atan2(cornerTarget.pos.y - car.pos.y, cornerTarget.pos.x - car.pos.x);
  let cornerDiff = cornerAngle - car.angle;
  while (cornerDiff > Math.PI) cornerDiff -= Math.PI * 2;
  while (cornerDiff < -Math.PI) cornerDiff += Math.PI * 2;

  const cornerSharpness = Math.abs(cornerDiff);
  const targetSpeed = 400 * (1 - Math.min(0.5, cornerSharpness * 0.35));

  let accel = 0, brake = 0;
  if (car.speed < targetSpeed - 15) accel = 1;
  else if (car.speed > targetSpeed + 25) brake = 0.6;

  let steer = Math.max(-1, Math.min(1, angleDiff * 2.0));

  return { accel, brake, steer };
}

export function stageShot(name, world) {
  world.reset();

  if (name !== 'play' && name !== 'end') {
    // Start screen: just show the grid
    for (let i = 0; i < START_SECONDS / STEP; i++) world.step(STEP, { accel: 0, brake: 0, steer: 0 });
    return { screen: 'title', best: 0 };
  }

  // Create a temporary player car for autopilot
  const trackDef = world.track;
  const startGrid = { x: -50, y: 0, angle: 0 };
  const startX = FIELD.width / 2 + startGrid.x;
  const startY = FIELD.height / 2 + startGrid.y;
  const tempCar = createCar(startX, startY, startGrid.angle, 'player');

  const limit = name === 'end' ? END_SECONDS : PLAY_SECONDS;
  for (let i = 0; i < limit / STEP; i++) {
    const input = autopilot(tempCar, trackDef, HORIZON);
    updateCar(tempCar, input, trackDef, STEP, true);
    world.player.pos = tempCar.pos;
    world.player.vel = tempCar.vel;
    world.player.angle = tempCar.angle;
    world.player.speed = tempCar.speed;
    world.player.input = input;
    world.player.drifting = tempCar.drifting;
    world.player.driftAngle = tempCar.driftAngle;

    // Also step the world to update opponents
    const events = world.step(STEP, input);
    if (events & 2) break; // EVENT_FINISH
  }

  const over = world.player.lap >= 3;
  return { screen: over ? 'finished' : 'racing', best: 0 };
}
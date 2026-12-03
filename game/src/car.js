// Car physics: player and opponent cars with identical physics, different controllers.
import { CAR, STEP, MAX_FRAME } from './config.js';
import { vec2, add, sub, mul, len, norm, rot, dot, lerp } from './track.js';

/** Create a car with physics state. */
export function createCar(x, y, angle, type = 'player') {
  return {
    pos: { x, y },
    vel: { x: 0, y: 0 },
    angle,
    angularVel: 0,
    speed: 0,
    input: { accel: 0, brake: 0, steer: 0 },
    drifting: false,
    driftAngle: 0,
    boost: 0,
    type,
    // Lap tracking
    lap: 0,
    lapDist: 0,
    lastLapTime: 0,
    bestLapTime: Infinity,
    currentLapStart: 0,
    // Race state
    finished: false,
    finishTime: 0,
    position: 1,
    // Visual
    color: type === 'player' ? '#00d4ff' : '#ff4444',
    name: type === 'player' ? 'Player' : 'Opponent',
  };
}

/** Update car physics for one step. */
export function updateCar(car, input, track, dt, isPlayer = false) {
  // Store input
  car.input.accel = input.accel || 0;
  car.input.brake = input.brake || 0;
  car.input.steer = input.steer || 0;

  // Forward direction
  const forward = { x: Math.cos(car.angle), y: Math.sin(car.angle) };
  const right = { x: -forward.y, y: forward.x };

  // Current speed
  car.speed = len(car.vel);

  // Throttle and brake forces
  let force = 0;
  if (car.input.accel > 0) force += CAR.accel * car.input.accel;
  if (car.input.brake > 0) force -= CAR.brake * car.input.brake;

  // Apply force in forward direction
  const accel = mul(forward, force / CAR.mass);
  car.vel = add(car.vel, mul(accel, dt));

  // Drag
  car.vel = mul(car.vel, Math.pow(CAR.drag, dt * 60));

  // Steering
  let turnRate = CAR.turnRate;
  let grip = CAR.grip;

  // Drift detection
  const lateralVel = dot(car.vel, right);
  const lateralSpeed = Math.abs(lateralVel);
  const forwardSpeed = Math.max(0, dot(car.vel, forward));

  if (lateralSpeed > forwardSpeed * CAR.driftThreshold && forwardSpeed > 50) {
    car.drifting = true;
    turnRate = CAR.driftTurnRate;
    grip = CAR.driftGrip;
    // Drift angle builds up
    const driftDir = lateralVel > 0 ? 1 : -1;
    car.driftAngle = lerp(car.driftAngle, driftDir * 0.4, CAR.recoveryRate * dt);
  } else {
    car.drifting = false;
    car.driftAngle = lerp(car.driftAngle, 0, CAR.recoveryRate * dt);
  }

  // Apply steering
  const steerInput = car.input.steer + car.driftAngle;
  if (Math.abs(steerInput) > 0.01 && car.speed > 10) {
    const turnSpeed = turnRate * (car.speed / CAR.maxSpeed) * steerInput;
    car.angle += turnSpeed * dt;
    car.angularVel = turnSpeed;
  } else {
    car.angularVel = lerp(car.angularVel, 0, 5 * dt);
  }

  // Lateral friction (grip)
  if (Math.abs(lateralVel) > 0.1) {
    const frictionForce = -lateralVel * grip * CAR.mass * 60 * dt;
    const maxFriction = Math.abs(lateralVel) * CAR.mass;
    const appliedFriction = Math.sign(frictionForce) * Math.min(Math.abs(frictionForce), maxFriction);
    car.vel = add(car.vel, mul(right, appliedFriction / CAR.mass));
  }

  // Clamp speed
  if (car.speed > CAR.maxSpeed * 1.1) {
    car.vel = mul(norm(car.vel), CAR.maxSpeed * 1.1);
    car.speed = CAR.maxSpeed * 1.1;
  }

  // Update position
  car.pos = add(car.pos, mul(car.vel, dt));

  // Track collision - push back onto track if way off
  const tp = getTrackPositionLocal(track, car.pos);
  if (Math.abs(tp.lateral) > TRACK_WIDTH / 2 + 20) {
    // Push toward track center
    const center = getTrackCenter(track, tp.dist);
    const toCenter = sub(center, car.pos);
    const dist = len(toCenter);
    if (dist > 0) {
      car.pos = add(car.pos, mul(norm(toCenter), Math.min(dist, 50 * dt)));
      car.vel = mul(car.vel, 0.7); // Lose speed hitting barrier
    }
  }

  // Grass slowdown
  if (Math.abs(tp.lateral) > TRACK_WIDTH / 2 + TRACK_EDGE_WIDTH) {
    car.vel = mul(car.vel, Math.pow(0.92, dt * 60));
  }
}

/** Get track position using local copy of track functions. */
function getTrackPositionLocal(track, worldPos) {
  let bestDist = Infinity;
  let bestSeg = -1;
  let bestT = 0;

  for (let i = 0; i < track.segments.length; i++) {
    const seg = track.segments[i];
    const a = seg.centerA;
    const b = seg.centerB;
    const ab = sub(b, a);
    const ap = sub(worldPos, a);
    const abLen2 = dot(ab, ab);
    if (abLen2 === 0) continue;
    let t = dot(ap, ab) / abLen2;
    t = Math.max(0, Math.min(1, t));
    const closest = add(a, mul(ab, t));
    const lateral = len(sub(worldPos, closest));
    const dist = seg.dist + t * seg.length;
    if (lateral < bestDist) {
      bestDist = lateral;
      bestSeg = i;
      bestT = t;
    }
  }

  if (bestSeg >= 0) {
    const seg = track.segments[bestSeg];
    const center = add(seg.centerA, mul(sub(seg.centerB, seg.centerA), bestT));
    const toPos = sub(worldPos, center);
    const segDir = norm(sub(seg.centerB, seg.centerA));
    const normal = { x: -segDir.y, y: segDir.x };
    const lateral = dot(toPos, normal);
    return {
      dist: seg.dist + bestT * seg.length,
      lateral,
      segment: bestSeg,
      t: bestT,
    };
  }

  return { dist: 0, lateral: 0, segment: 0, t: 0 };
}

function getTrackCenter(track, dist) {
  const len = track.length;
  const d = ((dist % len) + len) % len;
  const idx = Math.floor(d / len * (track.centerline.length - 1));
  const nextIdx = (idx + 1) % track.centerline.length;
  const t = (d / len * (track.centerline.length - 1)) - idx;
  return lerp(track.centerline[idx].pos, track.centerline[nextIdx].pos, t);
}

/** Player input from keyboard. */
export function getPlayerInput(keys) {
  let accel = 0, brake = 0, steer = 0;
  if (keys.ArrowUp || keys.KeyW) accel = 1;
  if (keys.ArrowDown || keys.KeyS) brake = 1;
  if (keys.ArrowLeft || keys.KeyA) steer -= 1;
  if (keys.ArrowRight || keys.KeyD) steer += 1;
  return { accel, brake, steer };
}

/** AI opponent controller. */
export function createOpponentAI(car, track, typeIndex) {
  const type = CAR.OPPONENT_TYPES[typeIndex] || CAR.OPPONENT_TYPES[0];
  let targetDist = 0;
  let reactionDelay = 0;
  let mistakeTimer = 0;

  return function updateAI(dt) {
    const tp = getTrackPositionLocal(track, car.pos);
    const lookahead = 80 + car.speed * 0.15;

    // Get racing line target ahead
    const target = getRacingLineTargetLocal(track, tp.dist + lookahead);
    const toTarget = sub(target.pos, car.pos);
    const targetAngle = Math.atan2(toTarget.y, toTarget.x);

    // Angle difference
    let angleDiff = targetAngle - car.angle;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

    // Mistakes
    mistakeTimer -= dt;
    let mistake = 0;
    if (mistakeTimer <= 0 && Math.random() < type.mistakeRate * dt * 60) {
      mistakeTimer = 0.5 + Math.random() * 1.5;
      mistake = (Math.random() - 0.5) * 0.8;
    }

    // Steering
    let steer = Math.max(-1, Math.min(1, angleDiff * 1.8 + mistake));

    // Speed control: target speed based on upcoming corner
    const cornerLookahead = 120 + car.speed * 0.2;
    const cornerTarget = getRacingLineTargetLocal(track, tp.dist + cornerLookahead);
    const cornerAngle = Math.atan2(cornerTarget.pos.y - car.pos.y, cornerTarget.pos.x - car.pos.x);
    let cornerDiff = cornerAngle - car.angle;
    while (cornerDiff > Math.PI) cornerDiff -= Math.PI * 2;
    while (cornerDiff < -Math.PI) cornerDiff += Math.PI * 2;

    const cornerSharpness = Math.abs(cornerDiff);
    const targetSpeed = type.maxSpeed * (1 - Math.min(0.6, cornerSharpness * 0.4));

    // Throttle/brake
    let accel = 0, brake = 0;
    if (car.speed < targetSpeed - 10) {
      accel = 1;
    } else if (car.speed > targetSpeed + 20) {
      brake = 0.7;
    }

    // Aggression: sometimes brake later, accelerate earlier
    if (Math.random() < type.aggression * 0.02) {
      if (car.speed < targetSpeed) accel = 1;
    }

    return { accel, brake, steer };
  };
}

function getRacingLineTargetLocal(track, dist) {
  const len = track.length;
  const d = ((dist % len) + len) % len;
  const idx = Math.floor(d / len * (track.racingLine.length - 1));
  const nextIdx = (idx + 1) % track.racingLine.length;
  const t = (d / len * (track.racingLine.length - 1)) - idx;
  const pos = lerp(track.racingLine[idx], track.racingLine[nextIdx], t);
  const angle = Math.atan2(track.racingLine[nextIdx].y - track.racingLine[idx].y, track.racingLine[nextIdx].x - track.racingLine[idx].x);
  return { pos, angle };
}
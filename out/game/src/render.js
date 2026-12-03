// Renderer: draws track, cars, HUD, panels. 1920x1080 logical playfield scaled to window.
import { FIELD, TRACK_WIDTH, TRACK_EDGE_WIDTH, GRASS_WIDTH, PALETTE, FONT, FONT_MONO, RACE } from './config.js';
import { RACE_STATE } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_RACING = 'racing';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_FINISHED = 'finished';

const PANEL_WIDTH = 700;
const PANEL_TOP = 160;
const PANEL_LINE = 40;
const PANEL_BOTTOM = 90;
const LAP_SIZE = 28;
const LAP_GAP = 12;

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  const speedLabel = cachedLabel('');
  const lapLabel = cachedLabel('Lap ');
  const posLabel = cachedLabel('Pos ');
  const lapTimeLabel = cachedLabel('Last: ');
  const bestLapLabel = cachedLabel('Best: ');
  const raceTimeLabel = cachedLabel('Time: ');
  const bestRaceLabel = cachedLabel('Best: ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function getFont(size) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    return fonts.get(size);
  }

  function getFontMono(size) {
    const key = `mono-${size}`;
    if (!fonts.has(key)) fonts.set(key, `${size}px ${FONT_MONO}`);
    return fonts.get(key);
  }

  function drawText(value, x, y, size, color, align = 'left', baseline = 'top', mono = false) {
    context.font = mono ? getFontMono(size) : getFont(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline;
    context.fillText(value, x, y);
  }

  function drawTextStroke(value, x, y, size, color, strokeColor, align = 'left', baseline = 'top') {
    context.font = getFont(size);
    context.strokeStyle = strokeColor;
    context.lineWidth = size * 0.15;
    context.textAlign = align;
    context.textBaseline = baseline;
    context.strokeText(value, x, y);
    context.fillStyle = color;
    context.fillText(value, x, y);
  }

  /** Draw a car with body, wheels, and optional glow. */
  function drawCar(car, isPlayer, highlight = false) {
    context.save();
    context.translate(car.pos.x, car.pos.y);
    context.rotate(car.angle);

    const w = isPlayer ? 48 : 44;
    const h = isPlayer ? 28 : 26;

    // Shadow
    context.fillStyle = PALETTE.shadow;
    context.fillRect(-w/2 + 3, -h/2 + 3, w, h);

    // Car body
    const bodyGradient = context.createLinearGradient(-w/2, -h/2, w/2, h/2);
    if (isPlayer) {
      bodyGradient.addColorStop(0, '#00ffff');
      bodyGradient.addColorStop(0.5, '#00d4ff');
      bodyGradient.addColorStop(1, '#0099cc');
    } else {
      bodyGradient.addColorStop(0, '#ff6666');
      bodyGradient.addColorStop(0.5, '#ff4444');
      bodyGradient.addColorStop(1, '#cc2222');
    }
    context.fillStyle = bodyGradient;
    context.beginPath();
    context.roundRect(-w/2, -h/2, w, h, 4);
    context.fill();

    // Highlight/glow for player
    if (isPlayer && highlight) {
      context.strokeStyle = PALETTE.carPlayerGlow;
      context.lineWidth = 3;
      context.shadowColor = PALETTE.carPlayerGlow;
      context.shadowBlur = 15;
      context.beginPath();
      context.roundRect(-w/2 - 2, -h/2 - 2, w + 4, h + 4, 6);
      context.stroke();
      context.shadowBlur = 0;
    }

    // Car details - roof
    context.fillStyle = isPlayer ? 'rgba(0, 200, 255, 0.6)' : 'rgba(255, 100, 100, 0.5)';
    context.beginPath();
    context.roundRect(-w/2 + 6, -h/2 + 4, w - 12, h - 8, 2);
    context.fill();

    // Windshield
    context.fillStyle = 'rgba(20, 30, 40, 0.8)';
    context.beginPath();
    context.roundRect(-w/2 + 10, -h/2 + 6, w - 20, h - 12, 1);
    context.fill();

    // Wheels
    const wheelW = 10, wheelH = 6;
    const wheelY = h/2 - 2;
    context.fillStyle = '#1a1a1a';
    // Front wheels
    context.fillRect(-w/2 + 4, -wheelY - wheelH/2, wheelW, wheelH);
    context.fillRect(w/2 - 14, -wheelY - wheelH/2, wheelW, wheelH);
    // Rear wheels
    context.fillRect(-w/2 + 4, wheelY - wheelH/2, wheelW, wheelH);
    context.fillRect(w/2 - 14, wheelY - wheelH/2, wheelW, wheelH);

    // Brake lights when braking
    if (car.input && car.input.brake > 0) {
      context.fillStyle = '#ff2222';
      context.fillRect(-w/2 + 6, h/2 - 4, w - 12, 3);
    }

    context.restore();
  }

  /** Draw drift smoke particles. */
  function drawDriftSmoke(car) {
    if (!car.drifting || car.speed < 80) return;
    const rearX = car.pos.x - Math.cos(car.angle) * 22;
    const rearY = car.pos.y - Math.sin(car.angle) * 22;
    const side = car.driftAngle > 0 ? 1 : -1;
    const smokeX = rearX + Math.cos(car.angle + Math.PI/2) * side * 10;
    const smokeY = rearY + Math.sin(car.angle + Math.PI/2) * side * 10;

    for (let i = 0; i < 3; i++) {
      const alpha = 0.3 - i * 0.1;
      const radius = 8 + i * 6;
      const offset = (Date.now() / 50 + i * 20) % 30;
      context.fillStyle = `rgba(200, 200, 200, ${alpha})`;
      context.beginPath();
      context.arc(smokeX - offset * Math.cos(car.angle), smokeY - offset * Math.sin(car.angle), radius, 0, Math.PI * 2);
      context.fill();
    }
  }

  /** Draw the track. */
  function drawTrack(track) {
    const segments = track.segments;

    // Grass (far back)
    context.fillStyle = PALETTE.grass;
    context.beginPath();
    for (let i = 0; i < segments.length; i++) {
      const s = segments[i];
      if (i === 0) context.moveTo(s.leftGrassA.x, s.leftGrassA.y);
      else context.lineTo(s.leftGrassA.x, s.leftGrassA.y);
      context.lineTo(s.leftGrassB.x, s.leftGrassB.y);
    }
    for (let i = segments.length - 1; i >= 0; i--) {
      const s = segments[i];
      context.lineTo(s.rightGrassB.x, s.rightGrassB.y);
    }
    context.closePath();
    context.fill();

    // Grass dark stripes for depth
    context.fillStyle = PALETTE.grassDark;
    for (let i = 0; i < segments.length; i += 4) {
      const s = segments[i];
      context.beginPath();
      context.moveTo(s.leftGrassA.x, s.leftGrassA.y);
      context.lineTo(s.leftEdgeA.x, s.leftEdgeA.y);
      context.lineTo(s.leftEdgeB.x, s.leftEdgeB.y);
      context.lineTo(s.leftGrassB.x, s.leftGrassB.y);
      context.closePath();
      context.fill();
      context.beginPath();
      context.moveTo(s.rightEdgeA.x, s.rightEdgeA.y);
      context.lineTo(s.rightGrassA.x, s.rightGrassA.y);
      context.lineTo(s.rightGrassB.x, s.rightGrassB.y);
      context.lineTo(s.rightEdgeB.x, s.rightEdgeB.y);
      context.closePath();
      context.fill();
    }

    // Track surface
    context.fillStyle = PALETTE.track;
    context.beginPath();
    for (let i = 0; i < segments.length; i++) {
      const s = segments[i];
      if (i === 0) context.moveTo(s.leftA.x, s.leftA.y);
      else context.lineTo(s.leftA.x, s.leftA.y);
      context.lineTo(s.leftB.x, s.leftB.y);
    }
    for (let i = segments.length - 1; i >= 0; i--) {
      const s = segments[i];
      context.lineTo(s.rightB.x, s.rightB.y);
    }
    context.closePath();
    context.fill();

    // Track darker edge for depth
    context.fillStyle = PALETTE.trackDark;
    for (let i = 0; i < segments.length; i += 3) {
      const s = segments[i];
      context.beginPath();
      context.moveTo(s.leftA.x, s.leftA.y);
      context.lineTo(s.centerA.x, s.centerA.y);
      context.lineTo(s.centerB.x, s.centerB.y);
      context.lineTo(s.leftB.x, s.leftB.y);
      context.closePath();
      context.fill();
    }

    // Rumble strips
    context.fillStyle = PALETTE.rumble;
    for (let i = 0; i < segments.length; i++) {
      const s = segments[i];
      const segLen = Math.hypot(s.leftB.x - s.leftA.x, s.leftB.y - s.leftA.y);
      const dashes = Math.max(1, Math.floor(segLen / 20));
      for (let d = 0; d < dashes; d += 2) {
        const t1 = d / dashes;
        const t2 = (d + 1) / dashes;
        const left1 = { x: s.leftA.x + (s.leftB.x - s.leftA.x) * t1, y: s.leftA.y + (s.leftB.y - s.leftA.y) * t1 };
        const left2 = { x: s.leftA.x + (s.leftB.x - s.leftA.x) * t2, y: s.leftA.y + (s.leftB.y - s.leftA.y) * t2 };
        const right1 = { x: s.rightA.x + (s.rightB.x - s.rightA.x) * t1, y: s.rightA.y + (s.rightB.y - s.rightA.y) * t1 };
        const right2 = { x: s.rightA.x + (s.rightB.x - s.rightA.x) * t2, y: s.rightA.y + (s.rightB.y - s.rightA.y) * t2 };
        const rumbleLeft1 = { x: left1.x + (s.centerA.x - left1.x) * 0.3, y: left1.y + (s.centerA.y - left1.y) * 0.3 };
        const rumbleLeft2 = { x: left2.x + (s.centerB.x - left2.x) * 0.3, y: left2.y + (s.centerB.y - left2.y) * 0.3 };
        const rumbleRight1 = { x: right1.x + (s.centerA.x - right1.x) * 0.3, y: right1.y + (s.centerA.y - right1.y) * 0.3 };
        const rumbleRight2 = { x: right2.x + (s.centerB.x - right2.x) * 0.3, y: right2.y + (s.centerB.y - right2.y) * 0.3 };

        context.beginPath();
        context.moveTo(rumbleLeft1.x, rumbleLeft1.y);
        context.lineTo(rumbleLeft2.x, rumbleLeft2.y);
        context.lineTo(left2.x, left2.y);
        context.lineTo(left1.x, left1.y);
        context.closePath();
        context.fill();

        context.beginPath();
        context.moveTo(rumbleRight1.x, rumbleRight1.y);
        context.lineTo(rumbleRight2.x, rumbleRight2.y);
        context.lineTo(right2.x, right2.y);
        context.lineTo(right1.x, right1.y);
        context.closePath();
        context.fill();
      }
    }

    // Track edge lines
    context.strokeStyle = PALETTE.trackEdge;
    context.lineWidth = 4;
    context.lineCap = 'round';
    context.lineJoin = 'round';

    context.beginPath();
    for (let i = 0; i < segments.length; i++) {
      const s = segments[i];
      if (i === 0) context.moveTo(s.leftA.x, s.leftA.y);
      else context.lineTo(s.leftA.x, s.leftA.y);
      context.lineTo(s.leftB.x, s.leftB.y);
    }
    context.stroke();

    context.beginPath();
    for (let i = 0; i < segments.length; i++) {
      const s = segments[i];
      if (i === 0) context.moveTo(s.rightA.x, s.rightA.y);
      else context.lineTo(s.rightA.x, s.rightA.y);
      context.lineTo(s.rightB.x, s.rightB.y);
    }
    context.stroke();

    // Center line (dashed)
    context.strokeStyle = PALETTE.trackLine;
    context.lineWidth = 2;
    context.setLineDash([40, 40]);
    context.beginPath();
    for (let i = 0; i < segments.length; i++) {
      const s = segments[i];
      if (i === 0) context.moveTo(s.centerA.x, s.centerA.y);
      else context.lineTo(s.centerA.x, s.centerA.y);
      context.lineTo(s.centerB.x, s.centerB.y);
    }
    context.stroke();
    context.setLineDash([]);

    // Start/finish line
    const start = track.startLine;
    const perp = { x: -Math.sin(start.angle), y: Math.cos(start.angle) };
    const halfW = TRACK_WIDTH / 2 + TRACK_EDGE_WIDTH;
    context.fillStyle = PALETTE.finishLine;
    context.beginPath();
    context.moveTo(start.start.x + perp.x * halfW, start.start.y + perp.y * halfW);
    context.lineTo(start.start.x - perp.x * halfW, start.start.y - perp.y * halfW);
    context.lineTo(start.start.x - perp.x * (halfW + 30), start.start.y - perp.y * (halfW + 30));
    context.lineTo(start.start.x + perp.x * (halfW + 30), start.start.y + perp.y * (halfW + 30));
    context.closePath();
    context.fill();

    // Checkered pattern on finish line
    context.fillStyle = PALETTE.finishLineAlt;
    const checkers = 12;
    for (let i = 0; i < checkers; i++) {
      if (i % 2 === 0) {
        const t = i / checkers;
        const nextT = (i + 1) / checkers;
        const x1 = start.start.x + perp.x * (halfW * (1 - t * 2) - halfW);
        const y1 = start.start.y + perp.y * (halfW * (1 - t * 2) - halfW);
        const x2 = start.start.x + perp.x * (halfW * (1 - nextT * 2) - halfW);
        const y2 = start.start.y + perp.y * (halfW * (1 - nextT * 2) - halfW);
        const x3 = start.start.x - perp.x * (halfW + 30);
        const y3 = start.start.y - perp.y * (halfW + 30);
        context.beginPath();
        context.moveTo(x1, y1);
        context.lineTo(x2, y2);
        context.lineTo(x3, y3);
        const x4 = start.start.x - perp.x * (halfW * (1 - t * 2) - halfW);
        const y4 = start.start.y - perp.y * (halfW * (1 - t * 2) - halfW);
        context.lineTo(x4, y4);
        context.closePath();
        context.fill();
      }
    }
  }

  /** Draw HUD during race. */
  function drawHUD(world) {
    const player = world.player;

    context.setTransform(1, 0, 0, 1, 0, 0);
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.width / ratio;
    const height = canvas.height / ratio;

    // Speedometer (bottom center)
    const speed = world.getSpeedKmh(player);
    const speedText = speedLabel(`${speed}`);
    const speedX = width / 2;
    const speedY = height - 60;

    // Speed background
    context.fillStyle = 'rgba(13, 18, 24, 0.85)';
    context.fillRect(speedX - 100, speedY - 10, 200, 50);

    // Speed number
    drawTextStroke(speedText, speedX, speedY + 18, 48, PALETTE.uiText, PALETTE.shadow, 'center');
    drawText('km/h', speedX, speedY + 42, 16, PALETTE.uiMuted, 'center');

    // Lap counter (top left)
    const lapText = lapLabel(`${player.lap}/${RACE.laps}`);
    drawTextStroke(lapText, 30, 20, 32, PALETTE.uiText, PALETTE.shadow);

    // Position (top right)
    const posText = posLabel(`${player.position}/${world.allCars.length}`);
    drawTextStroke(posText, width - 30, 20, 32, PALETTE.uiText, PALETTE.shadow, 'right');

    // Lap time (left side)
    const lastLap = world.getLapTimeText(player);
    drawText(lapTimeLabel(lastLap), 30, 60, 18, PALETTE.uiMuted);
    const bestLap = world.getBestLapText();
    drawText(bestLapLabel(bestLap), 30, 85, 16, PALETTE.uiSuccess);

    // Race time (right side)
    const raceTime = world.getRaceTimeText();
    drawText(raceTimeLabel(raceTime), width - 30, 60, 18, PALETTE.uiMuted, 'right');
    const bestRace = world.getBestRaceText();
    drawText(bestRaceLabel(bestRace), width - 30, 85, 16, PALETTE.uiSuccess, 'right');

    // Mini-map (top center)
    drawMiniMap(world, width / 2, 80, 160);
  }

  /** Draw mini-map with car positions. */
  function drawMiniMap(world, cx, cy, size) {
    const track = world.track;
    const halfSize = size / 2;

    // Background
    context.fillStyle = 'rgba(13, 18, 24, 0.9)';
    context.fillRect(cx - halfSize - 4, cy - halfSize - 4, size + 8, size + 8);

    // Track outline on mini-map
    const scale = Math.min(size / FIELD.width, size / FIELD.height) * 0.9;
    context.strokeStyle = PALETTE.trackEdge;
    context.lineWidth = 2;
    context.beginPath();
    for (let i = 0; i < track.centerline.length; i++) {
      const p = track.centerline[i];
      const x = cx + (p.pos.x - FIELD.width/2) * scale;
      const y = cy + (p.pos.y - FIELD.height/2) * scale;
      if (i === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.closePath();
    context.stroke();

    // Opponent dots
    context.fillStyle = PALETTE.carOpponent;
    for (const opp of world.opponents) {
      const x = cx + (opp.pos.x - FIELD.width/2) * scale;
      const y = cy + (opp.pos.y - FIELD.height/2) * scale;
      context.beginPath();
      context.arc(x, y, 3, 0, Math.PI * 2);
      context.fill();
    }

    // Player dot
    context.fillStyle = PALETTE.carPlayer;
    const px = cx + (world.player.pos.x - FIELD.width/2) * scale;
    const py = cy + (world.player.pos.y - FIELD.height/2) * scale;
    context.beginPath();
    context.arc(px, py, 4, 0, Math.PI * 2);
    context.fill();

    // Start/finish line
    const start = track.startLine;
    const sx = cx + (start.start.x - FIELD.width/2) * scale;
    const sy = cy + (start.start.y - FIELD.height/2) * scale;
    context.strokeStyle = PALETTE.finishLine;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(sx - 10, sy);
    context.lineTo(sx + 10, sy);
    context.stroke();
  }

  /** Draw a panel (title, paused, finished). */
  function drawPanel(title, lines, prompt, highlightLine = -1) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.width / ratio;
    const height = canvas.height / ratio;

    const panelHeight = PANEL_TOP + lines.length * PANEL_LINE + PANEL_BOTTOM;
    const x = (width - PANEL_WIDTH) / 2;
    const y = (height - panelHeight) / 2;

    // Panel background with blur effect
    context.fillStyle = PALETTE.panelBg;
    context.fillRect(x, y, PANEL_WIDTH, panelHeight);

    // Border
    context.strokeStyle = PALETTE.panelBorder;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL_WIDTH, panelHeight);

    // Accent line at top
    context.fillStyle = PALETTE.uiAccent;
    context.fillRect(x, y, PANEL_WIDTH, 3);

    // Title
    drawTextStroke(title, width / 2, y + 70, 44, PALETTE.uiText, PALETTE.shadow, 'center');

    // Lines
    for (let i = 0; i < lines.length; i++) {
      const color = i === highlightLine ? PALETTE.uiAccent : PALETTE.uiMuted;
      drawText(lines[i], width / 2, y + PANEL_TOP + i * PANEL_LINE, 22, color, 'center');
    }

    // Prompt
    drawTextStroke(prompt, width / 2, y + panelHeight - 40, 24, PALETTE.uiAccent, PALETTE.shadow, 'center');
  }

  const TITLE_LINES = [
    'Apex Circuit — Pure Racing',
    '3 Laps • 5 Opponents • 4 Tracks',
    'Arrow Keys / WASD to Drive',
    'Space to Start • P to Pause • R to Restart',
    '',
  ];

  const PAUSED_LINES = [
    'Race Paused',
    'Press P to Resume',
    'Press R to Restart',
    'Press M for Menu',
  ];

  /** Main draw function. */
  function draw(world, screen) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.sky;
    const ratio = window.devicePixelRatio || 1;
    context.fillRect(0, 0, canvas.width, canvas.height);

    // Transform to game coordinates
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);

    // Draw track
    drawTrack(world.track);

    // Draw opponent cars (behind player)
    for (const opp of world.opponents) {
      drawCar(opp, false);
      drawDriftSmoke(opp);
    }

    // Draw player car (on top)
    drawCar(world.player, true, true);
    drawDriftSmoke(world.player);

    // Draw HUD or panels
    context.setTransform(1, 0, 0, 1, 0, 0);

    if (screen === SCREEN_TITLE) {
      TITLE_LINES[2] = `Best Lap: ${world.getBestLapText()}  |  Best Race: ${world.getBestRaceText()}`;
      drawPanel('Apex Circuit', TITLE_LINES, 'Press Space or Click to Start');
      return;
    }

    if (screen === SCREEN_PAUSED) {
      drawHUD(world);
      drawPanel('Paused', PAUSED_LINES, 'Press P to Resume  •  R to Restart  •  M for Menu');
      return;
    }

    if (screen === SCREEN_RACING) {
      drawHUD(world);

      // Countdown overlay
      const countdown = world.getCountdownText();
      if (countdown) {
        const ratio = window.devicePixelRatio || 1;
        const width = canvas.width / ratio;
        const height = canvas.height / ratio;
        drawTextStroke(countdown, width / 2, height / 2, 120, PALETTE.uiAccent, PALETTE.shadow, 'center', 'middle');
      }
      return;
    }

    if (screen === SCREEN_FINISHED) {
      drawHUD(world);

      const player = world.player;
      const won = player.position === 1;
      const time = world.getRaceTimeText();

      const FINISHED_LINES = [
        won ? 'RACE WON!' : `Finished ${player.position}${player.position === 1 ? 'st' : player.position === 2 ? 'nd' : player.position === 3 ? 'rd' : 'th'}`,
        `Time: ${time}`,
        `Best Lap: ${world.getLapTimeText(player)}`,
        `Personal Best: ${world.getBestRaceText()}`,
        '',
      ];

      drawPanel(
        won ? 'VICTORY' : 'RACE COMPLETE',
        FINISHED_LINES,
        'Press Space to Race Again  •  R to Restart  •  M for Menu',
        won ? 0 : -1
      );
      return;
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
// Harbor Kick's look: a striped street pitch under floodlights, a crowd that
// bounces when the ball crosses the line, and a scoreboard you can read at a glance.
import {
  BALL_RADIUS, CANVAS_HEIGHT, CANVAS_WIDTH, GOAL_DEPTH, GOAL_MOUTH,
  MATCH_SECONDS, PITCH, PLAYER_RADIUS, STAMINA_MAX, TEAMS,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const MID_X = (PITCH.left + PITCH.right) / 2;
const MID_Y = (PITCH.top + PITCH.bottom) / 2;
const GOAL_TOP = MID_Y - GOAL_MOUTH / 2;
const GOAL_BOTTOM = MID_Y + GOAL_MOUTH / 2;

// The crowd: fixed seats with fixed shirt colours, so the stands look the same
// every frame and only their bounce follows the match.
function buildCrowd(random) {
  const seats = [];
  const palette = ['#f2f2f2', '#ffd23e', '#2f7fe0', '#e0403c', '#7ec850', '#ff9d5c', '#c77dff'];
  for (let x = PITCH.left - 26; x <= PITCH.right + 26; x += 17) {
    for (const y of [PITCH.top - 34, PITCH.top - 18, PITCH.bottom + 18, PITCH.bottom + 34]) {
      seats.push({ x: x + random.range(-3, 3), y, color: random.pick(palette), phase: random.range(0, 6.28) });
    }
  }
  for (let y = PITCH.top + 10; y <= PITCH.bottom - 10; y += 17) {
    for (const x of [PITCH.left - 30, PITCH.right + 30]) {
      seats.push({ x, y: y + random.range(-3, 3), color: random.pick(palette), phase: random.range(0, 6.28) });
    }
  }
  return seats;
}

export function createRenderer(canvas, random) {
  const ctx = canvas.getContext('2d');
  const crowd = buildCrowd(random);

  function pitch() {
    ctx.fillStyle = '#0d2b16';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    // Mowing stripes.
    for (let i = 0; i < 8; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#1d6b34' : '#1a5f2e';
      ctx.fillRect(PITCH.left + (i * (PITCH.right - PITCH.left)) / 8, PITCH.top, (PITCH.right - PITCH.left) / 8, PITCH.bottom - PITCH.top);
    }
    // Stands: a dark ring with the crowd dots in it.
    ctx.fillStyle = '#12351f';
    ctx.fillRect(PITCH.left - 44, PITCH.top - 48, PITCH.right - PITCH.left + 88, PITCH.bottom - PITCH.top + 96);
    ctx.fillStyle = '#1d6b34';
    ctx.fillRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
    for (let i = 0; i < 8; i += 1) {
      if (i % 2 === 0) continue;
      ctx.fillStyle = '#1a5f2e';
      ctx.fillRect(PITCH.left + (i * (PITCH.right - PITCH.left)) / 8, PITCH.top, (PITCH.right - PITCH.left) / 8, PITCH.bottom - PITCH.top);
    }
  }

  function markings() {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
    ctx.beginPath();
    ctx.moveTo(MID_X, PITCH.top);
    ctx.lineTo(MID_X, PITCH.bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(MID_X, MID_Y, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(MID_X, MID_Y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes.
    for (const side of [1, -1]) {
      const x = side === 1 ? PITCH.left : PITCH.right;
      const w = 118;
      ctx.strokeRect(side === 1 ? x : x - w, MID_Y - 118, w, 236);
      ctx.strokeRect(side === 1 ? x : x - 52, MID_Y - 62, 52, 124);
      ctx.beginPath();
      ctx.arc(side === 1 ? x + 82 : x - 82, MID_Y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    // Goals with nets, jutting out past each line.
    for (const side of [1, -1]) {
      const x = side === 1 ? PITCH.left : PITCH.right;
      const depth = side === 1 ? -GOAL_DEPTH : GOAL_DEPTH;
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fillRect(x + (side === 1 ? -GOAL_DEPTH : 0), GOAL_TOP, GOAL_DEPTH, GOAL_MOUTH);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx <= GOAL_DEPTH; gx += 6) {
        ctx.beginPath();
        ctx.moveTo(x + (side === 1 ? -gx : gx), GOAL_TOP);
        ctx.lineTo(x + (side === 1 ? -gx : gx), GOAL_BOTTOM);
        ctx.stroke();
      }
      for (let gy = GOAL_TOP; gy <= GOAL_BOTTOM; gy += 8) {
        ctx.beginPath();
        ctx.moveTo(x, gy);
        ctx.lineTo(x + depth, gy);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 3, GOAL_TOP - 4, 6, 8);
      ctx.fillRect(x - 3, GOAL_BOTTOM - 4, 6, 8);
    }
  }

  function crowdDots(state, now) {
    const excitement = state.crowd;
    for (const seat of crowd) {
      const bounce = excitement > 0.6 ? Math.abs(Math.sin(now / 160 + seat.phase)) * 7 * excitement : 0;
      ctx.fillStyle = seat.color;
      ctx.beginPath();
      ctx.arc(seat.x, seat.y - bounce, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function player(p, isControlled, now) {
    const team = TEAMS[p.team];
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(p.x + 3, p.y + PLAYER_RADIUS - 2, PLAYER_RADIUS, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled player gets a pulsing ring so you always find your feet.
    if (isControlled) {
      ctx.strokeStyle = `rgba(255,210,62,${0.65 + 0.3 * Math.sin(now / 180)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_RADIUS + 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Shirt, head, number.
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f5c99b';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 3, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 7);
    // Stamina tick under a tired player.
    if (p.stamina < 25 && p.team === 'blue') {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(p.x - 12, p.y + PLAYER_RADIUS + 3, 24, 4);
      ctx.fillStyle = '#ffb020';
      ctx.fillRect(p.x - 12, p.y + PLAYER_RADIUS + 3, 24 * (p.stamina / STAMINA_MAX), 4);
    }
  }

  function ball(ballState) {
    const lift = ballState.z * 0.35;
    const scale = 1 + ballState.z / 500;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(ballState.x + 2, ballState.y + 6, BALL_RADIUS * 0.9, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ballState.x, ballState.y - lift, BALL_RADIUS * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#222222';
    ctx.beginPath();
    ctx.arc(ballState.x, ballState.y - lift, 2.6 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  function clockText(seconds) {
    const total = Math.max(0, Math.ceil(seconds));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function scoreboard(state, muted) {
    ctx.fillStyle = 'rgba(8,20,12,0.92)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, 64);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${TEAMS.blue.short}  ${state.score.blue} — ${state.score.red}  ${TEAMS.red.short}`, CANVAS_WIDTH / 2 - 40, 26);
    ctx.font = 'bold 24px sans-serif';
    ctx.fillStyle = state.timeLeft <= 15 ? '#ff5c5c' : '#ffd23e';
    ctx.fillText(clockText(state.timeLeft), CANVAS_WIDTH / 2 - 40, 52);
    ctx.font = '14px sans-serif';
    ctx.fillStyle = '#cfe8d4';
    ctx.textAlign = 'left';
    ctx.fillText('HARBOR BLUES vs CRIMSON ROVERS', 16, 26);
    ctx.fillText('2:00 match · first to the whistle', 16, 48);
    // Stamina bar for your player.
    const controlled = state.controlled;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#cfe8d4';
    ctx.fillText('SPRINT', CANVAS_WIDTH - 16, 16);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(CANVAS_WIDTH - 176, 26, 160, 10);
    ctx.fillStyle = controlled && controlled.stamina < 20 ? '#ffb020' : '#37d67a';
    ctx.fillRect(CANVAS_WIDTH - 176, 26, 160 * ((controlled?.stamina ?? 100) / STAMINA_MAX), 10);
    ctx.fillStyle = '#cfe8d4';
    ctx.font = '13px sans-serif';
    ctx.fillText(muted ? 'M: sound off' : 'M: sound on · P: pause', CANVAS_WIDTH - 16, 52);
  }

  function banner(text, sub, color) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.fillStyle = color;
    ctx.font = 'bold 84px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 20);
    ctx.fillStyle = '#ffffff';
    ctx.font = '28px sans-serif';
    ctx.fillText(sub, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 48);
  }

  function titleScreen(best) {
    ctx.fillStyle = '#0d2b16';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    pitch();
    markings();
    ctx.fillStyle = 'rgba(6,18,10,0.72)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 76px sans-serif';
    ctx.fillText('HARBOR KICK', CANVAS_WIDTH / 2, 150);
    ctx.fillStyle = '#ffffff';
    ctx.font = '26px sans-serif';
    ctx.fillText('Street soccer under the floodlights — Harbor Blues vs Crimson Rovers', CANVAS_WIDTH / 2, 208);
    ctx.font = '20px sans-serif';
    ctx.fillStyle = '#d7ecd9';
    ctx.fillText('WASD / arrows — move     SHIFT — sprint (watch stamina)', CANVAS_WIDTH / 2, 288);
    ctx.fillText('SPACE — shoot at the Rovers’ goal     X — pass to a teammate', CANVAS_WIDTH / 2, 322);
    ctx.fillText('Click the pitch — shoot or pass toward the mouse     P — pause', CANVAS_WIDTH / 2, 356);
    ctx.fillText('Two minutes on the clock. Most goals when the whistle blows wins.', CANVAS_WIDTH / 2, 390);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('Press ENTER to kick off', CANVAS_WIDTH / 2, 462);
    if (best > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.font = '20px sans-serif';
      ctx.fillText(`Best result so far: you ${best}`, CANVAS_WIDTH / 2, 508);
    }
  }

  function pausedScreen(state) {
    ctx.fillStyle = 'rgba(6,18,10,0.7)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    banner('PAUSED', 'Press P or ESC to get back on the pitch', '#ffffff');
  }

  function overScreen(state, best) {
    const you = state.score.blue;
    const them = state.score.red;
    const result = you > them ? 'YOU WIN!' : you < them ? 'ROVERS TAKE IT' : 'A DRAW';
    const color = you > them ? '#ffd23e' : you < them ? '#ff5c5c' : '#ffffff';
    ctx.fillStyle = 'rgba(6,18,10,0.78)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.font = 'bold 72px sans-serif';
    ctx.fillText('FULL TIME', CANVAS_WIDTH / 2, 150);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 56px sans-serif';
    ctx.fillText(`${TEAMS.blue.short} ${you} — ${them} ${TEAMS.red.short}`, CANVAS_WIDTH / 2, 240);
    ctx.font = '30px sans-serif';
    ctx.fillText(result, CANVAS_WIDTH / 2, 312);
    ctx.fillStyle = '#d7ecd9';
    ctx.font = '20px sans-serif';
    ctx.fillText(`Shots: you ${state.shots.blue} · Rovers ${state.shots.red}`, CANVAS_WIDTH / 2, 368);
    if (best > 0) ctx.fillText(`Best result so far: you ${best}`, CANVAS_WIDTH / 2, 402);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('Press R for a rematch', CANVAS_WIDTH / 2, 470);
  }

  function hintBar() {
    ctx.fillStyle = 'rgba(8,20,12,0.85)';
    ctx.fillRect(0, CANVAS_HEIGHT - 30, CANVAS_WIDTH, 30);
    ctx.fillStyle = '#cfe8d4';
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('WASD move · SHIFT sprint · SPACE shoot · X pass · click to aim · P pause · M mute', CANVAS_WIDTH / 2, CANVAS_HEIGHT - 15);
  }

  function draw(state, screen, best, muted, now) {
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    if (screen === SCREEN_TITLE) {
      titleScreen(best);
      return;
    }
    pitch();
    crowdDots(state, now);
    markings();
    for (const p of state.players) player(p, screen === SCREEN_PLAY && p === state.controlled, now);
    ball(state.ball);
    scoreboard(state, muted);
    hintBar();
    if (state.banner > 0 && state.bannerTeam) {
      const team = TEAMS[state.bannerTeam];
      banner('GOAL!', `${team.name} score — ${state.score.blue} : ${state.score.red}`, state.bannerTeam === 'blue' ? '#ffd23e' : '#ff5c5c');
    } else if (screen === SCREEN_PAUSED) {
      pausedScreen(state);
    } else if (screen === SCREEN_OVER) {
      overScreen(state, best);
    }
  }

  return { draw, clockText };
}

// Harbor Kick's match: players, ball, goals, clock, stamina and both teams' AI.
// The blue team is yours: you steer the Blue nearest the ball, the rest hold
// their shape and offer for a pass. Red presses, tackles and shoots on its own.
import {
  AI_SPEED, BALL_RADIUS, DRIBBLE_RANGE, DRIBBLE_SPEED, GOAL_BANNER_SECONDS,
  GOAL_DEPTH, GOAL_MOUTH, GK_SPEED, KICK_RANGE, MATCH_SECONDS, PASS_SPEED,
  PITCH, PLAYER_RADIUS, SHOOT_SPEED, SPRINT_SPEED, STAMINA_DRAIN, STAMINA_MAX,
  STAMINA_REGEN, STEAL_COOLDOWN, STEAL_RANGE, STEP, TEAMS, TIRED_SPEED,
  WALK_SPEED,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_KICK = 1;
export const EVENT_PASS = 2;
export const EVENT_GOAL_BLUE = 4;
export const EVENT_GOAL_RED = 8;
export const EVENT_OVER = 16;
export const EVENT_SAVE = 32;
export const EVENT_STEAL = 64;
export const EVENT_BOUNCE = 128;

const MID_Y = (PITCH.top + PITCH.bottom) / 2;
const MID_X = (PITCH.left + PITCH.right) / 2;
const GOAL_TOP = MID_Y - GOAL_MOUTH / 2;
const GOAL_BOTTOM = MID_Y + GOAL_MOUTH / 2;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function makePlayer(team, role, x, y, number) {
  return {
    team, role, number,
    x, y, vx: 0, vy: 0,
    homeX: x, homeY: y,
    stamina: STAMINA_MAX,
    kickCooldown: 0,
    stealCooldown: 0,
    sprinting: false,
    facing: team === 'blue' ? 1 : -1,
  };
}

function formation(team) {
  const dir = TEAMS[team].attacks;
  const gx = team === 'blue' ? PITCH.left + 30 : PITCH.right - 30;
  return [
    makePlayer(team, 'gk', gx, MID_Y, 1),
    makePlayer(team, 'def', MID_X - 240 * dir, MID_Y, 4),
    makePlayer(team, 'mid', MID_X - 90 * dir, MID_Y - 95, 8),
    makePlayer(team, 'fwd', MID_X - 90 * dir, MID_Y + 95, 10),
  ];
}

export function createWorld(random) {
  const state = {
    players: [],
    ball: { x: MID_X, y: MID_Y, z: 0, vz: 0, vx: 0, vy: 0, lastKick: 0, kicker: null },
    score: { blue: 0, red: 0 },
    shots: { blue: 0, red: 0 },
    timeLeft: MATCH_SECONDS,
    banner: 0, // seconds left of the GOAL! banner; play is frozen while > 0
    bannerTeam: null,
    crowd: 0.25,
    over: false,
    kickoffTeam: 'blue',
    controlled: null,
    elapsed: 0,
  };

  function resetPositions(kickoffTeam) {
    state.players = [...formation('blue'), ...formation('red')];
    const kicker = state.players.find((p) => p.team === kickoffTeam && p.role === 'fwd');
    const dir = TEAMS[kickoffTeam].attacks;
    kicker.x = MID_X - 34 * dir;
    kicker.y = MID_Y;
    state.ball = { x: MID_X, y: MID_Y, z: 0, vz: 0, vx: 0, vy: 0, lastKick: -1.5, kicker: null };
    state.banner = 0;
    state.bannerTeam = null;
    state.kickoffTeam = kickoffTeam;
    pickControlled();
  }

  function reset() {
    state.score = { blue: 0, red: 0 };
    state.shots = { blue: 0, red: 0 };
    state.timeLeft = MATCH_SECONDS;
    state.over = false;
    state.elapsed = 0;
    state.crowd = 0.25;
    resetPositions('blue');
  }

  function pickControlled() {
    let best = null;
    let bestDist = Infinity;
    for (const p of state.players) {
      if (p.team !== 'blue' || p.role === 'gk') continue;
      let d = dist(p.x, p.y, state.ball.x, state.ball.y);
      if (state.controlled === p) d -= 40; // hysteresis: no flickering between two Blues
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    state.controlled = best;
  }

  function gkGuardY(team) {
    const ball = state.ball;
    // Each keeper guards the goal its own team defends: Blue the left, Red the right.
    const goalX = team === 'blue' ? PITCH.left : PITCH.right;
    const toward = team === 'blue' ? ball.vx < -150 : ball.vx > 150;
    let y = ball.y;
    if (toward) {
      // A shot is coming: stand near where the ball will cross the line, not
      // where it is — but a keeper reads a shot imperfectly, worse the further out.
      const t = (goalX - ball.x) / ball.vx;
      if (t > 0 && t < 0.8) y = ball.y + ball.vy * t + random.range(-26, 26) * (t / 0.8);
    }
    return Math.max(GOAL_TOP + 14, Math.min(GOAL_BOTTOM - 14, y));
  }

  function goalCentre(team) {
    return team === 'blue'
      ? { x: PITCH.right, y: MID_Y }
      : { x: PITCH.left, y: MID_Y };
  }

  function shoot(player, aimX, aimY) {
    const ball = state.ball;
    const dx = aimX - ball.x;
    const dy = aimY - ball.y;
    const len = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / len) * SHOOT_SPEED;
    ball.vy = (dy / len) * SHOOT_SPEED;
    ball.vz = 260;
    ball.lastKick = 0;
    ball.kicker = player;
    player.kickCooldown = 0.7;
    const goal = goalCentre(player.team);
    if (Math.hypot(ball.x - goal.x, ball.y - goal.y) < 340) state.shots[player.team] += 1;
    return EVENT_KICK;
  }

  function passBall(player, targetX, targetY) {
    const ball = state.ball;
    const dx = targetX - ball.x;
    const dy = targetY - ball.y;
    const len = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / len) * PASS_SPEED;
    ball.vy = (dy / len) * PASS_SPEED;
    ball.vz = 60;
    ball.lastKick = 0;
    ball.kicker = player;
    player.kickCooldown = 0.3;
    return EVENT_PASS;
  }

  function nearestTeammate(player) {
    let best = null;
    let bestDist = Infinity;
    for (const p of state.players) {
      if (p.team !== player.team || p === player) continue;
      const d = dist(p.x, p.y, state.ball.x, state.ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  function movePlayer(player, tx, ty, speed, dt) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const len = Math.hypot(dx, dy);
    const wantX = len > 4 ? (dx / len) * speed : 0;
    const wantY = len > 4 ? (dy / len) * speed : 0;
    player.vx += (wantX - player.vx) * Math.min(1, dt * 10);
    player.vy += (wantY - player.vy) * Math.min(1, dt * 10);
    if (Math.abs(player.vx) > 4) player.facing = player.vx > 0 ? 1 : -1;
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.x = Math.max(PITCH.left + PLAYER_RADIUS, Math.min(PITCH.right - PLAYER_RADIUS, player.x));
    player.y = Math.max(PITCH.top + PLAYER_RADIUS, Math.min(PITCH.bottom - PLAYER_RADIUS, player.y));
  }

  function driveRed(player, dt) {
    const ball = state.ball;
    const goal = goalCentre('red');
    const dBall = dist(player.x, player.y, ball.x, ball.y);
    const dGoal = dist(ball.x, ball.y, goal.x, goal.y);
    if (player.role === 'gk') {
      const rush = dBall < 130 && Math.abs(ball.vx) < 200;
      if (rush) {
        movePlayer(player, ball.x, ball.y, GK_SPEED, dt);
        if (dBall < KICK_RANGE && player.kickCooldown <= 0) {
          passBall(player, MID_X + 200, ball.y < MID_Y ? PITCH.top + 90 : PITCH.bottom - 90);
          return EVENT_KICK;
        }
      } else {
        const guardX = PITCH.right - 18;
        movePlayer(player, guardX, gkGuardY('red'), GK_SPEED, dt);
      }
      return EVENT_NONE;
    }
    // Nearest Red to the ball presses it; the rest hold a shifted shape.
    const nearest = state.players
      .filter((p) => p.team === 'red' && p.role !== 'gk')
      .reduce((a, b) => (dist(a.x, a.y, ball.x, ball.y) < dist(b.x, b.y, ball.x, ball.y) ? a : b));
    if (player === nearest) {
      movePlayer(player, ball.x, ball.y, AI_SPEED, dt);
      if (dBall < KICK_RANGE && player.kickCooldown <= 0) {
        if (dGoal < 240 || random.next() < 0.1) {
          const aimY = MID_Y + random.range(-GOAL_MOUTH / 2 + 12, GOAL_MOUTH / 2 - 12) + random.range(-18, 18);
          return shoot(player, goal.x, aimY);
        }
        const mate = nearestTeammate(player);
        if (mate && random.next() < 0.6) return passBall(player, mate.x, mate.y);
      }
    } else {
      const shiftX = (ball.x - MID_X) * 0.3;
      const shiftY = (ball.y - MID_Y) * 0.35;
      movePlayer(player, player.homeX + shiftX, player.homeY + shiftY, AI_SPEED * 0.8, dt);
    }
    return EVENT_NONE;
  }

  function driveBlueAi(player, dt) {
    const ball = state.ball;
    if (player.role === 'gk') {
      const guardX = PITCH.left + 18;
      movePlayer(player, guardX, gkGuardY('blue'), GK_SPEED, dt);
      if (dist(player.x, player.y, ball.x, ball.y) < KICK_RANGE && player.kickCooldown <= 0) {
        passBall(player, MID_X - 200, ball.y < MID_Y ? PITCH.top + 90 : PITCH.bottom - 90);
        return EVENT_KICK;
      }
      return EVENT_NONE;
    }
    // Teammates hold a shape shifted toward the ball and offer for a pass.
    const shiftX = (ball.x - MID_X) * 0.3;
    const shiftY = (ball.y - MID_Y) * 0.35;
    movePlayer(player, player.homeX + shiftX, player.homeY + shiftY, AI_SPEED * 0.8, dt);
    return EVENT_NONE;
  }

  /** The screenshot autopilot: steers a Blue like a keen amateur. */
  function autopilot(player, dt) {
    const ball = state.ball;
    const goal = goalCentre('blue');
    const dBall = dist(player.x, player.y, ball.x, ball.y);
    const dGoal = dist(ball.x, ball.y, goal.x, goal.y);
    movePlayer(player, ball.x, ball.y, dBall > 60 ? SPRINT_SPEED * 0.92 : WALK_SPEED, dt);
    if (dBall < KICK_RANGE && player.kickCooldown <= 0) {
      if (dGoal < 240 || random.next() < 0.15) {
        const aimY = MID_Y + random.range(-GOAL_MOUTH / 2 + 12, GOAL_MOUTH / 2 - 12) + random.range(-18, 18);
        return shoot(player, goal.x, aimY);
      }
      const mate = nearestTeammate(player);
      if (mate) return passBall(player, mate.x, mate.y);
    }
    return EVENT_NONE;
  }

  function stepBall(dt) {
    const ball = state.ball;
    ball.lastKick += dt;
    if (ball.z > 0 || ball.vz > 0) {
      ball.vz -= 900 * dt;
      ball.z += ball.vz * dt;
      if (ball.z <= 0) {
        ball.z = 0;
        ball.vz = 0;
      }
    }
    const drag = Math.exp(-1.05 * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    // Top and bottom boards: the ball bounces.
    if (ball.y < PITCH.top + BALL_RADIUS) {
      ball.y = PITCH.top + BALL_RADIUS;
      ball.vy = Math.abs(ball.vy) * 0.62;
      return EVENT_BOUNCE;
    }
    if (ball.y > PITCH.bottom - BALL_RADIUS) {
      ball.y = PITCH.bottom - BALL_RADIUS;
      ball.vy = -Math.abs(ball.vy) * 0.62;
      return EVENT_BOUNCE;
    }
    // Goal lines: inside the mouth it is a goal, outside it bounces back.
    if (ball.x < PITCH.left + BALL_RADIUS) {
      if (ball.y > GOAL_TOP && ball.y < GOAL_BOTTOM) return EVENT_GOAL_RED;
      ball.x = PITCH.left + BALL_RADIUS;
      ball.vx = Math.abs(ball.vx) * 0.62;
      return EVENT_BOUNCE;
    }
    if (ball.x > PITCH.right - BALL_RADIUS) {
      if (ball.y > GOAL_TOP && ball.y < GOAL_BOTTOM) return EVENT_GOAL_BLUE;
      ball.x = PITCH.right - BALL_RADIUS;
      ball.vx = -Math.abs(ball.vx) * 0.62;
      return EVENT_BOUNCE;
    }
    return EVENT_NONE;
  }

  function onGoal(team) {
    state.score[team] += 1;
    state.banner = GOAL_BANNER_SECONDS;
    state.bannerTeam = team;
    state.crowd = 1;
    return team === 'blue' ? EVENT_GOAL_BLUE : EVENT_GOAL_RED;
  }

  /**
   * Advance the match one fixed step. `control` steers the Blue in possession:
   * {move, sprint, shoot, pass, pointer, clicked} from the human, or null for
   * the autopilot (screenshots). Returns an event bitmask for sounds and banners.
   */
  function step(dt, control) {
    let events = EVENT_NONE;
    state.elapsed += dt;
    state.crowd = Math.max(0.25, state.crowd - dt * 0.12);
    for (const p of state.players) {
      p.kickCooldown = Math.max(0, p.kickCooldown - dt);
      p.stealCooldown = Math.max(0, p.stealCooldown - dt);
    }
    if (state.over) return EVENT_NONE;

    if (state.banner > 0) {
      state.banner -= dt;
      if (state.banner <= 0) {
        state.banner = 0;
        resetPositions(state.bannerTeam === 'blue' ? 'red' : 'blue');
      }
      return EVENT_NONE;
    }

    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      state.over = true;
      return EVENT_OVER;
    }

    pickControlled();
    const ball = state.ball;
    const controlled = state.controlled;

    // The human (or autopilot) steers the controlled Blue.
    if (control) {
      const dribbling = dist(controlled.x, controlled.y, ball.x, ball.y) < DRIBBLE_RANGE
        && Math.hypot(ball.vx, ball.vy) < 300;
      const wantSprint = control.sprint && controlled.stamina > 1 && (control.move.x !== 0 || control.move.y !== 0);
      const speed = dribbling ? DRIBBLE_SPEED : wantSprint ? SPRINT_SPEED : WALK_SPEED;
      controlled.sprinting = wantSprint;
      controlled.stamina = Math.max(0, Math.min(STAMINA_MAX,
        controlled.stamina + (wantSprint ? -STAMINA_DRAIN : STAMINA_REGEN) * dt));
      const effSpeed = controlled.stamina < 20 ? speed * TIRED_SPEED : speed;
      const tx = controlled.x + control.move.x * 60;
      const ty = controlled.y + control.move.y * 60;
      movePlayer(controlled, tx, ty, effSpeed, dt);
      if (control.move.x !== 0 || control.move.y !== 0) {
        controlled.facing = control.move.x !== 0
          ? Math.sign(control.move.x)
          : controlled.facing;
      }
      if (control.shoot && controlled.kickCooldown <= 0
        && dist(controlled.x, controlled.y, ball.x, ball.y) < KICK_RANGE) {
        const goal = goalCentre('blue');
        const aimY = control.clicked && control.pointer
          ? Math.max(GOAL_TOP + 8, Math.min(GOAL_BOTTOM - 8, control.pointer.y))
          : MID_Y + (control.move.y || 0) * 44 + random.range(-14, 14);
        events |= shoot(controlled, goal.x, aimY);
      } else if (control.pass && controlled.kickCooldown <= 0
        && dist(controlled.x, controlled.y, ball.x, ball.y) < KICK_RANGE) {
        if (control.clicked && control.pointer) events |= passBall(controlled, control.pointer.x, control.pointer.y);
        else {
          const mate = nearestTeammate(controlled);
          if (mate) events |= passBall(controlled, mate.x, mate.y);
        }
      }
    } else if (controlled) {
      events |= autopilot(controlled, dt);
    }

    // Everyone else plays their own game.
    for (const p of state.players) {
      if (p === controlled) continue;
      events |= p.team === 'red' ? driveRed(p, dt) : driveBlueAi(p, dt);
    }

    // Dribble: a slow ball at the controlled player's feet travels with them.
    const dControl = dist(controlled.x, controlled.y, ball.x, ball.y);
    if (dControl < DRIBBLE_RANGE && Math.hypot(ball.vx, ball.vy) < 300 && ball.lastKick > 0.25) {
      const aheadX = controlled.x + controlled.facing * 16;
      const aheadY = controlled.y + controlled.vy * 0.05;
      ball.x += (aheadX - ball.x) * Math.min(1, dt * 14);
      ball.y += (aheadY - ball.y) * Math.min(1, dt * 14);
      ball.vx = controlled.vx * 0.85;
      ball.vy = controlled.vy * 0.85;
    }

    // A defender close to a dribbler can nick the ball away: Red's press, and
    // your controlled Blue tackling back.
    const tacklers = state.players.filter((p) => p.role !== 'gk' && p.stealCooldown <= 0
      && (p.team === 'red' || p === state.controlled));
    for (const p of tacklers) {
      if (dist(p.x, p.y, ball.x, ball.y) < STEAL_RANGE && Math.hypot(ball.vx, ball.vy) < 320 && ball.lastKick > 0.3) {
        if (random.next() < dt * 1.6) {
          const away = Math.atan2(ball.y - p.y, ball.x - p.x) + random.range(-0.5, 0.5);
          ball.vx = Math.cos(away) * 240;
          ball.vy = Math.sin(away) * 240;
          ball.lastKick = 0;
          p.stealCooldown = STEAL_COOLDOWN;
          events |= EVENT_STEAL;
        }
      }
    }

    // Loose-ball nudges: a player running into a free ball knocks it on.
    for (const p of state.players) {
      if (p === controlled) continue;
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d < PLAYER_RADIUS + BALL_RADIUS + 2 && Math.hypot(ball.vx, ball.vy) < 200 && ball.lastKick > 0.3) {
        const push = Math.atan2(ball.y - p.y, ball.x - p.x);
        ball.vx += Math.cos(push) * 90;
        ball.vy += Math.sin(push) * 90;
        ball.lastKick = 0;
        if (p.role === 'gk' && p.team === 'blue') events |= EVENT_SAVE;
        if (p.role === 'gk' && p.team === 'red') events |= EVENT_SAVE;
      }
    }

    const ballEvent = stepBall(dt);
    if (ballEvent === EVENT_GOAL_BLUE) events |= onGoal('blue');
    else if (ballEvent === EVENT_GOAL_RED) events |= onGoal('red');
    else {
      events |= ballEvent;
      // Bodies block the ball: a fast ball running into a player is deflected,
      // and a goalkeeper parries a shot away from goal. The kicker is exempt
      // briefly so their own shot is never blocked at their feet.
      for (const p of state.players) {
        if (p === ball.kicker && ball.lastKick < 0.5) continue;
        const d = dist(p.x, p.y, ball.x, ball.y);
        const speed = Math.hypot(ball.vx, ball.vy);
        if (d < PLAYER_RADIUS + BALL_RADIUS + 2 && speed > 120 && ball.lastKick > 0.12) {
          if (p.role === 'gk' && speed > 300) {
            ball.vx = -TEAMS[p.team].attacks * 320;
            ball.vy = (ball.y - MID_Y) * 2.4 + p.vy * 0.3;
            ball.vz = 120;
            ball.lastKick = 0;
            ball.kicker = p;
            events |= EVENT_SAVE;
          } else {
            const nx = (ball.x - p.x) / (d || 1);
            const ny = (ball.y - p.y) / (d || 1);
            const dot = ball.vx * nx + ball.vy * ny;
            if (dot < 0) {
              ball.vx = (ball.vx - 1.6 * dot * nx) * 0.65 + p.vx * 0.3;
              ball.vy = (ball.vy - 1.6 * dot * ny) * 0.65 + p.vy * 0.3;
              ball.lastKick = 0;
              ball.kicker = p;
            }
          }
        }
      }
    }
    return events;
  }

  reset();
  return {
    state,
    reset,
    step,
    goalTop: GOAL_TOP,
    goalBottom: GOAL_BOTTOM,
    midX: MID_X,
    midY: MID_Y,
  };
}

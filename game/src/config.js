// Harbor Kick: every number that shapes the match, in one place.
// A street-soccer game: Harbor Blues (blue, you) vs Crimson Rovers (red).
// Two-minute match, first to the final whistle wins.
export const CANVAS_WIDTH = 960;
export const CANVAS_HEIGHT = 600;

export const PITCH = {
  left: 56,
  top: 84,
  right: 904,
  bottom: 516,
};
export const GOAL_MOUTH = 132; // height of the goal opening, centred on the pitch
export const GOAL_DEPTH = 26;

export const MATCH_SECONDS = 120;
export const STEP = 1 / 60;

export const PLAYER_RADIUS = 13;
export const BALL_RADIUS = 8;

export const WALK_SPEED = 175;
export const SPRINT_SPEED = 258;
export const DRIBBLE_SPEED = 152;
export const AI_SPEED = 168;
export const GK_SPEED = 280;

export const SHOOT_SPEED = 590;
export const PASS_SPEED = 400;
export const KICK_RANGE = 32;
export const DRIBBLE_RANGE = 27;
export const STEAL_RANGE = 24;
export const STEAL_COOLDOWN = 0.7;

export const STAMINA_MAX = 100;
export const STAMINA_DRAIN = 26; // per second while sprinting
export const STAMINA_REGEN = 13; // per second otherwise
export const TIRED_SPEED = 0.72; // multiplier below 20 stamina

export const GOAL_BANNER_SECONDS = 2.6;

export const TEAMS = {
  blue: { name: 'Harbor Blues', short: 'HAR', shirt: '#2f7fe0', trim: '#ffffff', attacks: 1 },
  red: { name: 'Crimson Rovers', short: 'CRO', shirt: '#e0403c', trim: '#ffd23e', attacks: -1 },
};

export const BEST_KEY = 'harbor-kick-best';

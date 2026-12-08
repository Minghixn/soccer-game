// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, both teams driven
// by the autopilot, so the frame is what a real match looks like and the same
// seed always gives the same frame.
import { MATCH_SECONDS, STEP } from './config.js';
import { EVENT_GOAL_BLUE, EVENT_GOAL_RED, EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 32;
const END_LIMIT_SECONDS = MATCH_SECONDS + 30;

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, null);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'goal' ? 150 : PLAY_SECONDS;
  let goalSeen = false;
  for (let i = 0; i < limit / STEP; i += 1) {
    const events = world.step(STEP, null);
    if (events & EVENT_OVER) break;
    if (events & (EVENT_GOAL_BLUE | EVENT_GOAL_RED)) {
      goalSeen = true;
      if (name === 'goal') break;
    }
  }
  if (name === 'end' && !world.state.over) {
    // A goal-heavy match spends seconds on banners; play on until the whistle.
    for (let i = 0; i < 240 / STEP; i += 1) {
      if (world.step(STEP, null) & EVENT_OVER) break;
    }
  }
  if (name === 'play' && world.state.banner > 0) {
    // The play shot shows live play, not a goal celebration.
    for (let i = 0; i < 6 / STEP; i += 1) {
      world.step(STEP, null);
      if (world.state.banner <= 0) break;
    }
  }
  if (name === 'end') return { screen: SCREEN_OVER, best: world.state.score.blue };
  if (name === 'goal' && !goalSeen) {
    // No goal fell in the window: play on until one does, then freeze on it.
    for (let i = 0; i < 120 / STEP; i += 1) {
      const events = world.step(STEP, null);
      if (events & (EVENT_GOAL_BLUE | EVENT_GOAL_RED)) {
        goalSeen = true;
        break;
      }
      if (events & EVENT_OVER) break;
    }
  }
  return { screen: SCREEN_PLAY, best: world.state.score.blue };
}

// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play, paused
// and full time.
//
// ?seed=N fixes the match's random draws. ?shot=start|play|goal|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BOUNCE, EVENT_GOAL_BLUE, EVENT_GOAL_RED, EVENT_KICK, EVENT_OVER, EVENT_PASS, EVENT_SAVE, EVENT_STEAL } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PASS, ACTION_PAUSE, ACTION_RESTART, ACTION_SHOOT, ACTION_SPRINT, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas, createRandom(seed ^ 0x9e3779b9));
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function playEvents(events) {
  if (events & EVENT_GOAL_BLUE) audio.goalCheer();
  else if (events & EVENT_GOAL_RED) audio.goalCheer();
  if (events & EVENT_KICK) audio.kick();
  if (events & EVENT_PASS) audio.pass();
  if (events & EVENT_BOUNCE) audio.bounce();
  if (events & EVENT_SAVE) audio.kick();
  if (events & EVENT_STEAL) audio.pass();
  if (events & EVENT_OVER) audio.whistle(3);
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, audio.isMuted(), performance.now());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce() {
    const s = world.state;
    const you = s.score.blue;
    const them = s.score.red;
    if (screen === SCREEN_TITLE) status.textContent = 'Harbor Kick. Press Enter to kick off.';
    else if (screen === SCREEN_OVER) status.textContent = `Full time: Harbor Blues ${you}, Crimson Rovers ${them}. Press R for a rematch.`;
    else if (screen === SCREEN_PAUSED) status.textContent = 'Paused. Press P to resume.';
    else status.textContent = `Harbor Blues ${you}, Crimson Rovers ${them}, ${Math.ceil(s.timeLeft)} seconds left.`;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    audio.unlock();

    if (input.tapped(ACTION_MUTE)) audio.toggleMute();
    if (screen === SCREEN_TITLE) {
      if (input.tapped(ACTION_CONFIRM)) {
        audio.click();
        audio.whistle(1);
        world.reset();
        screen = SCREEN_PLAY;
      }
    } else if (screen === SCREEN_OVER) {
      if (input.tapped(ACTION_RESTART) || input.tapped(ACTION_CONFIRM)) {
        audio.click();
        audio.whistle(1);
        world.reset();
        screen = SCREEN_PLAY;
      }
    } else if (input.tapped(ACTION_PAUSE)) {
      screen = screen === SCREEN_PAUSED ? SCREEN_PLAY : SCREEN_PAUSED;
      audio.click();
    }

    if (screen === SCREEN_PLAY) {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        const move = input.move();
        const control = {
          move,
          sprint: input.held(ACTION_SPRINT),
          shoot: input.tapped(ACTION_SHOOT) || input.pointerClicked(),
          pass: input.tapped(ACTION_PASS),
          pointer: input.pointer(),
          clicked: input.pointerClicked(),
        };
        const events = world.step(STEP, control);
        playEvents(events);
        if (world.state.over) {
          screen = SCREEN_OVER;
          const you = world.state.score.blue;
          if (you > best) {
            best = you;
            saveBest(best);
          }
        }
      }
    }
    renderer.draw(world.state, screen, best, audio.isMuted(), now);
    announce();
    input.endFrame();
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

// Dawn Catch — keyboard and mouse. SPACE (or holding the mouse) is the
// one big fishing button: charge the cast, strike the bite, work the
// reel. A/D move between spots, L/B/H open the log, shop and help,
// P pauses, M mutes, R starts a fresh day or reels an empty bobber in.
// Clicks hit-test the buttons the renderer registered while drawing.

import { STAGE, GEAR } from './config.js';

export class DawnInput {
  constructor(canvas, world, renderer, audio) {
    this.canvas = canvas;
    this.world = world;
    this.renderer = renderer;
    this.audio = audio;
    this.keys = new Set();
    this.mouseDownAt = 0;
    this.bind();
  }

  // Canvas pixels -> logical stage coordinates, whatever the window size.
  toStage(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * STAGE.w,
      y: ((event.clientY - rect.top) / rect.height) * STAGE.h,
    };
  }

  buttonAt(x, y) {
    // Last drawn is topmost (panels draw after the HUD).
    for (let i = this.renderer.buttons.length - 1; i >= 0; i--) {
      const b = this.renderer.buttons[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
    }
    return null;
  }

  activate(id) {
    const world = this.world;
    this.audio.unlock();
    if (id === 'start') {
      world.startDay();
    } else if (id === 'log') {
      world.panel = world.panel === 'log' ? 'none' : 'log';
      this.audio.uiClick();
    } else if (id === 'shop') {
      world.panel = world.panel === 'shop' ? 'none' : 'shop';
      this.audio.uiClick();
    } else if (id === 'help') {
      world.panel = world.panel === 'help' ? 'none' : 'help';
      this.audio.uiClick();
    } else if (id === 'close-panel') {
      world.panel = 'none';
      this.audio.uiClick();
    } else if (id === 'pause') {
      world.paused = !world.paused;
      this.audio.uiClick();
    } else if (id === 'mute') {
      this.audio.setMuted(!this.audio.muted);
    } else if (id === 'newday') {
      world.startDay();
    } else if (id === 'spot-prev') {
      world.switchSpot(-1);
    } else if (id === 'spot-next') {
      world.switchSpot(1);
    } else if (id.startsWith('shop-tab-')) {
      world.shopKind = id.slice('shop-tab-'.length);
      this.audio.uiClick();
    } else if (id.startsWith('buy-')) {
      const itemId = id.slice(4);
      const item = GEAR[world.shopKind].find((g) => g.id === itemId);
      if (item) world.buyOrEquip(world.shopKind, item);
    }
  }

  bind() {
    window.addEventListener('keydown', (event) => {
      const world = this.world;
      const key = event.key.toLowerCase();
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
        event.preventDefault();
      }
      if (event.repeat) return;
      this.audio.unlock();
      this.keys.add(key);

      if (key === ' ' || key === 'enter') {
        if (world.screen === 'title' || world.screen === 'summary') {
          if (key === 'enter' || world.screen === 'title') world.startDay();
        } else if (world.panel !== 'none') {
          world.panel = 'none';
        } else {
          world.pressDown();
        }
      } else if (key === 'a' || key === 'arrowleft') {
        world.switchSpot(-1);
      } else if (key === 'd' || key === 'arrowright') {
        world.switchSpot(1);
      } else if (key === 'l') {
        this.activate('log');
      } else if (key === 'b') {
        this.activate('shop');
      } else if (key === 'h' || key === '?') {
        this.activate('help');
      } else if (key === 'p') {
        this.activate('pause');
      } else if (key === 'm') {
        this.activate('mute');
      } else if (key === 'r') {
        if (world.phase === 'waiting') world.tapRetrieve();
        else if (world.screen === 'playing') world.startDay();
      } else if (key === 'escape') {
        if (world.panel !== 'none') world.panel = 'none';
        else if (world.screen === 'playing') world.paused = !world.paused;
      }
    });

    window.addEventListener('keyup', (event) => {
      const key = event.key.toLowerCase();
      this.keys.delete(key);
      if (key === ' ') this.world.pressUp();
    });

    this.canvas.addEventListener('pointerdown', (event) => {
      this.audio.unlock();
      const { x, y } = this.toStage(event);
      const id = this.buttonAt(x, y);
      if (id) {
        this.activate(id);
        return;
      }
      this.mouseDownAt = performance.now();
      if (this.world.screen === 'playing' && this.world.panel === 'none') {
        this.world.pressDown();
      }
    });

    window.addEventListener('pointerup', () => {
      const heldMs = performance.now() - this.mouseDownAt;
      // A quick click while waiting reels the empty bobber back.
      if (heldMs < 220 && this.world.phase === 'waiting') {
        this.world.tapRetrieve();
      }
      this.world.pressUp();
    });
  }
}

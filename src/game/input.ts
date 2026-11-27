import { INPUT_BUFFER_FRAMES, LOGICAL_HEIGHT, LOGICAL_WIDTH } from './constants';
import type { GameMode, InputAction, InputSnapshot, Settings } from './types';
import { clamp } from './utils';

interface TouchButton {
  id: string;
  player: 0 | 1;
  action: InputAction;
  label: string;
  x: number;
  y: number;
  r: number;
  color: string;
  activePointers: Set<number>;
}

interface JoystickState {
  player: 0 | 1;
  baseX: number;
  baseY: number;
  knobX: number;
  knobY: number;
  radius: number;
  pointerId: number | null;
  dirX: number;
  dirY: number;
}

class PlayerInputBuffer {
  private buffer: Array<{ action: InputAction; ttl: number }> = [];
  private prevSnapshot: InputSnapshot = {
    left: false,
    right: false,
    up: false,
    down: false,
    lp: false,
    hp: false,
    lk: false,
    hk: false,
    block: false,
    special: false,
  };

  public history: string[] = [];

  public pushSnapshot(snap: InputSnapshot): void {
    const actions: InputAction[] = ['lp', 'hp', 'lk', 'hk', 'block', 'special', 'up', 'down'];
    for (const act of actions) {
      if (snap[act] && !this.prevSnapshot[act]) {
        this.buffer.push({ action: act, ttl: INPUT_BUFFER_FRAMES });
        this.history.unshift(act.toUpperCase());
        if (this.history.length > 8) this.history.pop();
      }
    }
    this.prevSnapshot = { ...snap };

    // Age buffer
    for (let i = this.buffer.length - 1; i >= 0; i--) {
      this.buffer[i].ttl--;
      if (this.buffer[i].ttl <= 0) {
        this.buffer.splice(i, 1);
      }
    }
  }

  public consume(action: InputAction): boolean {
    for (let i = 0; i < this.buffer.length; i++) {
      if (this.buffer[i].action === action) {
        this.buffer.splice(i, 1);
        return true;
      }
    }
    return false;
  }

  public clear(): void {
    this.buffer.length = 0;
  }
}

export class InputManager {
  private keys = new Set<string>();
  private buffers: [PlayerInputBuffer, PlayerInputBuffer] = [
    new PlayerInputBuffer(),
    new PlayerInputBuffer(),
  ];

  private joysticks: [JoystickState, JoystickState] = [
    {
      player: 0,
      baseX: 165,
      baseY: 560,
      knobX: 165,
      knobY: 560,
      radius: 68,
      pointerId: null,
      dirX: 0,
      dirY: 0,
    },
    {
      player: 1,
      baseX: 775,
      baseY: 560,
      knobX: 775,
      knobY: 560,
      radius: 56,
      pointerId: null,
      dirX: 0,
      dirY: 0,
    },
  ];

  private buttons: TouchButton[] = [];
  private isTouchDevice = false;
  private lastMode: GameMode = 'arcade';
  private canvas: HTMLCanvasElement | null = null;
  private settings: Settings;

  constructor(settings: Settings) {
    this.settings = settings;
    this.isTouchDevice =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    this.rebuildTouchLayout('arcade', settings);
  }

  public updateSettings(settings: Settings, mode: GameMode): void {
    this.settings = settings;
    this.lastMode = mode;
    this.rebuildTouchLayout(mode, settings);
  }

  public shouldShowTouchControls(): boolean {
    if (this.settings.showTouchControls === 'always') return true;
    if (this.settings.showTouchControls === 'off') return false;
    return this.isTouchDevice;
  }

  private rebuildTouchLayout(mode: GameMode, settings: Settings): void {
    const scale = clamp(settings.buttonSize, 0.75, 1.35);
    const btnR = Math.round(33 * scale);
    this.buttons = [];

    if (mode === 'versus') {
      // 2P dual touch layout: P1 on left half, P2 on right half
      this.joysticks[0].baseX = 120;
      this.joysticks[0].baseY = 575;
      this.joysticks[0].radius = Math.round(54 * scale);

      this.joysticks[1].baseX = 740;
      this.joysticks[1].baseY = 575;
      this.joysticks[1].radius = Math.round(54 * scale);

      const p1Btns: Array<[InputAction, string, number, number, string]> = [
        ['lp', 'LP', 340, 520, '#e11d48'],
        ['hp', 'HP', 420, 495, '#dc2626'],
        ['lk', 'LK', 340, 605, '#f59e0b'],
        ['hk', 'HK', 420, 580, '#ea580c'],
        ['block', 'BLK', 500, 595, '#38bdf8'],
        ['special', 'SPL', 500, 505, '#a855f7'],
      ];
      const p2Btns: Array<[InputAction, string, number, number, string]> = [
        ['lp', 'LP', 960, 520, '#e11d48'],
        ['hp', 'HP', 1040, 495, '#dc2626'],
        ['lk', 'LK', 960, 605, '#f59e0b'],
        ['hk', 'HK', 1040, 580, '#ea580c'],
        ['block', 'BLK', 1120, 595, '#38bdf8'],
        ['special', 'SPL', 1120, 505, '#a855f7'],
      ];
      for (const [action, label, x, y, color] of p1Btns) {
        this.buttons.push({
          id: `p1_${action}`,
          player: 0,
          action,
          label,
          x,
          y,
          r: Math.round(28 * scale),
          color,
          activePointers: new Set(),
        });
      }
      for (const [action, label, x, y, color] of p2Btns) {
        this.buttons.push({
          id: `p2_${action}`,
          player: 1,
          action,
          label,
          x,
          y,
          r: Math.round(28 * scale),
          color,
          activePointers: new Set(),
        });
      }
    } else {
      const swap = settings.swapTouchSides;
      this.joysticks[0].baseX = swap ? LOGICAL_WIDTH - 170 : 170;
      this.joysticks[0].baseY = 555;
      this.joysticks[0].radius = Math.round(68 * scale);

      const cx = swap ? 210 : LOGICAL_WIDTH - 210;
      const dir = swap ? 1 : -1;
      // Thumb-arc button layout
      const specs: Array<[InputAction, string, number, number, string]> = [
        ['lp', 'LP', cx + dir * 72, 505, '#e11d48'],
        ['hp', 'HP', cx - dir * 12, 468, '#dc2626'],
        ['lk', 'LK', cx + dir * 82, 598, '#f59e0b'],
        ['hk', 'HK', cx - dir * 8, 562, '#ea580c'],
        ['block', 'BLK', cx - dir * 92, 598, '#38bdf8'],
        ['special', 'SPL', cx - dir * 96, 505, '#a855f7'],
      ];
      for (const [action, label, x, y, color] of specs) {
        this.buttons.push({
          id: `p1_${action}`,
          player: 0,
          action,
          label,
          x,
          y,
          r: btnR,
          color,
          activePointers: new Set(),
        });
      }
    }
  }

  public attach(canvas: HTMLCanvasElement): () => void {
    this.canvas = canvas;

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)
      ) {
        e.preventDefault();
      }
      this.keys.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
    };

    const onBlur = () => {
      this.clearAll();
    };

    const toLogical = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((clientX - rect.left) / Math.max(1, rect.width)) * LOGICAL_WIDTH;
      const y = ((clientY - rect.top) / Math.max(1, rect.height)) * LOGICAL_HEIGHT;
      return { x, y };
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        this.isTouchDevice = true;
      }
      if (!this.shouldShowTouchControls()) return;
      const pt = toLogical(e.clientX, e.clientY);

      // Check buttons first
      let hitButton = false;
      for (const b of this.buttons) {
        if (Math.hypot(pt.x - b.x, pt.y - b.y) <= b.r * 1.25) {
          b.activePointers.add(e.pointerId);
          hitButton = true;
          try {
            navigator.vibrate?.(12);
          } catch {
            // Ignore vibrate failure
          }
          break;
        }
      }

      if (!hitButton) {
        // Floating virtual joystick in player's movement zone
        const joyCount = this.lastMode === 'versus' ? 2 : 1;
        for (let i = 0; i < joyCount; i++) {
          const j = this.joysticks[i];
          const inZone =
            this.lastMode === 'versus'
              ? i === 0
                ? pt.x < 310
                : pt.x >= 640 && pt.x < 920
              : this.settings.swapTouchSides
              ? pt.x > LOGICAL_WIDTH * 0.55
              : pt.x < LOGICAL_WIDTH * 0.45;
          if (j.pointerId === null && inZone && pt.y > 280) {
            j.pointerId = e.pointerId;
            j.baseX = clamp(pt.x, 80, LOGICAL_WIDTH - 80);
            j.baseY = clamp(pt.y, 380, LOGICAL_HEIGHT - 80);
            j.knobX = j.baseX;
            j.knobY = j.baseY;
            j.dirX = 0;
            j.dirY = 0;
            break;
          }
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const pt = toLogical(e.clientX, e.clientY);
      for (const j of this.joysticks) {
        if (j.pointerId === e.pointerId) {
          const dx = pt.x - j.baseX;
          const dy = pt.y - j.baseY;
          const dist = Math.hypot(dx, dy);
          const maxR = j.radius;
          if (dist > maxR) {
            j.knobX = j.baseX + (dx / dist) * maxR;
            j.knobY = j.baseY + (dy / dist) * maxR;
          } else {
            j.knobX = pt.x;
            j.knobY = pt.y;
          }
          const dead = maxR * 0.25;
          j.dirX = Math.abs(dx) > dead ? Math.sign(dx) : 0;
          j.dirY = Math.abs(dy) > dead ? Math.sign(dy) : 0;
        }
      }
    };

    const releasePointer = (e: PointerEvent) => {
      for (const b of this.buttons) {
        b.activePointers.delete(e.pointerId);
      }
      for (const j of this.joysticks) {
        if (j.pointerId === e.pointerId) {
          j.pointerId = null;
          j.dirX = 0;
          j.dirY = 0;
          j.knobX = j.baseX;
          j.knobY = j.baseY;
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', releasePointer);
    window.addEventListener('pointercancel', releasePointer);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', releasePointer);
      window.removeEventListener('pointercancel', releasePointer);
      this.canvas = null;
    };
  }

  public clearAll(): void {
    this.keys.clear();
    this.buffers[0].clear();
    this.buffers[1].clear();
    for (const b of this.buttons) b.activePointers.clear();
    for (const j of this.joysticks) {
      j.pointerId = null;
      j.dirX = 0;
      j.dirY = 0;
      j.knobX = j.baseX;
      j.knobY = j.baseY;
    }
  }

  public samplePlayer(playerIndex: 0 | 1, mode: GameMode): InputSnapshot {
    const snap: InputSnapshot = {
      left: false,
      right: false,
      up: false,
      down: false,
      lp: false,
      hp: false,
      lk: false,
      hk: false,
      block: false,
      special: false,
    };

    if (playerIndex === 0) {
      // P1 keyboard: WASD (+ Arrows in 1P/Training) + U/I/J/K/L/O
      snap.left = this.keys.has('KeyA') || (mode !== 'versus' && this.keys.has('ArrowLeft'));
      snap.right = this.keys.has('KeyD') || (mode !== 'versus' && this.keys.has('ArrowRight'));
      snap.up = this.keys.has('KeyW') || (mode !== 'versus' && this.keys.has('ArrowUp'));
      snap.down = this.keys.has('KeyS') || (mode !== 'versus' && this.keys.has('ArrowDown'));

      snap.lp = this.keys.has('KeyU') || this.keys.has('KeyF');
      snap.hp = this.keys.has('KeyI') || this.keys.has('KeyG');
      snap.lk = this.keys.has('KeyJ') || this.keys.has('KeyC');
      snap.hk = this.keys.has('KeyK') || this.keys.has('KeyV');
      snap.block = this.keys.has('KeyL') || this.keys.has('ShiftLeft');
      snap.special = this.keys.has('KeyO') || this.keys.has('Space');
    } else if (mode === 'versus') {
      // P2 keyboard: Arrow keys + Numpad / punctuation keys
      snap.left = this.keys.has('ArrowLeft');
      snap.right = this.keys.has('ArrowRight');
      snap.up = this.keys.has('ArrowUp');
      snap.down = this.keys.has('ArrowDown');

      snap.lp = this.keys.has('Numpad1') || this.keys.has('Comma');
      snap.hp = this.keys.has('Numpad2') || this.keys.has('Period');
      snap.lk = this.keys.has('Numpad4') || this.keys.has('Slash');
      snap.hk = this.keys.has('Numpad5') || this.keys.has('Semicolon');
      snap.block = this.keys.has('Numpad6') || this.keys.has('Quote');
      snap.special = this.keys.has('Numpad3') || this.keys.has('Enter');
    }

    // Touch controls
    const joy = this.joysticks[playerIndex];
    if (joy.dirX < 0) snap.left = true;
    if (joy.dirX > 0) snap.right = true;
    if (joy.dirY < 0) snap.up = true;
    if (joy.dirY > 0) snap.down = true;

    for (const b of this.buttons) {
      if (b.player === playerIndex && b.activePointers.size > 0) {
        snap[b.action] = true;
      }
    }

    // Optional Gamepad API support
    if (typeof navigator !== 'undefined' && navigator.getGamepads) {
      const pads = navigator.getGamepads();
      const pad = pads[playerIndex];
      if (pad) {
        const axX = pad.axes[0] ?? 0;
        const axY = pad.axes[1] ?? 0;
        if (axX < -0.35 || pad.buttons[14]?.pressed) snap.left = true;
        if (axX > 0.35 || pad.buttons[15]?.pressed) snap.right = true;
        if (axY < -0.45 || pad.buttons[12]?.pressed) snap.up = true;
        if (axY > 0.45 || pad.buttons[13]?.pressed) snap.down = true;
        if (pad.buttons[2]?.pressed) snap.lp = true;
        if (pad.buttons[3]?.pressed) snap.hp = true;
        if (pad.buttons[0]?.pressed) snap.lk = true;
        if (pad.buttons[1]?.pressed) snap.hk = true;
        if (pad.buttons[4]?.pressed || pad.buttons[5]?.pressed) snap.block = true;
        if (pad.buttons[7]?.pressed) snap.special = true;
      }
    }

    this.buffers[playerIndex].pushSnapshot(snap);
    return snap;
  }

  public pushAISnapshot(playerIndex: 0 | 1, snap: InputSnapshot): void {
    this.buffers[playerIndex].pushSnapshot(snap);
  }

  public consumeAction(playerIndex: 0 | 1, action: InputAction): boolean {
    return this.buffers[playerIndex].consume(action);
  }

  public getHistory(playerIndex: 0 | 1): string[] {
    return this.buffers[playerIndex].history;
  }

  public renderTouchControls(ctx: CanvasRenderingContext2D, mode: GameMode): void {
    if (!this.shouldShowTouchControls()) return;
    const alpha = clamp(this.settings.buttonOpacity, 0.25, 0.95);

    const joyCount = mode === 'versus' ? 2 : 1;
    for (let i = 0; i < joyCount; i++) {
      const j = this.joysticks[i];
      ctx.save();
      ctx.globalAlpha = alpha * 0.85;
      ctx.fillStyle = 'rgba(15, 12, 16, 0.55)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(j.baseX, j.baseY, j.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Directional ticks
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.beginPath();
      ctx.arc(j.baseX, j.baseY - j.radius * 0.65, 3, 0, Math.PI * 2);
      ctx.arc(j.baseX, j.baseY + j.radius * 0.65, 3, 0, Math.PI * 2);
      ctx.arc(j.baseX - j.radius * 0.65, j.baseY, 3, 0, Math.PI * 2);
      ctx.arc(j.baseX + j.radius * 0.65, j.baseY, 3, 0, Math.PI * 2);
      ctx.fill();

      // Knob
      ctx.fillStyle = j.pointerId !== null ? 'rgba(225, 29, 72, 0.82)' : 'rgba(245, 238, 226, 0.45)';
      ctx.beginPath();
      ctx.arc(j.knobX, j.knobY, j.radius * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const b of this.buttons) {
      const pressed = b.activePointers.size > 0;
      ctx.save();
      ctx.globalAlpha = pressed ? Math.min(1, alpha + 0.25) : alpha;
      ctx.fillStyle = pressed ? b.color : 'rgba(15, 12, 16, 0.62)';
      ctx.strokeStyle = b.color;
      ctx.lineWidth = pressed ? 3.5 : 2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, pressed ? b.r * 0.94 : b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${Math.round(b.r * 0.48)}px Impact, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.label, b.x, b.y + 1);
      ctx.restore();
    }
  }
}

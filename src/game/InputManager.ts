export class InputManager {
  private keys = new Set<string>();
  private justPressed = new Set<string>();
  private mouseDeltaX = 0;
  private mouseDeltaY = 0;
  private wheelDelta = 0;
  private rightMouseDown = false;
  private leftMouseDown = false;
  private canvas: HTMLCanvasElement;

  // Touch camera orbit state (on canvas background)
  private camTouchId: number | null = null;
  private lastTouchX = 0;
  private lastTouchY = 0;
  private touchDragging = false;

  // Virtual mobile control state (set by HudManager touch controls)
  public virtualJoyX = 0; // -1..1 (right positive)
  public virtualJoyY = 0; // -1..1 (up/forward positive)
  public virtualSprint = false;
  public virtualHandbrake = false;
  public virtualGas = false;
  public virtualBrake = false;
  private virtualTriggers = new Set<string>();

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.bindEvents();
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    this.canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: true });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // Touch camera orbit directly on canvas
    this.canvas.addEventListener('touchstart', this.onTouchStart, { passive: false });
    this.canvas.addEventListener('touchmove', this.onTouchMove, { passive: false });
    this.canvas.addEventListener('touchend', this.onTouchEnd);
    this.canvas.addEventListener('touchcancel', this.onTouchEnd);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Tab'
    ) {
      e.preventDefault();
    }
    if (!this.keys.has(code)) {
      this.justPressed.add(code);
    }
    this.keys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.justPressed.clear();
    this.rightMouseDown = false;
    this.leftMouseDown = false;
    this.camTouchId = null;
    this.touchDragging = false;
    this.clearVirtual();
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (e.button === 2) this.rightMouseDown = true;
    if (e.button === 0) this.leftMouseDown = true;
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 2) this.rightMouseDown = false;
    if (e.button === 0) this.leftMouseDown = false;
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (document.pointerLockElement === this.canvas || this.rightMouseDown || this.leftMouseDown) {
      this.mouseDeltaX += e.movementX;
      this.mouseDeltaY += e.movementY;
    }
  };

  private onWheel = (e: WheelEvent): void => {
    this.wheelDelta += e.deltaY;
  };

  private onTouchStart = (e: TouchEvent): void => {
    if (this.camTouchId !== null) return;
    if (e.changedTouches.length > 0) {
      const t = e.changedTouches[0];
      this.camTouchId = t.identifier;
      this.lastTouchX = t.clientX;
      this.lastTouchY = t.clientY;
      this.touchDragging = true;
    }
  };

  private onTouchMove = (e: TouchEvent): void => {
    if (this.camTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === this.camTouchId) {
        e.preventDefault();
        this.mouseDeltaX += (t.clientX - this.lastTouchX) * 1.45;
        this.mouseDeltaY += (t.clientY - this.lastTouchY) * 1.3;
        this.lastTouchX = t.clientX;
        this.lastTouchY = t.clientY;
        break;
      }
    }
  };

  private onTouchEnd = (e: TouchEvent): void => {
    if (this.camTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === this.camTouchId) {
        this.camTouchId = null;
        this.touchDragging = false;
        break;
      }
    }
  };

  public triggerVirtual(action: 'interact' | 'use' | 'jump' | 'horn' | 'reset'): void {
    this.virtualTriggers.add(action);
  }

  public consumeVirtual(action: 'interact' | 'use' | 'jump' | 'horn' | 'reset'): boolean {
    if (this.virtualTriggers.has(action)) {
      this.virtualTriggers.delete(action);
      return true;
    }
    return false;
  }

  public clearVirtual(): void {
    this.virtualJoyX = 0;
    this.virtualJoyY = 0;
    this.virtualSprint = false;
    this.virtualHandbrake = false;
    this.virtualGas = false;
    this.virtualBrake = false;
    this.virtualTriggers.clear();
  }

  isDown(code: string): boolean {
    return this.keys.has(code);
  }

  wasPressed(code: string): boolean {
    return this.justPressed.has(code);
  }

  consumeMouse(): { dx: number; dy: number; wheel: number; dragging: boolean } {
    const out = {
      dx: this.mouseDeltaX,
      dy: this.mouseDeltaY,
      wheel: this.wheelDelta,
      dragging:
        document.pointerLockElement === this.canvas ||
        this.rightMouseDown ||
        this.leftMouseDown ||
        this.touchDragging,
    };
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    this.wheelDelta = 0;
    return out;
  }

  endFrame(): void {
    this.justPressed.clear();
    this.virtualTriggers.clear();
  }

  get moveForward(): number {
    const kb =
      (this.isDown('KeyW') || this.isDown('ArrowUp') ? 1 : 0) -
      (this.isDown('KeyS') || this.isDown('ArrowDown') ? 1 : 0);
    const pedals = (this.virtualGas ? 1 : 0) - (this.virtualBrake ? 1 : 0);
    if (Math.abs(pedals) > 0) return pedals;
    if (Math.abs(this.virtualJoyY) > 0.08) return this.virtualJoyY;
    return kb;
  }

  get moveRight(): number {
    const kb =
      (this.isDown('KeyD') || this.isDown('ArrowRight') ? 1 : 0) -
      (this.isDown('KeyA') || this.isDown('ArrowLeft') ? 1 : 0);
    if (Math.abs(this.virtualJoyX) > 0.08) return this.virtualJoyX;
    return kb;
  }

  get sprint(): boolean {
    return this.isDown('ShiftLeft') || this.isDown('ShiftRight') || this.virtualSprint;
  }

  get handbrake(): boolean {
    return this.isDown('Space') || this.virtualHandbrake;
  }
}

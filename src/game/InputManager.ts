export class InputManager {
  private keys = new Set<string>();
  private justPressed = new Set<string>();
  private mouseDeltaX = 0;
  private mouseDeltaY = 0;
  private wheelDelta = 0;
  private rightMouseDown = false;
  private leftMouseDown = false;
  private canvas: HTMLCanvasElement;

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
        document.pointerLockElement === this.canvas || this.rightMouseDown || this.leftMouseDown,
    };
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    this.wheelDelta = 0;
    return out;
  }

  endFrame(): void {
    this.justPressed.clear();
  }

  get moveForward(): number {
    return (this.isDown('KeyW') || this.isDown('ArrowUp') ? 1 : 0) -
      (this.isDown('KeyS') || this.isDown('ArrowDown') ? 1 : 0);
  }

  get moveRight(): number {
    return (this.isDown('KeyD') || this.isDown('ArrowRight') ? 1 : 0) -
      (this.isDown('KeyA') || this.isDown('ArrowLeft') ? 1 : 0);
  }

  get sprint(): boolean {
    return this.isDown('ShiftLeft') || this.isDown('ShiftRight');
  }

  get handbrake(): boolean {
    return this.isDown('Space');
  }
}

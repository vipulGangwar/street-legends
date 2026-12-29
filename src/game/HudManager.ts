import * as THREE from 'three';
import {
  BEACH_START_X,
  BEACH_WIDTH,
  CITY_MAX_X,
  CITY_MIN_X,
  CITY_MIN_Z,
  GRID_BLOCKS,
  OCEAN_START_X,
  ROAD_WIDTH,
  roadCenterCoord,
} from './config';
import { InputManager } from './InputManager';
import { BuildingFootprint, HudSnapshot } from './types';

export class HudManager {
  private root: HTMLElement;
  private input: InputManager;
  private titleEl!: HTMLElement;
  private playHudEl!: HTMLElement;
  private statusOverlayEl!: HTMLElement;
  private statusTitleEl!: HTMLElement;
  private statusSubEl!: HTMLElement;
  private starsEl!: HTMLElement;
  private evadeBarWrap!: HTMLElement;
  private evadeBarFill!: HTMLElement;
  private cashEl!: HTMLElement;
  private districtEl!: HTMLElement;
  private healthFill!: HTMLElement;
  private staminaFill!: HTMLElement;
  private speedWrap!: HTMLElement;
  private speedVal!: HTMLElement;
  private gearVal!: HTMLElement;
  private vehicleNameEl!: HTMLElement;
  private promptEl!: HTMLElement;
  private toastEl!: HTMLElement;
  private missionCardEl!: HTMLElement;
  private missionTitleEl!: HTMLElement;
  private missionTimerEl!: HTMLElement;
  private missionSubEl!: HTMLElement;
  private bustedWrap!: HTMLElement;
  private bustedFill!: HTMLElement;
  private aiBadgeEl!: HTMLElement;
  private aiBtn!: HTMLButtonElement;
  private muteBtn!: HTMLButtonElement;
  private padBtn!: HTMLButtonElement;
  private touchLayer!: HTMLElement;
  private joyBase!: HTMLElement;
  private joyKnob!: HTMLElement;
  private footActions!: HTMLElement;
  private carActions!: HTMLElement;
  private btnEnterCar!: HTMLButtonElement;
  private minimapCanvas!: HTMLCanvasElement;
  private minimapCtx!: CanvasRenderingContext2D;
  private labelsLayer!: HTMLElement;
  private footprints: BuildingFootprint[] = [];
  private joyTouchId: number | null = null;

  public onStartClick: (() => void) | null = null;
  public onRestartClick: (() => void) | null = null;
  public onToggleMute: (() => void) | null = null;
  public onToggleAiLabels: (() => void) | null = null;
  public onToggleTouchControls: (() => void) | null = null;

  constructor(root: HTMLElement, footprints: BuildingFootprint[], input: InputManager) {
    this.root = root;
    this.footprints = footprints;
    this.input = input;
    this.buildDom();
    this.bindTouchControls();
  }

  private buildDom(): void {
    this.root.innerHTML = `
      <!-- Title Overlay -->
      <div class="sl-title-overlay" id="sl-title">
        <div class="sl-title-card">
          <div class="sl-eyebrow">BAREILLY, UP · OPEN WORLD 3D</div>
          <h1 class="sl-logo">STREET<br /><span>LEGENDS</span></h1>
          <p class="sl-subtitle">Cruise from <strong>Jhumka Tiraha</strong> to <strong>Civil Lines</strong>, <strong>Kutubkhana Bazaar</strong>, <strong>Bareilly Junction</strong> &amp; <strong>Ramganga Ghat</strong>. Outsmart AI traffic, pedestrians &amp; UP Police 112.</p>
          <button class="sl-btn-play" id="sl-btn-play">PLAY</button>
          <div class="sl-controls-grid">
            <div><span>WASD</span> Move / Drive</div>
            <div><span>F / E</span> Enter / Exit Car</div>
            <div><span>SHIFT</span> Sprint</div>
            <div><span>SPACE</span> Jump / Drift</div>
            <div><span>H</span> Horn (Scare NPCs)</div>
            <div><span>TAB</span> AI Brain Overlay</div>
            <div><span>MOBILE</span> Touch Joystick &amp; Pedals</div>
            <div><span>M</span> Mute Audio</div>
          </div>
        </div>
      </div>

      <!-- Active Gameplay HUD -->
      <div class="sl-hud" id="sl-hud">
        <div class="sl-top-right">
          <div class="sl-toolbar">
            <button class="sl-icon-btn" id="sl-pad-btn" title="Toggle Touch Controls">PAD</button>
            <button class="sl-icon-btn" id="sl-ai-btn" title="Toggle AI State Labels (Tab)">AI: OFF</button>
            <button class="sl-icon-btn" id="sl-mute-btn" title="Mute / Unmute (M)">SFX</button>
          </div>
          <div class="sl-stars" id="sl-stars"></div>
          <div class="sl-evade-wrap" id="sl-evade-wrap">
            <div class="sl-evade-label">EVADING UP POLICE</div>
            <div class="sl-bar"><div class="sl-bar-fill sl-evade-fill" id="sl-evade-fill"></div></div>
          </div>
          <div class="sl-cash" id="sl-cash">₹1,250</div>
          <div class="sl-ai-badge" id="sl-ai-badge">AI: 0 fleeing · 0 curious</div>
        </div>

        <div class="sl-toast" id="sl-toast"></div>

        <div class="sl-mission-card" id="sl-mission-card">
          <div class="sl-mission-top">
            <span class="sl-mission-title" id="sl-mission-title">Jhumka Delivery</span>
            <span class="sl-mission-timer" id="sl-mission-timer">60s</span>
          </div>
          <div class="sl-mission-sub" id="sl-mission-sub">Go to Phoenix United Mall · 120m · ₹1,500</div>
        </div>

        <div class="sl-busted-wrap" id="sl-busted-wrap">
          <div class="sl-busted-label">BUSTED BY UP POLICE!</div>
          <div class="sl-bar sl-busted-bar"><div class="sl-bar-fill sl-busted-fill" id="sl-busted-fill"></div></div>
        </div>

        <div class="sl-prompt" id="sl-prompt"></div>

        <div class="sl-bottom-left" id="sl-minimap-dock">
          <div class="sl-district-pill" id="sl-district">Civil Lines</div>
          <div class="sl-minimap-frame">
            <canvas id="sl-minimap" width="176" height="176"></canvas>
            <div class="sl-minimap-n">N</div>
          </div>
          <div class="sl-bars">
            <div class="sl-bar-row">
              <span>HP</span>
              <div class="sl-bar"><div class="sl-bar-fill sl-hp-fill" id="sl-hp-fill"></div></div>
            </div>
            <div class="sl-bar-row">
              <span>SP</span>
              <div class="sl-bar"><div class="sl-bar-fill sl-sp-fill" id="sl-sp-fill"></div></div>
            </div>
          </div>
        </div>

        <div class="sl-bottom-right" id="sl-speed-wrap">
          <div class="sl-veh-name" id="sl-veh-name">BAREILLY GT</div>
          <div class="sl-speed-row">
            <span class="sl-speed-val" id="sl-speed-val">0</span>
            <span class="sl-speed-unit">KM/H</span>
            <span class="sl-gear" id="sl-gear">N</span>
          </div>
        </div>

        <!-- Mobile Touch Controls Overlay -->
        <div class="sl-touch-layer" id="sl-touch-layer">
          <div class="sl-joy-base" id="sl-joy-base">
            <div class="sl-joy-knob" id="sl-joy-knob"></div>
          </div>

          <div class="sl-touch-actions" id="sl-foot-actions">
            <button class="sl-tbtn sl-tbtn-accent" id="sl-tbtn-enter">CAR</button>
            <button class="sl-tbtn sl-tbtn-use" id="sl-tbtn-use">USE</button>
            <button class="sl-tbtn" id="sl-tbtn-jump">JUMP</button>
            <button class="sl-tbtn" id="sl-tbtn-sprint">RUN</button>
          </div>

          <div class="sl-touch-actions sl-car-actions" id="sl-car-actions">
            <div class="sl-car-row-top">
              <button class="sl-tbtn sl-tbtn-sm" id="sl-tbtn-horn">HORN</button>
              <button class="sl-tbtn sl-tbtn-sm sl-tbtn-exit" id="sl-tbtn-exit">EXIT</button>
            </div>
            <div class="sl-car-row-mid">
              <button class="sl-tbtn sl-tbtn-brake" id="sl-tbtn-brake">BRK</button>
              <button class="sl-tbtn sl-tbtn-drift" id="sl-tbtn-drift">DRIFT</button>
              <button class="sl-tbtn sl-tbtn-gas" id="sl-tbtn-gas">GAS</button>
            </div>
          </div>
        </div>

        <div class="sl-labels-layer" id="sl-labels-layer"></div>
      </div>

      <!-- Busted / Wasted Overlay -->
      <div class="sl-status-overlay" id="sl-status-overlay">
        <div class="sl-status-title" id="sl-status-title">BUSTED</div>
        <div class="sl-status-sub" id="sl-status-sub">UP Police caught up to you.</div>
        <button class="sl-btn-play" id="sl-btn-restart">RESPAWN</button>
      </div>
    `;

    this.titleEl = this.root.querySelector('#sl-title')!;
    this.playHudEl = this.root.querySelector('#sl-hud')!;
    this.statusOverlayEl = this.root.querySelector('#sl-status-overlay')!;
    this.statusTitleEl = this.root.querySelector('#sl-status-title')!;
    this.statusSubEl = this.root.querySelector('#sl-status-sub')!;
    this.starsEl = this.root.querySelector('#sl-stars')!;
    this.evadeBarWrap = this.root.querySelector('#sl-evade-wrap')!;
    this.evadeBarFill = this.root.querySelector('#sl-evade-fill')!;
    this.cashEl = this.root.querySelector('#sl-cash')!;
    this.districtEl = this.root.querySelector('#sl-district')!;
    this.healthFill = this.root.querySelector('#sl-hp-fill')!;
    this.staminaFill = this.root.querySelector('#sl-sp-fill')!;
    this.speedWrap = this.root.querySelector('#sl-speed-wrap')!;
    this.speedVal = this.root.querySelector('#sl-speed-val')!;
    this.gearVal = this.root.querySelector('#sl-gear')!;
    this.vehicleNameEl = this.root.querySelector('#sl-veh-name')!;
    this.promptEl = this.root.querySelector('#sl-prompt')!;
    this.toastEl = this.root.querySelector('#sl-toast')!;
    this.missionCardEl = this.root.querySelector('#sl-mission-card')!;
    this.missionTitleEl = this.root.querySelector('#sl-mission-title')!;
    this.missionTimerEl = this.root.querySelector('#sl-mission-timer')!;
    this.missionSubEl = this.root.querySelector('#sl-mission-sub')!;
    this.bustedWrap = this.root.querySelector('#sl-busted-wrap')!;
    this.bustedFill = this.root.querySelector('#sl-busted-fill')!;
    this.aiBadgeEl = this.root.querySelector('#sl-ai-badge')!;
    this.aiBtn = this.root.querySelector('#sl-ai-btn')!;
    this.muteBtn = this.root.querySelector('#sl-mute-btn')!;
    this.padBtn = this.root.querySelector('#sl-pad-btn')!;
    this.touchLayer = this.root.querySelector('#sl-touch-layer')!;
    this.joyBase = this.root.querySelector('#sl-joy-base')!;
    this.joyKnob = this.root.querySelector('#sl-joy-knob')!;
    this.footActions = this.root.querySelector('#sl-foot-actions')!;
    this.carActions = this.root.querySelector('#sl-car-actions')!;
    this.btnEnterCar = this.root.querySelector('#sl-tbtn-enter')!;
    this.minimapCanvas = this.root.querySelector('#sl-minimap')!;
    this.minimapCtx = this.minimapCanvas.getContext('2d')!;
    this.labelsLayer = this.root.querySelector('#sl-labels-layer')!;

    this.starsEl.innerHTML = Array.from({ length: 5 })
      .map(() => `<span class="sl-star">★</span>`)
      .join('');

    this.root.querySelector('#sl-btn-play')!.addEventListener('click', () => {
      this.onStartClick?.();
    });
    this.root.querySelector('#sl-btn-restart')!.addEventListener('click', () => {
      this.onRestartClick?.();
    });
    this.aiBtn.addEventListener('click', () => {
      this.onToggleAiLabels?.();
    });
    this.muteBtn.addEventListener('click', () => {
      this.onToggleMute?.();
    });
    this.padBtn.addEventListener('click', () => {
      this.onToggleTouchControls?.();
    });
  }

  private bindTouchControls(): void {
    // Virtual Analog Joystick (multi-touch + pointer safe)
    const updateJoy = (clientX: number, clientY: number) => {
      const rect = this.joyBase.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = rect.width * 0.38;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      this.joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.input.virtualJoyX = dx / maxR;
      this.input.virtualJoyY = -dy / maxR;
    };

    const resetJoy = () => {
      this.joyTouchId = null;
      this.joyKnob.style.transform = 'translate(0px, 0px)';
      this.input.virtualJoyX = 0;
      this.input.virtualJoyY = 0;
    };

    this.joyBase.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        const t = e.changedTouches[0];
        this.joyTouchId = t.identifier;
        updateJoy(t.clientX, t.clientY);
      },
      { passive: false }
    );
    this.joyBase.addEventListener(
      'touchmove',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === this.joyTouchId) {
            updateJoy(t.clientX, t.clientY);
            break;
          }
        }
      },
      { passive: false }
    );
    this.joyBase.addEventListener('touchend', (e) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === this.joyTouchId) resetJoy();
      }
    });
    this.joyBase.addEventListener('touchcancel', resetJoy);

    // Also allow mouse dragging the joystick when testing PAD mode on desktop
    let mouseJoy = false;
    this.joyBase.addEventListener('mousedown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      mouseJoy = true;
      updateJoy(e.clientX, e.clientY);
    });
    window.addEventListener('mousemove', (e) => {
      if (mouseJoy) updateJoy(e.clientX, e.clientY);
    });
    window.addEventListener('mouseup', () => {
      if (mouseJoy) {
        mouseJoy = false;
        resetJoy();
      }
    });

    const bindHold = (selector: string, onChange: (down: boolean) => void) => {
      const btn = this.root.querySelector(selector) as HTMLButtonElement;
      const start = (e: Event) => {
        e.preventDefault();
        e.stopPropagation();
        btn.classList.add('is-pressed');
        onChange(true);
      };
      const end = (e: Event) => {
        e.preventDefault();
        e.stopPropagation();
        btn.classList.remove('is-pressed');
        onChange(false);
      };
      btn.addEventListener('touchstart', start, { passive: false });
      btn.addEventListener('touchend', end, { passive: false });
      btn.addEventListener('touchcancel', end, { passive: false });
      btn.addEventListener('mousedown', start);
      btn.addEventListener('mouseup', end);
      btn.addEventListener('mouseleave', end);
    };

    const bindTap = (selector: string, action: 'interact' | 'use' | 'jump' | 'horn') => {
      const btn = this.root.querySelector(selector) as HTMLButtonElement;
      const tap = (e: Event) => {
        e.preventDefault();
        e.stopPropagation();
        this.input.triggerVirtual(action);
      };
      btn.addEventListener('touchstart', tap, { passive: false });
      btn.addEventListener('mousedown', tap);
    };

    bindHold('#sl-tbtn-sprint', (v) => (this.input.virtualSprint = v));
    bindHold('#sl-tbtn-gas', (v) => (this.input.virtualGas = v));
    bindHold('#sl-tbtn-brake', (v) => (this.input.virtualBrake = v));
    bindHold('#sl-tbtn-drift', (v) => (this.input.virtualHandbrake = v));

    bindTap('#sl-tbtn-enter', 'interact');
    bindTap('#sl-tbtn-use', 'use');
    bindTap('#sl-tbtn-exit', 'interact');
    bindTap('#sl-tbtn-jump', 'jump');
    bindTap('#sl-tbtn-horn', 'horn');
  }

  public update(snap: HudSnapshot, camera: THREE.Camera): void {
    this.titleEl.classList.toggle('is-visible', snap.mode === 'TITLE');
    this.playHudEl.classList.toggle('is-visible', snap.mode === 'PLAYING');
    this.root.classList.toggle('is-touch-mode', snap.touchControlsEnabled);

    const showEnd = snap.mode === 'BUSTED' || snap.mode === 'WASTED';
    this.statusOverlayEl.classList.toggle('is-visible', showEnd);
    if (showEnd) {
      this.statusTitleEl.textContent = snap.mode;
      this.statusTitleEl.className =
        'sl-status-title ' + (snap.mode === 'BUSTED' ? 'is-busted' : 'is-wasted');
      this.statusSubEl.textContent =
        snap.mode === 'BUSTED'
          ? 'UP Police 112 boxed you in. Tap Respawn or press Space to play again.'
          : 'You were knocked out. Tap Respawn or press Space to jump back in.';
    }

    if (snap.mode !== 'PLAYING') {
      this.labelsLayer.innerHTML = '';
      return;
    }

    // Touch controls visibility & context switch
    this.touchLayer.classList.toggle('is-visible', snap.touchControlsEnabled);
    this.footActions.style.display = snap.inVehicle ? 'none' : 'grid';
    this.carActions.style.display = snap.inVehicle ? 'flex' : 'none';
    this.btnEnterCar.classList.toggle('is-ready', snap.nearVehicle);

    this.padBtn.classList.toggle('is-on', snap.touchControlsEnabled);
    this.padBtn.textContent = snap.touchControlsEnabled ? 'PAD: ON' : 'PAD';

    // Stars
    const starNodes = this.starsEl.querySelectorAll('.sl-star');
    starNodes.forEach((node, idx) => {
      const active = idx < snap.wantedStars;
      node.classList.toggle('is-active', active);
      node.classList.toggle('is-evading', active && snap.evading);
    });

    this.evadeBarWrap.classList.toggle('is-visible', snap.wantedStars > 0 && snap.evading);
    this.evadeBarFill.style.width = `${Math.round(snap.evadeProgress * 100)}%`;

    this.cashEl.textContent = `₹${snap.cash.toLocaleString('en-IN')}`;
    this.districtEl.textContent = snap.district;
    this.healthFill.style.width = `${Math.max(0, Math.min(100, (snap.health / snap.maxHealth) * 100))}%`;
    this.staminaFill.style.width = `${Math.max(0, Math.min(100, snap.stamina))}%`;

    this.aiBtn.textContent = snap.showAiLabels ? 'AI: ON' : 'AI: OFF';
    this.aiBtn.classList.toggle('is-on', snap.showAiLabels);
    this.muteBtn.textContent = snap.muted ? 'MUTE' : 'SFX';
    this.muteBtn.classList.toggle('is-muted', snap.muted);

    this.aiBadgeEl.textContent = `AI: ${snap.npcStats.fleeing} fleeing · ${snap.npcStats.curious} curious · ${snap.npcStats.confronting} aggro · ${snap.activePoliceCount} units`;

    this.speedWrap.classList.toggle('is-visible', snap.inVehicle);
    if (snap.inVehicle) {
      this.vehicleNameEl.textContent = snap.vehicleName.toUpperCase();
      this.speedVal.textContent = String(Math.round(Math.abs(snap.speedKmh)));
      this.gearVal.textContent = snap.gear;
    }

    this.promptEl.classList.toggle('is-visible', Boolean(snap.prompt) && !snap.touchControlsEnabled);
    if (snap.prompt) this.promptEl.textContent = snap.prompt;

    this.toastEl.classList.toggle('is-visible', Boolean(snap.toast));
    if (snap.toast) this.toastEl.textContent = snap.toast;

    this.missionCardEl.classList.toggle('is-visible', Boolean(snap.mission));
    if (snap.mission) {
      this.missionTitleEl.textContent = `#${snap.mission.missionNumber} ${snap.mission.title}`;
      this.missionTimerEl.textContent = `${snap.mission.timeLeft}s`;
      this.missionSubEl.textContent = `${snap.mission.targetName} · ${snap.mission.distanceM}m · ₹${snap.mission.reward.toLocaleString('en-IN')}`;
    }

    this.bustedWrap.classList.toggle('is-visible', snap.bustedProgress > 0.02);
    this.bustedFill.style.width = `${Math.round(snap.bustedProgress * 100)}%`;

    this.drawMinimap(snap);
    this.drawAiLabels(snap, camera);
  }

  private drawMinimap(snap: HudSnapshot): void {
    const ctx = this.minimapCtx;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const scale = 0.62;

    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, cx - 2, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = '#1b2230';
    ctx.fillRect(0, 0, w, h);

    const toMap = (wx: number, wz: number) => ({
      x: cx + (wx - snap.playerPos.x) * scale,
      y: cy + (wz - snap.playerPos.z) * scale,
    });

    // Ramganga riverbank & water
    const bankStart = toMap(BEACH_START_X, CITY_MIN_Z - 200);
    ctx.fillStyle = '#c4ac7f';
    ctx.fillRect(bankStart.x, bankStart.y, BEACH_WIDTH * scale, 1000 * scale);

    const riverStart = toMap(OCEAN_START_X, CITY_MIN_Z - 200);
    ctx.fillStyle = '#1d788c';
    ctx.fillRect(riverStart.x, riverStart.y, 400 * scale, 1000 * scale);

    // Roads
    ctx.fillStyle = '#3b4254';
    const roadCount = GRID_BLOCKS + 1;
    const span = (CITY_MAX_X - CITY_MIN_X) * scale;
    const rwPx = ROAD_WIDTH * scale;
    for (let i = 0; i < roadCount; i++) {
      const rx = roadCenterCoord(i);
      const pTop = toMap(rx - ROAD_WIDTH / 2, CITY_MIN_Z);
      ctx.fillRect(pTop.x, pTop.y, rwPx, span);
      const rz = roadCenterCoord(i);
      const pLeft = toMap(CITY_MIN_X, rz - ROAD_WIDTH / 2);
      ctx.fillRect(pLeft.x, pLeft.y, span, rwPx);
    }

    // Building footprints
    ctx.fillStyle = '#2a3244';
    for (const b of this.footprints) {
      const p = toMap(b.x - b.w / 2, b.z - b.d / 2);
      ctx.fillRect(p.x, p.y, b.w * scale, b.d * scale);
    }

    // Bareilly Landmark badges on the radar!
    ctx.font = 'bold 8px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const lm of snap.landmarks) {
      const p = toMap(lm.x, lm.z);
      if (p.x < -10 || p.x > w + 10 || p.y < -10 || p.y > h + 10) continue;
      ctx.fillStyle = lm.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#101420';
      ctx.fillText(lm.shortLabel, p.x, p.y + 0.5);
    }

    // Active Mission GPS line + pulsing golden waypoint
    if (snap.mission) {
      const mp = toMap(snap.mission.targetX, snap.mission.targetZ);
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 212, 59, 0.85)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(mp.x, mp.y);
      ctx.stroke();
      ctx.setLineDash([]);
      // Clamp pin to minimap edge if off-radar so player always knows direction
      const dx = mp.x - cx;
      const dy = mp.y - cy;
      const d = Math.hypot(dx, dy);
      const maxR = cx - 10;
      const px = d > maxR ? cx + (dx / d) * maxR : mp.x;
      const py = d > maxR ? cy + (dy / d) * maxR : mp.y;
      ctx.fillStyle = '#ffd43b';
      ctx.strokeStyle = '#101420';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // AI NPC dots
    for (const n of snap.npcBlips) {
      const p = toMap(n.x, n.z);
      if (p.x < 0 || p.x > w || p.y < 0 || p.y > h) continue;
      ctx.fillStyle =
        n.state === 'FLEE'
          ? '#ff922b'
          : n.state === 'CONFRONT'
            ? '#ff3366'
            : n.state === 'CURIOUS'
              ? '#ffd43b'
              : 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Traffic blips
    ctx.fillStyle = '#74c0fc';
    for (const t of snap.trafficBlips) {
      const p = toMap(t.x, t.z);
      if (p.x < 0 || p.x > w || p.y < 0 || p.y > h) continue;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }

    // UP Police blips
    const flash = Math.floor(performance.now() / 160) % 2 === 0;
    for (const cop of snap.policeBlips) {
      const p = toMap(cop.x, cop.z);
      ctx.fillStyle = cop.chasing ? (flash ? '#ff2244' : '#2299ff') : '#4dabf7';
      ctx.beginPath();
      ctx.arc(p.x, p.y, cop.chasing ? 4.4 : 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Player chevron
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-snap.playerPos.heading + Math.PI);
    ctx.fillStyle = '#ff9933';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5.5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5.5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  private drawAiLabels(snap: HudSnapshot, camera: THREE.Camera): void {
    if (!snap.showAiLabels || snap.debugLabels.length === 0) {
      this.labelsLayer.innerHTML = '';
      return;
    }

    const width = window.innerWidth;
    const height = window.innerHeight;
    const temp = new THREE.Vector3();
    let html = '';

    for (const item of snap.debugLabels) {
      temp.copy(item.worldPos);
      temp.project(camera);
      if (temp.z > 1 || temp.z < -1) continue;
      const sx = (temp.x * 0.5 + 0.5) * width;
      const sy = (-temp.y * 0.5 + 0.5) * height;
      if (sx < -40 || sx > width + 40 || sy < -20 || sy > height + 20) continue;
      html += `<div class="sl-ai-pill" style="transform:translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) translate(-50%,-100%);border-color:${item.color};color:${item.color}">${item.text}</div>`;
    }
    this.labelsLayer.innerHTML = html;
  }
}

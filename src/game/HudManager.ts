import * as THREE from 'three';
import {
  BEACH_START_X,
  BEACH_WIDTH,
  CITY_MAX_X,
  CITY_MAX_Z,
  CITY_MIN_X,
  CITY_MIN_Z,
  GRID_BLOCKS,
  OCEAN_START_X,
  ROAD_WIDTH,
  roadCenterCoord,
} from './config';
import { BuildingFootprint, HudSnapshot } from './types';

export class HudManager {
  private root: HTMLElement;
  private titleEl!: HTMLElement;
  private playHudEl!: HTMLElement;
  private statusOverlayEl!: HTMLElement;
  private statusTitleEl!: HTMLElement;
  private statusSubEl!: HTMLElement;
  private starsEl!: HTMLElement;
  private evadeBarWrap!: HTMLElement;
  private evadeBarFill!: HTMLElement;
  private cashEl!: HTMLElement;
  private healthFill!: HTMLElement;
  private staminaFill!: HTMLElement;
  private speedWrap!: HTMLElement;
  private speedVal!: HTMLElement;
  private gearVal!: HTMLElement;
  private vehicleNameEl!: HTMLElement;
  private promptEl!: HTMLElement;
  private toastEl!: HTMLElement;
  private bustedWrap!: HTMLElement;
  private bustedFill!: HTMLElement;
  private aiBadgeEl!: HTMLElement;
  private aiBtn!: HTMLButtonElement;
  private muteBtn!: HTMLButtonElement;
  private minimapCanvas!: HTMLCanvasElement;
  private minimapCtx!: CanvasRenderingContext2D;
  private labelsLayer!: HTMLElement;
  private footprints: BuildingFootprint[] = [];

  public onStartClick: (() => void) | null = null;
  public onRestartClick: (() => void) | null = null;
  public onToggleMute: (() => void) | null = null;
  public onToggleAiLabels: (() => void) | null = null;

  constructor(root: HTMLElement, footprints: BuildingFootprint[]) {
    this.root = root;
    this.footprints = footprints;
    this.buildDom();
  }

  private buildDom(): void {
    this.root.innerHTML = `
      <!-- Title Overlay -->
      <div class="sl-title-overlay" id="sl-title">
        <div class="sl-title-card">
          <div class="sl-eyebrow">MIAMI SUNSET OPEN WORLD</div>
          <h1 class="sl-logo">STREET<br /><span>LEGENDS</span></h1>
          <p class="sl-subtitle">Roam the sunny strip, boost rides, outsmart reactive AI pedestrians, traffic &amp; VCPD cruisers.</p>
          <button class="sl-btn-play" id="sl-btn-play">PLAY</button>
          <div class="sl-controls-grid">
            <div><span>WASD</span> Move / Drive</div>
            <div><span>F / E</span> Enter / Exit Car</div>
            <div><span>SHIFT</span> Sprint</div>
            <div><span>SPACE</span> Jump / Drift</div>
            <div><span>H</span> Horn (Scare NPCs)</div>
            <div><span>TAB</span> AI Brain Overlay</div>
            <div><span>DRAG</span> Orbit Camera</div>
            <div><span>M</span> Mute Audio</div>
          </div>
        </div>
      </div>

      <!-- Active Gameplay HUD -->
      <div class="sl-hud" id="sl-hud">
        <div class="sl-top-right">
          <div class="sl-toolbar">
            <button class="sl-icon-btn" id="sl-ai-btn" title="Toggle AI State Labels (Tab)">AI: OFF</button>
            <button class="sl-icon-btn" id="sl-mute-btn" title="Mute / Unmute (M)">SFX</button>
          </div>
          <div class="sl-stars" id="sl-stars"></div>
          <div class="sl-evade-wrap" id="sl-evade-wrap">
            <div class="sl-evade-label">EVADING POLICE</div>
            <div class="sl-bar"><div class="sl-bar-fill sl-evade-fill" id="sl-evade-fill"></div></div>
          </div>
          <div class="sl-cash" id="sl-cash">$1,250</div>
          <div class="sl-ai-badge" id="sl-ai-badge">AI: 0 fleeing · 0 curious</div>
        </div>

        <div class="sl-toast" id="sl-toast"></div>

        <div class="sl-busted-wrap" id="sl-busted-wrap">
          <div class="sl-busted-label">BUSTED! HOLD ON OR ESCAPE</div>
          <div class="sl-bar sl-busted-bar"><div class="sl-bar-fill sl-busted-fill" id="sl-busted-fill"></div></div>
        </div>

        <div class="sl-prompt" id="sl-prompt"></div>

        <div class="sl-bottom-left">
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
          <div class="sl-veh-name" id="sl-veh-name">VICE COUPE</div>
          <div class="sl-speed-row">
            <span class="sl-speed-val" id="sl-speed-val">0</span>
            <span class="sl-speed-unit">KM/H</span>
            <span class="sl-gear" id="sl-gear">N</span>
          </div>
        </div>

        <div class="sl-labels-layer" id="sl-labels-layer"></div>
      </div>

      <!-- Busted / Wasted Overlay -->
      <div class="sl-status-overlay" id="sl-status-overlay">
        <div class="sl-status-title" id="sl-status-title">BUSTED</div>
        <div class="sl-status-sub" id="sl-status-sub">The VCPD caught up to you.</div>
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
    this.healthFill = this.root.querySelector('#sl-hp-fill')!;
    this.staminaFill = this.root.querySelector('#sl-sp-fill')!;
    this.speedWrap = this.root.querySelector('#sl-speed-wrap')!;
    this.speedVal = this.root.querySelector('#sl-speed-val')!;
    this.gearVal = this.root.querySelector('#sl-gear')!;
    this.vehicleNameEl = this.root.querySelector('#sl-veh-name')!;
    this.promptEl = this.root.querySelector('#sl-prompt')!;
    this.toastEl = this.root.querySelector('#sl-toast')!;
    this.bustedWrap = this.root.querySelector('#sl-busted-wrap')!;
    this.bustedFill = this.root.querySelector('#sl-busted-fill')!;
    this.aiBadgeEl = this.root.querySelector('#sl-ai-badge')!;
    this.aiBtn = this.root.querySelector('#sl-ai-btn')!;
    this.muteBtn = this.root.querySelector('#sl-mute-btn')!;
    this.minimapCanvas = this.root.querySelector('#sl-minimap')!;
    this.minimapCtx = this.minimapCanvas.getContext('2d')!;
    this.labelsLayer = this.root.querySelector('#sl-labels-layer')!;

    // Build 5 star icons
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
  }

  public update(snap: HudSnapshot, camera: THREE.Camera): void {
    this.titleEl.classList.toggle('is-visible', snap.mode === 'TITLE');
    this.playHudEl.classList.toggle('is-visible', snap.mode === 'PLAYING');

    const showEnd = snap.mode === 'BUSTED' || snap.mode === 'WASTED';
    this.statusOverlayEl.classList.toggle('is-visible', showEnd);
    if (showEnd) {
      this.statusTitleEl.textContent = snap.mode;
      this.statusTitleEl.className =
        'sl-status-title ' + (snap.mode === 'BUSTED' ? 'is-busted' : 'is-wasted');
      this.statusSubEl.textContent =
        snap.mode === 'BUSTED'
          ? 'VCPD cruisers boxed you in. Press Space or Respawn to hit the streets again.'
          : 'You were knocked out. Press Space or Respawn to jump back in.';
    }

    if (snap.mode !== 'PLAYING') {
      this.labelsLayer.innerHTML = '';
      return;
    }

    // Stars
    const starNodes = this.starsEl.querySelectorAll('.sl-star');
    starNodes.forEach((node, idx) => {
      const active = idx < snap.wantedStars;
      node.classList.toggle('is-active', active);
      node.classList.toggle('is-evading', active && snap.evading);
    });

    this.evadeBarWrap.classList.toggle('is-visible', snap.wantedStars > 0 && snap.evading);
    this.evadeBarFill.style.width = `${Math.round(snap.evadeProgress * 100)}%`;

    this.cashEl.textContent = `$${snap.cash.toLocaleString()}`;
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

    this.promptEl.classList.toggle('is-visible', Boolean(snap.prompt));
    if (snap.prompt) this.promptEl.textContent = snap.prompt;

    this.toastEl.classList.toggle('is-visible', Boolean(snap.toast));
    if (snap.toast) this.toastEl.textContent = snap.toast;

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
    const scale = 0.65; // px per meter

    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, cx - 2, 0, Math.PI * 2);
    ctx.clip();

    // Dark map base
    ctx.fillStyle = '#1b2230';
    ctx.fillRect(0, 0, w, h);

    const toMap = (wx: number, wz: number) => ({
      x: cx + (wx - snap.playerPos.x) * scale,
      y: cy + (wz - snap.playerPos.z) * scale,
    });

    // Beach & Ocean on +X
    const beachStart = toMap(BEACH_START_X, CITY_MIN_Z - 200);
    ctx.fillStyle = '#c8ae7e';
    ctx.fillRect(beachStart.x, beachStart.y, BEACH_WIDTH * scale, 1000 * scale);

    const oceanStart = toMap(OCEAN_START_X, CITY_MIN_Z - 200);
    ctx.fillStyle = '#0e8ea8';
    ctx.fillRect(oceanStart.x, oceanStart.y, 400 * scale, 1000 * scale);

    // Roads
    ctx.fillStyle = '#394256';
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
    ctx.fillStyle = '#283144';
    for (const b of this.footprints) {
      const p = toMap(b.x - b.w / 2, b.z - b.d / 2);
      ctx.fillRect(p.x, p.y, b.w * scale, b.d * scale);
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

    // Police blips (flashing red/blue when chasing!)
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

    // Player chevron in center
    ctx.save();
    ctx.translate(cx, cy);
    // heading 0 faces +Z (down on map), so rotate -heading + PI
    ctx.rotate(-snap.playerPos.heading + Math.PI);
    ctx.fillStyle = '#ff4fa3';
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

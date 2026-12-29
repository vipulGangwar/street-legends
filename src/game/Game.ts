import * as THREE from 'three';
import { AudioEngine } from './AudioEngine';
import { CityBuilder } from './CityBuilder';
import {
  BEACH_START_X,
  GRID_BLOCKS,
  LANE_OFFSET,
  PALETTE,
  roadCenterCoord,
} from './config';
import { HudManager } from './HudManager';
import { InputManager } from './InputManager';
import { NPC } from './entities/NPC';
import { Player } from './entities/Player';
import { PoliceAI } from './entities/PoliceAI';
import { TrafficAI } from './entities/TrafficAI';
import { Vehicle } from './entities/Vehicle';
import { DebugLabel, GameMode, VehicleKind } from './types';
import { WantedSystem } from './WantedSystem';

export class Game {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;

  private input: InputManager;
  private audio: AudioEngine;
  private city: CityBuilder;
  private hud: HudManager;
  private wanted: WantedSystem;
  private player: Player;

  private vehicles: Vehicle[] = [];
  private trafficAIs: TrafficAI[] = [];
  private policeAIs: PoliceAI[] = [];
  private npcs: NPC[] = [];

  private mode: GameMode = 'TITLE';
  private showAiLabels = false;
  private camYaw = Math.PI; // looking north/down the strip
  private camPitch = 0.28;
  private camDist = 11.5;
  private camLookAt = new THREE.Vector3();

  private elapsed = 0;
  private lastTime = 0;
  private bustedTimer = 0;
  private toastText: string | null = null;
  private toastTimer = 0;
  private titleAngle = 0;

  constructor(canvas: HTMLCanvasElement, hudRoot: HTMLElement) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(PALETTE.fog, 0.0032);

    this.camera = new THREE.PerspectiveCamera(
      62,
      window.innerWidth / window.innerHeight,
      0.2,
      900
    );

    // Sunny Miami lighting
    const hemi = new THREE.HemisphereLight(0x9bd6ff, 0xf2c9a0, 0.85);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(PALETTE.sun, 1.8);
    this.sunLight.position.set(85, 110, -100);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    const d = 110;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 20;
    this.sunLight.shadow.camera.far = 320;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.input = new InputManager(canvas);
    this.audio = new AudioEngine();
    this.wanted = new WantedSystem();

    this.city = new CityBuilder();
    this.city.build();
    this.scene.add(this.city.group);

    this.hud = new HudManager(hudRoot, this.city.footprints);
    this.hud.onStartClick = () => this.startGame();
    this.hud.onRestartClick = () => this.restartGame();
    this.hud.onToggleMute = () => this.toggleMute();
    this.hud.onToggleAiLabels = () => {
      this.showAiLabels = !this.showAiLabels;
      this.showToast(this.showAiLabels ? 'AI Brain Overlay Enabled' : 'AI Brain Overlay Hidden');
    };

    // Spawn player right along vibrant Ocean Drive facing the skyline & parked sports coupe
    const startX = roadCenterCoord(GRID_BLOCKS);
    const startZ = roadCenterCoord(3) + 12;
    this.player = new Player(startX + 4.5, startZ - 2);
    this.player.heading = Math.PI;
    this.scene.add(this.player.mesh);

    this.spawnHeroCars();
    this.spawnTraffic(14);
    this.spawnPolice(3);
    this.spawnNPCs(34);

    window.addEventListener('resize', this.onResize);
    this.lastTime = performance.now();
    requestAnimationFrame(this.loop);
  }

  private spawnHeroCars(): void {
    const oceanX = roadCenterCoord(GRID_BLOCKS);
    const zBase = roadCenterCoord(3);

    const starter = new Vehicle('coupe', oceanX + LANE_OFFSET, zBase, Math.PI, 0xff4f9a);
    this.addVehicle(starter);

    const cabrio = new Vehicle('convertible', oceanX - LANE_OFFSET, zBase - 26, 0, 0x29e3d7);
    this.addVehicle(cabrio);

    const muscle = new Vehicle(
      'muscle',
      roadCenterCoord(3) + LANE_OFFSET,
      roadCenterCoord(2),
      0,
      0xff5c33
    );
    this.addVehicle(muscle);

    const beachSuv = new Vehicle('suv', BEACH_START_X - 4, zBase + 38, Math.PI * 0.5, 0xf4f4f4);
    this.addVehicle(beachSuv);
  }

  private spawnTraffic(count: number): void {
    const kinds: VehicleKind[] = ['sedan', 'coupe', 'convertible', 'muscle', 'suv', 'taxi'];
    for (let i = 0; i < count; i++) {
      const gx = Math.floor(Math.random() * (GRID_BLOCKS + 1));
      const gz = Math.floor(Math.random() * (GRID_BLOCKS + 1));
      const horizontal = Math.random() > 0.5;
      const sign = Math.random() > 0.5 ? 1 : -1;
      const dx = horizontal ? sign : 0;
      const dz = horizontal ? 0 : sign;
      const rightX = -dz;
      const rightZ = dx;
      const x = roadCenterCoord(gx) + rightX * LANE_OFFSET;
      const z = roadCenterCoord(gz) + rightZ * LANE_OFFSET;
      const heading = Math.atan2(dx, dz);
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      const v = new Vehicle(kind, x, z, heading);
      this.addVehicle(v);
      this.trafficAIs.push(new TrafficAI(v, gx, gz, dx, dz));
    }
  }

  private spawnPolice(count: number): void {
    for (let i = 0; i < count; i++) {
      const gx = Math.floor(Math.random() * (GRID_BLOCKS + 1));
      const gz = Math.floor(Math.random() * (GRID_BLOCKS + 1));
      const v = new Vehicle('police', roadCenterCoord(gx) - LANE_OFFSET, roadCenterCoord(gz), 0);
      this.addVehicle(v);
      this.policeAIs.push(new PoliceAI(v, gx, gz));
    }
  }

  private spawnNPCs(count: number): void {
    for (let i = 0; i < count; i++) {
      const bx = Math.floor(Math.random() * GRID_BLOCKS);
      const bz = Math.floor(Math.random() * GRID_BLOCKS);
      const npc = new NPC(bx, bz);
      this.npcs.push(npc);
      this.scene.add(npc.mesh);
    }
  }

  private addVehicle(v: Vehicle): void {
    this.vehicles.push(v);
    this.scene.add(v.mesh);
  }

  private startGame(): void {
    this.audio.unlock();
    this.mode = 'PLAYING';
    this.showToast('Welcome to Street Legends! Press F near any car to drive.');
  }

  private restartGame(): void {
    this.audio.unlock();
    this.wanted.reset();
    this.bustedTimer = 0;
    const startX = roadCenterCoord(GRID_BLOCKS) + 4.5;
    const startZ = roadCenterCoord(3) + 10;
    this.player.reset(startX, startZ);
    this.mode = 'PLAYING';
    this.showToast('Back on the strip.');
  }

  private toggleMute(): void {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.muted);
    this.showToast(this.audio.muted ? 'Audio Muted' : 'Audio Unmuted');
  }

  private showToast(msg: string, duration = 2.8): void {
    this.toastText = msg;
    this.toastTimer = duration;
  }

  private onResize = (): void => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };

  private loop = (now: number): void => {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.elapsed += dt;

    this.city.update(this.elapsed);

    if (this.mode === 'TITLE') {
      this.titleAngle += dt * 0.14;
      const cx = roadCenterCoord(GRID_BLOCKS - 1);
      const cz = roadCenterCoord(3);
      this.camera.position.set(
        cx + Math.cos(this.titleAngle) * 108,
        52 + Math.sin(this.elapsed * 0.35) * 6,
        cz + Math.sin(this.titleAngle) * 108
      );
      this.camera.lookAt(cx - 8, 12, cz);
      this.updateTrafficAndNPCsAmbient(dt);
    } else if (this.mode === 'PLAYING') {
      this.updatePlaying(dt);
    } else {
      if (this.input.wasPressed('Space') || this.input.wasPressed('Enter')) {
        this.restartGame();
      }
      this.audio.updateContinuous(dt, false, 0, 999);
    }

    // Keep shadow map centered around player so shadows stay crisp across the entire city
    this.sunLight.position.set(this.player.pos.x + 70, 105, this.player.pos.z - 80);
    this.sunLight.target.position.copy(this.player.pos);

    this.renderer.render(this.scene, this.camera);
    this.pushHudSnapshot();
    this.input.endFrame();
    requestAnimationFrame(this.loop);
  };

  private updateTrafficAndNPCsAmbient(dt: number): void {
    for (const ai of this.trafficAIs) {
      ai.update(dt, this.vehicles, this.player.pos, false, this.city.colliders);
    }
    for (const cop of this.policeAIs) {
      cop.update(
        dt,
        this.player.pos,
        this.player.vel,
        0,
        this.wanted.lastKnownPlayerPos,
        this.city.colliders
      );
    }
    for (const npc of this.npcs) {
      npc.update(dt, this.player.pos, 0, 0, this.city.colliders);
    }
  }

  private updatePlaying(dt: number): void {
    // Quick hotkeys
    if (this.input.wasPressed('KeyM')) this.toggleMute();
    if (this.input.wasPressed('Tab')) {
      this.showAiLabels = !this.showAiLabels;
      this.showToast(this.showAiLabels ? 'AI Brain Overlay Enabled' : 'AI Brain Overlay Hidden');
    }

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastText = null;
    }

    // Mouse camera orbit
    const mouse = this.input.consumeMouse();
    if (mouse.dragging) {
      this.camYaw -= mouse.dx * 0.0055;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + mouse.dy * 0.004, 0.08, 0.85);
    }
    if (mouse.wheel !== 0) {
      this.camDist = THREE.MathUtils.clamp(this.camDist + mouse.wheel * 0.012, 7.5, 22);
    }

    // Enter / Exit Vehicle (F or E)
    const interactPressed = this.input.wasPressed('KeyF') || this.input.wasPressed('KeyE');
    let nearestVeh: Vehicle | null = null;
    let nearestDist = 4.6;
    if (!this.player.currentVehicle) {
      for (const v of this.vehicles) {
        const d = Math.hypot(v.pos.x - this.player.pos.x, v.pos.z - this.player.pos.z);
        if (d < nearestDist) {
          nearestDist = d;
          nearestVeh = v;
        }
      }
      if (interactPressed && nearestVeh) {
        const wasAiTraffic = this.trafficAIs.some((t) => t.vehicle.id === nearestVeh!.id);
        const wasCop = nearestVeh.kind === 'police';
        this.player.enterVehicle(nearestVeh);
        this.audio.unlock();
        if (wasCop) {
          this.raiseHeat(28, 'Stole a VCPD Cruiser!');
        } else if (wasAiTraffic) {
          this.raiseHeat(16, 'Carjacking reported!');
          this.alertNearbyNPCs(nearestVeh.pos, 26, 0.85);
        } else {
          this.showToast(`Entered ${nearestVeh.name}`);
        }
      }
    } else if (interactPressed) {
      this.player.exitVehicle();
    }

    // Update Player or Player's Vehicle
    const curVeh = this.player.currentVehicle;
    if (curVeh) {
      const throttle = this.input.moveForward;
      const steer = this.input.moveRight;
      curVeh.applyControls(dt, throttle, steer, this.input.handbrake);
      const wallImpact = curVeh.resolveBuildingCollisions(this.city.colliders);
      if (wallImpact > 7) {
        this.audio.playCrash(Math.min(1, wallImpact / 28));
      }
      curVeh.updateVisuals(dt);
      this.player.syncToVehicle();

      // Horn (scares nearby AI NPCs!)
      if (this.input.wasPressed('KeyH')) {
        this.audio.playHorn();
        this.alertNearbyNPCs(curVeh.pos, 20, 0.65);
      }

      // Reset/unstuck flip
      if (this.input.wasPressed('KeyR')) {
        curVeh.vel.set(0, 0, 0);
        curVeh.pos.y = 0;
        this.showToast('Vehicle stabilized');
      }

      // Gently align camera behind moving car when not manually dragging
      if (!mouse.dragging && Math.abs(curVeh.speed) > 1.5) {
        const targetYaw = curVeh.heading + Math.PI;
        let diff = targetYaw - this.camYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.camYaw += diff * Math.min(1, dt * 4.5);
      }
    } else {
      this.player.updateOnFoot(
        dt,
        this.input.moveForward,
        this.input.moveRight,
        this.input.sprint,
        this.input.wasPressed('Space'),
        this.camYaw + Math.PI,
        this.city.colliders
      );
    }

    // Update AI Traffic
    for (const ai of this.trafficAIs) {
      ai.update(
        dt,
        this.vehicles,
        this.player.pos,
        Boolean(curVeh),
        this.city.colliders
      );
    }

    // Update AI Police & Line-of-Sight
    let policeHaveLOS = false;
    let nearestSirenDist = 999;
    let closeCopCount = 0;

    for (const cop of this.policeAIs) {
      const res = cop.update(
        dt,
        this.player.pos,
        this.player.vel,
        this.wanted.stars,
        this.wanted.lastKnownPlayerPos,
        this.city.colliders
      );
      if (res.seesPlayer) policeHaveLOS = true;
      if (cop.vehicle.sirenActive) {
        nearestSirenDist = Math.min(nearestSirenDist, res.distToPlayer);
      }
      if (this.wanted.stars > 0 && res.distToPlayer < 9.5) {
        closeCopCount++;
      }
    }

    if (policeHaveLOS) {
      this.wanted.reportSighting(this.player.pos);
    }

    const evaded = this.wanted.update(dt, policeHaveLOS, this.elapsed);
    if (evaded) {
      this.player.cash += 250;
      this.showToast('EVADED VCPD! +$250 bonus', 3.4);
    }

    // Dynamically escalate police count to match wanted level
    const desiredCops = this.wanted.targetPoliceCount;
    if (this.policeAIs.length < desiredCops && this.wanted.stars > 0) {
      this.spawnExtraPoliceNearEdge();
    }

    // Check Busted condition (boxed in while stopped near police)
    const playerSpeed = Math.hypot(this.player.vel.x, this.player.vel.z);
    if (this.wanted.stars > 0 && closeCopCount > 0 && playerSpeed < 3.2) {
      this.bustedTimer += dt;
      if (this.bustedTimer >= 2.8) {
        this.mode = 'BUSTED';
      }
    } else {
      this.bustedTimer = Math.max(0, this.bustedTimer - dt * 1.6);
    }

    // Solve Vehicle-to-Vehicle collisions
    this.solveVehicleCollisions();

    // Update AI NPCs & check collisions/attacks
    for (const npc of this.npcs) {
      const { attackPlayer } = npc.update(
        dt,
        this.player.pos,
        playerSpeed,
        this.wanted.stars,
        this.city.colliders
      );
      if (attackPlayer && !curVeh) {
        this.player.health = Math.max(0, this.player.health - 9 * dt);
        if (this.player.health <= 0) {
          this.mode = 'WASTED';
        }
      }

      if (npc.hitCooldown <= 0 && curVeh && Math.abs(curVeh.speed) > 4.5) {
        const d = Math.hypot(npc.pos.x - curVeh.pos.x, npc.pos.z - curVeh.pos.z);
        if (d < 2.2) {
          npc.knockback(curVeh.pos, Math.abs(curVeh.speed) * 0.65);
          this.audio.playCrash(0.45);
          this.player.cash += 50;
          this.raiseHeat(14, 'Hit-and-run witness alerted VCPD!');
          this.alertNearbyNPCs(npc.pos, 32, 1.0);
          for (const t of this.trafficAIs) {
            if (Math.hypot(t.vehicle.pos.x - npc.pos.x, t.vehicle.pos.z - npc.pos.z) < 28) {
              t.triggerPanic(4.5);
            }
          }
        }
      }
    }

    // Update Camera
    const targetPos = this.player.pos;
    const speedRatio = curVeh ? Math.min(1, Math.abs(curVeh.speed) / curVeh.maxSpeed) : 0;
    const dist = curVeh ? Math.max(10.5, this.camDist) + speedRatio * 3.8 : 7.8;
    const heightOff = curVeh ? 2.4 + Math.sin(this.camPitch) * dist : 2.1 + Math.sin(this.camPitch) * dist;
    const horiz = Math.cos(this.camPitch) * dist;

    const desiredCam = new THREE.Vector3(
      targetPos.x + Math.sin(this.camYaw) * horiz,
      Math.max(1.8, targetPos.y + heightOff),
      targetPos.z + Math.cos(this.camYaw) * horiz
    );
    this.camera.position.lerp(desiredCam, Math.min(1, dt * 8.5));
    const lookTarget = new THREE.Vector3(targetPos.x, targetPos.y + (curVeh ? 1.5 : 1.65), targetPos.z);
    this.camLookAt.lerp(lookTarget, Math.min(1, dt * 12));
    this.camera.lookAt(this.camLookAt);

    // Dynamic speed FOV
    const desiredFov = 60 + speedRatio * 14;
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, desiredFov, Math.min(1, dt * 6));
    this.camera.updateProjectionMatrix();

    // Audio
    this.audio.updateContinuous(dt, Boolean(curVeh), speedRatio, nearestSirenDist);
  }

  private raiseHeat(amount: number, msg: string): void {
    const starUp = this.wanted.addHeat(amount, this.player.pos, this.elapsed);
    if (starUp) {
      this.audio.playAlert();
      this.showToast(`${msg} (${this.wanted.stars}★)`, 3.2);
    } else if (!this.toastText) {
      this.showToast(msg, 2.2);
    }
  }

  private alertNearbyNPCs(source: THREE.Vector3, radius: number, severity: number): void {
    for (const npc of this.npcs) {
      const d = Math.hypot(npc.pos.x - source.x, npc.pos.z - source.z);
      if (d < radius) {
        npc.reactToDanger(source, severity);
      }
    }
  }

  private spawnExtraPoliceNearEdge(): void {
    const gx = Math.floor(Math.random() * (GRID_BLOCKS + 1));
    const gz = Math.floor(Math.random() * (GRID_BLOCKS + 1));
    const x = roadCenterCoord(gx);
    const z = roadCenterCoord(gz);
    if (Math.hypot(x - this.player.pos.x, z - this.player.pos.z) < 60) return;
    const v = new Vehicle('police', x, z, 0);
    this.addVehicle(v);
    this.policeAIs.push(new PoliceAI(v, gx, gz));
  }

  private solveVehicleCollisions(): void {
    for (let i = 0; i < this.vehicles.length; i++) {
      for (let j = i + 1; j < this.vehicles.length; j++) {
        const a = this.vehicles[i];
        const b = this.vehicles[j];
        const dx = b.pos.x - a.pos.x;
        const dz = b.pos.z - a.pos.z;
        const minDist = (a.width + b.width) * 0.55 + 0.55;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist && distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const nz = dz / dist;
          const overlap = (minDist - dist) * 0.5;
          a.pos.x -= nx * overlap;
          a.pos.z -= nz * overlap;
          b.pos.x += nx * overlap;
          b.pos.z += nz * overlap;

          const rvx = b.vel.x - a.vel.x;
          const rvz = b.vel.z - a.vel.z;
          const vn = rvx * nx + rvz * nz;
          if (vn < 0) {
            const jImp = (-1.35 * vn) / (1 / a.mass + 1 / b.mass);
            a.vel.x -= (jImp / a.mass) * nx;
            a.vel.z -= (jImp / a.mass) * nz;
            b.vel.x += (jImp / b.mass) * nx;
            b.vel.z += (jImp / b.mass) * nz;

            const playerInvolved = a.occupiedByPlayer || b.occupiedByPlayer;
            const other = a.occupiedByPlayer ? b : b.occupiedByPlayer ? a : null;
            if (playerInvolved && -vn > 5.5) {
              this.audio.playCrash(Math.min(1, -vn / 24));
              if (other && other.kind === 'police') {
                this.raiseHeat(18, 'Rammed a VCPD Cruiser!');
              } else if (other && -vn > 11) {
                this.raiseHeat(8, 'Major traffic collision!');
              }
            }
          }
        }
      }
    }
  }

  private pushHudSnapshot(): void {
    const curVeh = this.player.currentVehicle;
    let prompt: string | null = null;
    if (this.mode === 'PLAYING') {
      if (curVeh) {
        prompt = `[F] Exit ${curVeh.name}`;
      } else {
        for (const v of this.vehicles) {
          if (Math.hypot(v.pos.x - this.player.pos.x, v.pos.z - this.player.pos.z) < 4.6) {
            prompt = `[F] Enter ${v.name}`;
            break;
          }
        }
      }
    }

    const speedKmh = curVeh ? curVeh.speed * 3.6 : 0;
    const gear = !curVeh
      ? 'N'
      : speedKmh < -2
        ? 'R'
        : speedKmh < 12
          ? '1'
          : speedKmh < 38
            ? '2'
            : speedKmh < 72
              ? '3'
              : speedKmh < 105
                ? '4'
                : '5';

    let fleeing = 0;
    let curious = 0;
    let confronting = 0;
    for (const n of this.npcs) {
      if (n.state === 'FLEE') fleeing++;
      else if (n.state === 'CURIOUS') curious++;
      else if (n.state === 'CONFRONT') confronting++;
    }

    const debugLabels: DebugLabel[] = [];
    if (this.showAiLabels && this.mode === 'PLAYING') {
      for (const n of this.npcs) {
        if (Math.hypot(n.pos.x - this.player.pos.x, n.pos.z - this.player.pos.z) < 45) {
          const color =
            n.state === 'FLEE'
              ? '#ff922b'
              : n.state === 'CONFRONT'
                ? '#ff3366'
                : n.state === 'CURIOUS'
                  ? '#ffe066'
                  : n.state === 'STUNNED'
                    ? '#adb5bd'
                    : '#74c0fc';
          debugLabels.push({
            worldPos: new THREE.Vector3(n.pos.x, n.pos.y + 2.35, n.pos.z),
            text: `${n.state} (${n.personality})`,
            color,
          });
        }
      }
      for (const t of this.trafficAIs) {
        if (
          !t.vehicle.occupiedByPlayer &&
          Math.hypot(t.vehicle.pos.x - this.player.pos.x, t.vehicle.pos.z - this.player.pos.z) < 55
        ) {
          debugLabels.push({
            worldPos: new THREE.Vector3(t.vehicle.pos.x, 2.5, t.vehicle.pos.z),
            text: `AI: ${t.state}`,
            color: t.state === 'PANIC' ? '#ff922b' : t.state === 'BRAKE' ? '#ff6b6b' : '#63e6be',
          });
        }
      }
      for (const c of this.policeAIs) {
        if (
          !c.vehicle.occupiedByPlayer &&
          Math.hypot(c.vehicle.pos.x - this.player.pos.x, c.vehicle.pos.z - this.player.pos.z) < 85
        ) {
          debugLabels.push({
            worldPos: new THREE.Vector3(c.vehicle.pos.x, 2.8, c.vehicle.pos.z),
            text: `VCPD: ${c.state}`,
            color: c.state === 'PATROL' ? '#4dabf7' : '#ff3366',
          });
        }
      }
    }

    this.hud.update(
      {
        mode: this.mode,
        health: this.player.health,
        maxHealth: this.player.maxHealth,
        stamina: this.player.stamina,
        cash: this.player.cash,
        wantedStars: this.wanted.stars,
        evading: this.wanted.evading,
        evadeProgress: this.wanted.evadeProgress,
        inVehicle: Boolean(curVeh),
        vehicleName: curVeh?.name ?? '',
        speedKmh,
        gear,
        bustedProgress: Math.min(1, this.bustedTimer / 2.8),
        prompt,
        toast: this.toastText,
        muted: this.audio.muted,
        showAiLabels: this.showAiLabels,
        activePoliceCount: this.policeAIs.filter((c) => c.state !== 'PATROL').length,
        npcStats: { fleeing, curious, confronting, total: this.npcs.length },
        playerPos: { x: this.player.pos.x, z: this.player.pos.z, heading: this.player.heading },
        trafficBlips: this.trafficAIs
          .filter((t) => !t.vehicle.occupiedByPlayer)
          .map((t) => ({ x: t.vehicle.pos.x, z: t.vehicle.pos.z, heading: t.vehicle.heading })),
        policeBlips: this.policeAIs
          .filter((c) => !c.vehicle.occupiedByPlayer)
          .map((c) => ({
            x: c.vehicle.pos.x,
            z: c.vehicle.pos.z,
            heading: c.vehicle.heading,
            chasing: c.state !== 'PATROL',
          })),
        npcBlips: this.npcs.map((n) => ({ x: n.pos.x, z: n.pos.z, state: n.state })),
        debugLabels,
      },
      this.camera
    );
  }
}

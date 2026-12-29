import * as THREE from 'three';
import { VEHICLE_SPECS, WORLD_MAX_X, WORLD_MAX_Z, WORLD_MIN_X, WORLD_MIN_Z } from '../config';
import { AABB, VehicleKind } from '../types';

let nextVehicleId = 1;

export class Vehicle {
  public id: number;
  public kind: VehicleKind;
  public name: string;
  public mesh = new THREE.Group();
  public pos = new THREE.Vector3();
  public vel = new THREE.Vector3();
  public heading = 0; // radians, 0 faces +Z
  public speed = 0; // signed forward speed m/s
  public steerAngle = 0;
  public mass: number;
  public length: number;
  public width: number;
  public height: number;
  public maxSpeed: number;
  public accel: number;
  public brake: number;
  public turnRate: number;
  public grip: number;

  public occupiedByPlayer = false;
  public sirenActive = false;
  private sirenTimer = 0;
  private redLight: THREE.Mesh | null = null;
  private blueLight: THREE.Mesh | null = null;
  private wheels: THREE.Mesh[] = [];
  private brakeLights: THREE.Mesh[] = [];
  private colorHex: number;

  constructor(kind: VehicleKind, x: number, z: number, heading = 0, colorOverride?: number) {
    this.id = nextVehicleId++;
    this.kind = kind;
    const spec = VEHICLE_SPECS[kind];
    this.name = spec.name;
    this.length = spec.length;
    this.width = spec.width;
    this.height = spec.height;
    this.maxSpeed = spec.maxSpeed;
    this.accel = spec.accel;
    this.brake = spec.brake;
    this.turnRate = spec.turnRate;
    this.grip = spec.grip;
    this.mass = spec.mass;
    this.colorHex =
      colorOverride ?? spec.colors[Math.floor(Math.random() * spec.colors.length)];

    this.pos.set(x, 0, z);
    this.heading = heading;
    this.buildMesh();
    this.syncMesh();
  }

  private buildMesh(): void {
    if (this.kind === 'taxi') {
      this.buildAutoRickshawMesh();
      return;
    }
    const bodyMat = new THREE.MeshStandardMaterial({
      color: this.colorHex,
      roughness: 0.3,
      metalness: 0.45,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x1e222b,
      roughness: 0.7,
      metalness: 0.2,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x1d3557,
      roughness: 0.12,
      metalness: 0.8,
    });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.92 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xd0d6e0, roughness: 0.3, metalness: 0.7 });

    const chassisH = this.kind === 'suv' ? 0.78 : 0.62;
    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(this.width, chassisH, this.length),
      bodyMat
    );
    chassis.position.y = 0.36 + chassisH / 2;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    this.mesh.add(chassis);

    // Police black side stripe & door contrast
    if (this.kind === 'police') {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(this.width + 0.04, 0.42, this.length * 0.46),
        darkMat
      );
      stripe.position.set(0, 0.68, -0.05);
      this.mesh.add(stripe);
    }

    // Cabin / greenhouse
    if (this.kind === 'convertible') {
      const wind = new THREE.Mesh(
        new THREE.BoxGeometry(this.width * 0.84, 0.44, 0.16),
        glassMat
      );
      wind.position.set(0, 0.36 + chassisH + 0.2, this.length * 0.16);
      wind.rotation.x = -0.35;
      this.mesh.add(wind);

      const interior = new THREE.Mesh(
        new THREE.BoxGeometry(this.width * 0.78, 0.22, this.length * 0.42),
        new THREE.MeshStandardMaterial({ color: 0x5c3d2e, roughness: 0.85 })
      );
      interior.position.set(0, 0.36 + chassisH + 0.02, -0.15);
      this.mesh.add(interior);
    } else {
      const cabinLen = this.kind === 'suv' ? this.length * 0.62 : this.length * 0.5;
      const cabinH = this.kind === 'suv' ? 0.64 : this.kind === 'coupe' ? 0.46 : 0.54;
      const cabinZ = this.kind === 'suv' ? -0.18 : -0.15;

      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(this.width * 0.86, cabinH, cabinLen),
        this.kind === 'police' ? bodyMat : glassMat
      );
      cabin.position.set(0, 0.36 + chassisH + cabinH / 2 - 0.04, cabinZ);
      cabin.castShadow = true;
      this.mesh.add(cabin);

      // Painted roof cap
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(this.width * 0.82, 0.1, cabinLen * 0.82),
        bodyMat
      );
      roof.position.set(0, 0.36 + chassisH + cabinH - 0.03, cabinZ);
      this.mesh.add(roof);

      if (this.kind === 'police') {
        const glassBand = new THREE.Mesh(
          new THREE.BoxGeometry(this.width * 0.88, cabinH * 0.65, cabinLen * 0.88),
          glassMat
        );
        glassBand.position.set(0, 0.36 + chassisH + cabinH * 0.45, cabinZ);
        this.mesh.add(glassBand);
      }
    }

    // Police lightbar
    if (this.kind === 'police') {
      const barY = 0.36 + chassisH + 0.62;
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.1, 0.32), darkMat);
      base.position.set(0, barY, -0.1);
      this.mesh.add(base);

      this.redLight = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.16, 0.28),
        new THREE.MeshBasicMaterial({ color: 0xff2244 })
      );
      this.redLight.position.set(-0.34, barY + 0.08, -0.1);
      this.mesh.add(this.redLight);

      this.blueLight = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.16, 0.28),
        new THREE.MeshBasicMaterial({ color: 0x2288ff })
      );
      this.blueLight.position.set(0.34, barY + 0.08, -0.1);
      this.mesh.add(this.blueLight);
    }

    // Headlights (+Z front)
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xfff8d6 });
    for (const sx of [-1, 1]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.08), hlMat);
      hl.position.set(sx * (this.width * 0.34), 0.7, this.length / 2 + 0.02);
      this.mesh.add(hl);
    }

    // Taillights (-Z rear)
    for (const sx of [-1, 1]) {
      const tlMat = new THREE.MeshBasicMaterial({ color: 0x991111 });
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.16, 0.08), tlMat);
      tl.position.set(sx * (this.width * 0.34), 0.7, -this.length / 2 - 0.02);
      this.mesh.add(tl);
      this.brakeLights.push(tl);
    }

    // Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 10);
    wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.3, 8);
    rimGeo.rotateZ(Math.PI / 2);
    const wx = this.width / 2 - 0.04;
    const wz = this.length * 0.31;
    for (const [x, z] of [
      [-wx, wz],
      [wx, wz],
      [-wx, -wz],
      [wx, -wz],
    ]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(x, 0.36, z);
      w.castShadow = true;
      const rim = new THREE.Mesh(rimGeo, rimMat);
      w.add(rim);
      this.mesh.add(w);
      this.wheels.push(w);
    }
  }

  private buildAutoRickshawMesh(): void {
    const greenMat = new THREE.MeshStandardMaterial({
      color: 0x0f7a44,
      roughness: 0.42,
      metalness: 0.25,
    });
    const yellowMat = new THREE.MeshStandardMaterial({
      color: 0xffc824,
      roughness: 0.4,
      metalness: 0.2,
    });
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0x1b1e23,
      roughness: 0.78,
    });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x4b2e22, roughness: 0.85 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x8ecae6,
      roughness: 0.15,
      metalness: 0.5,
      transparent: true,
      opacity: 0.72,
    });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x2b2d42, metalness: 0.6, roughness: 0.4 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.92 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xd9dde5, roughness: 0.35, metalness: 0.6 });

    // Lower green body floor & rear engine cowling
    const floor = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.42, 2.3), greenMat);
    floor.position.set(0, 0.46, -0.18);
    floor.castShadow = true;
    floor.receiveShadow = true;
    this.mesh.add(floor);

    const rearPanel = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.58, 0.92), greenMat);
    rearPanel.position.set(0, 0.88, -0.86);
    rearPanel.castShadow = true;
    this.mesh.add(rearPanel);

    // Classic yellow mid-band stripe
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.18, 2.32), yellowMat);
    band.position.set(0, 0.68, -0.18);
    this.mesh.add(band);

    // Front nose cowl (tapered Indian tuk-tuk front)
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.78, 0.72), greenMat);
    nose.position.set(0, 0.74, 1.05);
    nose.castShadow = true;
    this.mesh.add(nose);

    const noseStripe = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.22, 0.74), yellowMat);
    noseStripe.position.set(0, 0.98, 1.05);
    this.mesh.add(noseStripe);

    // Sloped front windshield
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.56, 0.08), glassMat);
    windshield.position.set(0, 1.38, 0.96);
    windshield.rotation.x = -0.22;
    this.mesh.add(windshield);

    // Side canopy frame poles
    for (const sx of [-0.66, 0.66]) {
      for (const sz of [0.85, -0.1, -1.18]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.92, 6), poleMat);
        pole.position.set(sx, 1.24, sz);
        this.mesh.add(pole);
      }
    }

    // Black canvas roof canopy with yellow rounded crest
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.2, 2.35), canopyMat);
    roof.position.set(0, 1.72, -0.12);
    roof.castShadow = true;
    this.mesh.add(roof);

    const roofCrest = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.1, 2.1), yellowMat);
    roofCrest.position.set(0, 1.84, -0.12);
    this.mesh.add(roofCrest);

    // Passenger bench & driver seat inside open sides
    const rearSeat = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.22, 0.56), seatMat);
    rearSeat.position.set(0, 0.78, -0.78);
    this.mesh.add(rearSeat);

    const frontSeat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.2, 0.42), seatMat);
    frontSeat.position.set(0, 0.76, 0.28);
    this.mesh.add(frontSeat);

    // Single round classic yellow/warm headlamp
    const hl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.12, 12),
      new THREE.MeshBasicMaterial({ color: 0xfff3b0 })
    );
    hl.rotation.x = Math.PI / 2;
    hl.position.set(0, 0.86, 1.44);
    this.mesh.add(hl);

    // Rear brake lights
    for (const sx of [-0.5, 0.5]) {
      const tlMat = new THREE.MeshBasicMaterial({ color: 0x991111 });
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.08), tlMat);
      tl.position.set(sx, 0.72, -1.34);
      this.mesh.add(tl);
      this.brakeLights.push(tl);
    }

    // 3 Wheels: 1 centered front wheel + 2 rear wheels!
    const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.22, 10);
    wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.24, 8);
    rimGeo.rotateZ(Math.PI / 2);

    const positions: Array<[number, number]> = [
      [0, 1.18], // Front single wheel
      [-0.68, -0.82], // Rear left
      [0.68, -0.82], // Rear right
    ];
    for (const [x, z] of positions) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(x, 0.28, z);
      w.castShadow = true;
      w.add(new THREE.Mesh(rimGeo, rimMat));
      this.mesh.add(w);
      this.wheels.push(w);
    }

    // Front wheel mudguard fender
    const fender = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.56), yellowMat);
    fender.position.set(0, 0.56, 1.2);
    this.mesh.add(fender);
  }

  public applyControls(
    dt: number,
    throttle: number, // -1..1
    steer: number, // -1..1 (right positive)
    handbrake: boolean
  ): void {
    const fwdX = Math.sin(this.heading);
    const fwdZ = Math.cos(this.heading);
    const rightX = Math.cos(this.heading);
    const rightZ = -Math.sin(this.heading);

    // Decompose current velocity into forward & lateral
    let vFwd = this.vel.x * fwdX + this.vel.z * fwdZ;
    let vLat = this.vel.x * rightX + this.vel.z * rightZ;

    // Acceleration / braking / reverse
    if (throttle > 0.05) {
      vFwd += throttle * this.accel * dt;
    } else if (throttle < -0.05) {
      if (vFwd > 1.5) {
        vFwd += throttle * this.brake * dt;
      } else {
        vFwd += throttle * this.accel * 0.52 * dt;
      }
    } else {
      // Natural rolling drag
      vFwd *= Math.max(0, 1 - 1.5 * dt);
    }

    if (handbrake) {
      vFwd *= Math.max(0, 1 - 4.2 * dt);
    }

    // Clamp speeds
    vFwd = Math.max(-this.maxSpeed * 0.4, Math.min(this.maxSpeed, vFwd));

    // Speed-sensitive steering (only turn when moving)
    const speedFactor = Math.min(1, Math.abs(vFwd) / 5.5);
    const dirSign = vFwd >= -0.2 ? 1 : -1;
    const highSpeedDamp = 1 - 0.32 * Math.min(1, Math.abs(vFwd) / this.maxSpeed);
    const driftBoost = handbrake ? 1.38 : 1.0;

    this.steerAngle = THREE.MathUtils.lerp(this.steerAngle, -steer * 0.42, Math.min(1, dt * 10));
    this.heading += -steer * this.turnRate * highSpeedDamp * driftBoost * speedFactor * dirSign * dt;

    // Lateral grip (reduced during handbrake for juicy Vice City drifts)
    const latGrip = handbrake ? 1.65 : this.grip;
    vLat *= Math.max(0, 1 - latGrip * dt);

    // Reconstruct world velocity
    const newFwdX = Math.sin(this.heading);
    const newFwdZ = Math.cos(this.heading);
    const newRightX = Math.cos(this.heading);
    const newRightZ = -Math.sin(this.heading);

    this.vel.x = newFwdX * vFwd + newRightX * vLat;
    this.vel.z = newFwdZ * vFwd + newRightZ * vLat;
    this.speed = vFwd;

    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;

    // Keep inside world bounds
    if (this.pos.x < WORLD_MIN_X) {
      this.pos.x = WORLD_MIN_X;
      this.vel.x = Math.abs(this.vel.x) * 0.35;
    } else if (this.pos.x > WORLD_MAX_X) {
      this.pos.x = WORLD_MAX_X;
      this.vel.x = -Math.abs(this.vel.x) * 0.35;
    }
    if (this.pos.z < WORLD_MIN_Z) {
      this.pos.z = WORLD_MIN_Z;
      this.vel.z = Math.abs(this.vel.z) * 0.35;
    } else if (this.pos.z > WORLD_MAX_Z) {
      this.pos.z = WORLD_MAX_Z;
      this.vel.z = -Math.abs(this.vel.z) * 0.35;
    }

    // Brake light glow
    const braking = throttle < -0.05 || handbrake;
    for (const bl of this.brakeLights) {
      (bl.material as THREE.MeshBasicMaterial).color.setHex(braking ? 0xff2233 : 0x7a1010);
    }

    // Spin wheels
    for (let i = 0; i < this.wheels.length; i++) {
      this.wheels[i].rotation.x += vFwd * dt * 2.5;
    }
  }

  public resolveBuildingCollisions(colliders: AABB[]): number {
    const r = Math.min(this.width, this.length) * 0.52 + 0.35;
    let maxImpact = 0;
    for (const b of colliders) {
      const closestX = Math.max(b.minX, Math.min(this.pos.x, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(this.pos.z, b.maxZ));
      const dx = this.pos.x - closestX;
      const dz = this.pos.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < r * r) {
        const dist = Math.sqrt(distSq) || 0.0001;
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = r - dist;
        this.pos.x += nx * overlap;
        this.pos.z += nz * overlap;

        const vn = this.vel.x * nx + this.vel.z * nz;
        if (vn < 0) {
          maxImpact = Math.max(maxImpact, -vn);
          this.vel.x -= 1.4 * vn * nx;
          this.vel.z -= 1.4 * vn * nz;
          this.vel.multiplyScalar(0.72);
        }
      }
    }
    return maxImpact;
  }

  public updateVisuals(dt: number): void {
    this.syncMesh();
    if (this.kind === 'police' && this.redLight && this.blueLight) {
      if (this.sirenActive) {
        this.sirenTimer += dt * 10;
        const flash = Math.sin(this.sirenTimer) > 0;
        (this.redLight.material as THREE.MeshBasicMaterial).color.setHex(
          flash ? 0xff1133 : 0x440812
        );
        (this.blueLight.material as THREE.MeshBasicMaterial).color.setHex(
          flash ? 0x0a1c44 : 0x1199ff
        );
      } else {
        (this.redLight.material as THREE.MeshBasicMaterial).color.setHex(0x661018);
        (this.blueLight.material as THREE.MeshBasicMaterial).color.setHex(0x102a66);
      }
    }
  }

  public syncMesh(): void {
    this.mesh.position.set(this.pos.x, this.pos.y, this.pos.z);
    this.mesh.rotation.y = this.heading;
  }

  public getExitPosition(): THREE.Vector3 {
    const leftX = Math.cos(this.heading);
    const leftZ = -Math.sin(this.heading);
    return new THREE.Vector3(
      this.pos.x - leftX * (this.width * 0.85 + 0.9),
      0,
      this.pos.z - leftZ * (this.width * 0.85 + 0.9)
    );
  }
}

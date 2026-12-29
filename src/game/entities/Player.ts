import * as THREE from 'three';
import { WORLD_MAX_X, WORLD_MAX_Z, WORLD_MIN_X, WORLD_MIN_Z } from '../config';
import { AABB } from '../types';
import { Vehicle } from './Vehicle';

export class Player {
  public mesh = new THREE.Group();
  public pos = new THREE.Vector3();
  public vel = new THREE.Vector3();
  public heading = 0; // faces +Z when 0
  public health = 100;
  public maxHealth = 100;
  public stamina = 100;
  public cash = 1250;
  public currentVehicle: Vehicle | null = null;

  private vy = 0;
  private grounded = true;
  private walkPhase = 0;
  private leftLeg!: THREE.Mesh;
  private rightLeg!: THREE.Mesh;
  private leftArm!: THREE.Mesh;
  private rightArm!: THREE.Mesh;

  constructor(x: number, z: number) {
    this.pos.set(x, 0, z);
    this.buildMesh();
    this.syncMesh();
  }

  private buildMesh(): void {
    // Classic Vice City Tommy-inspired pastel Hawaiian teal shirt & white chinos
    const shirtMat = new THREE.MeshStandardMaterial({ color: 0x16d2d8, roughness: 0.72 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.8 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xe8b796, roughness: 0.65 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x2b201a, roughness: 0.85 });
    const shadeMat = new THREE.MeshBasicMaterial({ color: 0x111111 });

    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.3), shirtMat);
    torso.position.y = 1.18;
    torso.castShadow = true;
    this.mesh.add(torso);

    // Head
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.38, 0.36), skinMat);
    head.position.y = 1.75;
    head.castShadow = true;
    this.mesh.add(head);

    // Hair
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.38), hairMat);
    hair.position.set(0, 1.94, -0.02);
    this.mesh.add(hair);

    // Aviator sunglasses facing +Z
    const shades = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 0.06), shadeMat);
    shades.position.set(0, 1.77, 0.18);
    this.mesh.add(shades);

    // Limbs
    const legGeo = new THREE.BoxGeometry(0.2, 0.78, 0.22);
    this.leftLeg = new THREE.Mesh(legGeo, pantsMat);
    this.leftLeg.position.set(-0.15, 0.42, 0);
    this.leftLeg.castShadow = true;
    this.mesh.add(this.leftLeg);

    this.rightLeg = new THREE.Mesh(legGeo, pantsMat);
    this.rightLeg.position.set(0.15, 0.42, 0);
    this.rightLeg.castShadow = true;
    this.mesh.add(this.rightLeg);

    const armGeo = new THREE.BoxGeometry(0.16, 0.62, 0.16);
    this.leftArm = new THREE.Mesh(armGeo, skinMat);
    this.leftArm.position.set(-0.38, 1.18, 0);
    this.leftArm.castShadow = true;
    this.mesh.add(this.leftArm);

    this.rightArm = new THREE.Mesh(armGeo, skinMat);
    this.rightArm.position.set(0.38, 1.18, 0);
    this.rightArm.castShadow = true;
    this.mesh.add(this.rightArm);
  }

  public updateOnFoot(
    dt: number,
    moveForward: number,
    moveRight: number,
    sprint: boolean,
    jumpPressed: boolean,
    cameraYaw: number,
    colliders: AABB[],
    floorHeight = 0
  ): void {
    const isMoving = Math.abs(moveForward) > 0.05 || Math.abs(moveRight) > 0.05;
    const canSprint = sprint && this.stamina > 8 && isMoving;

    if (canSprint) {
      this.stamina = Math.max(0, this.stamina - 28 * dt);
    } else {
      this.stamina = Math.min(100, this.stamina + 20 * dt);
    }

    const speed = canSprint ? 10.6 : 6.0;

    // Camera-relative movement direction
    const camFwdX = Math.sin(cameraYaw);
    const camFwdZ = Math.cos(cameraYaw);
    const camRightX = -Math.cos(cameraYaw);
    const camRightZ = Math.sin(cameraYaw);

    let dx = camFwdX * moveForward + camRightX * moveRight;
    let dz = camFwdZ * moveForward + camRightZ * moveRight;
    const len = Math.hypot(dx, dz);

    if (len > 0.01) {
      dx /= len;
      dz /= len;
      this.vel.x = dx * speed;
      this.vel.z = dz * speed;
      const targetHeading = Math.atan2(dx, dz);
      let diff = targetHeading - this.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.heading += diff * Math.min(1, dt * 14);
    } else {
      this.vel.x *= Math.max(0, 1 - 14 * dt);
      this.vel.z *= Math.max(0, 1 - 14 * dt);
    }

    // Jump & walk on ground / stairs / 2nd floor
    if (jumpPressed && this.grounded) {
      this.vy = 7.4;
      this.grounded = false;
    }
    this.vy -= 20 * dt;
    this.pos.y += this.vy * dt;
    if (this.pos.y <= floorHeight) {
      this.pos.y = floorHeight;
      this.vy = 0;
      this.grounded = true;
    }

    this.pos.x = Math.max(WORLD_MIN_X, Math.min(WORLD_MAX_X, this.pos.x + this.vel.x * dt));
    this.pos.z = Math.max(WORLD_MIN_Z, Math.min(WORLD_MAX_Z, this.pos.z + this.vel.z * dt));

    // Collide with buildings
    const r = 0.55;
    for (const b of colliders) {
      const cx = Math.max(b.minX, Math.min(this.pos.x, b.maxX));
      const cz = Math.max(b.minZ, Math.min(this.pos.z, b.maxZ));
      const bdx = this.pos.x - cx;
      const bdz = this.pos.z - cz;
      const dSq = bdx * bdx + bdz * bdz;
      if (dSq < r * r) {
        const d = Math.sqrt(dSq) || 0.0001;
        this.pos.x += (bdx / d) * (r - d);
        this.pos.z += (bdz / d) * (r - d);
      }
    }

    // Limb animation
    const spd = Math.hypot(this.vel.x, this.vel.z);
    if (spd > 0.4) {
      this.walkPhase += dt * (canSprint ? 15 : 9.5);
      const swing = Math.sin(this.walkPhase) * (canSprint ? 0.8 : 0.5);
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
      this.leftArm.rotation.x = -swing * 0.8;
      this.rightArm.rotation.x = swing * 0.8;
    } else {
      this.leftLeg.rotation.x *= 0.82;
      this.rightLeg.rotation.x *= 0.82;
      this.leftArm.rotation.x *= 0.82;
      this.rightArm.rotation.x *= 0.82;
    }

    this.syncMesh();
  }

  public syncToVehicle(): void {
    if (!this.currentVehicle) return;
    this.pos.copy(this.currentVehicle.pos);
    this.vel.copy(this.currentVehicle.vel);
    this.heading = this.currentVehicle.heading;
    this.mesh.visible = false;
  }

  public exitVehicle(): void {
    if (!this.currentVehicle) return;
    const exitPos = this.currentVehicle.getExitPosition();
    this.currentVehicle.occupiedByPlayer = false;
    this.currentVehicle = null;
    this.pos.copy(exitPos);
    this.pos.y = 0;
    this.vel.set(0, 0, 0);
    this.mesh.visible = true;
    this.syncMesh();
  }

  public enterVehicle(v: Vehicle): void {
    this.currentVehicle = v;
    v.occupiedByPlayer = true;
    this.mesh.visible = false;
  }

  public syncMesh(): void {
    this.mesh.position.set(this.pos.x, this.pos.y, this.pos.z);
    this.mesh.rotation.y = this.heading;
  }

  public reset(x: number, z: number): void {
    if (this.currentVehicle) {
      this.currentVehicle.occupiedByPlayer = false;
      this.currentVehicle = null;
    }
    this.pos.set(x, 0, z);
    this.vel.set(0, 0, 0);
    this.health = this.maxHealth;
    this.stamina = 100;
    this.mesh.visible = true;
    this.syncMesh();
  }
}

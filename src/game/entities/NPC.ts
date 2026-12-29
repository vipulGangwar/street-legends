import * as THREE from 'three';
import {
  BLOCK_SIZE,
  GRID_BLOCKS,
  SIDEWALK_WIDTH,
  WORLD_MAX_X,
  WORLD_MAX_Z,
  WORLD_MIN_X,
  WORLD_MIN_Z,
  blockCenterCoord,
} from '../config';
import { AABB, NPCPersonality, NPCState } from '../types';

const SHIRT_COLORS = [0xff6b9d, 0xffe066, 0x51cf66, 0x74c0fc, 0xffa94d, 0xd0bfff, 0xf8f9fa, 0x22d1cf];
const PANTS_COLORS = [0x2b2d42, 0x495057, 0xdcd6c8, 0x3d5a80, 0x6c584c];
const SKIN_COLORS = [0xf2c9ac, 0xd9a077, 0xb57b52, 0x8d5524, 0xe8b796];

export class NPC {
  public mesh = new THREE.Group();
  public pos = new THREE.Vector3();
  public vel = new THREE.Vector3();
  public heading = 0;
  public state: NPCState = 'WANDER';
  public personality: NPCPersonality;
  public stateTimer = 0;
  public stunnedTimer = 0;
  public hitCooldown = 0;
  public target = new THREE.Vector3();
  public alertSource = new THREE.Vector3();

  private walkSpeed: number;
  private runSpeed: number;
  private walkPhase = Math.random() * Math.PI * 2;
  private blockX: number;
  private blockZ: number;
  private cornerIndex: number;
  private dirSign: number;

  private leftLeg!: THREE.Mesh;
  private rightLeg!: THREE.Mesh;
  private leftArm!: THREE.Mesh;
  private rightArm!: THREE.Mesh;

  constructor(blockX: number, blockZ: number) {
    this.blockX = blockX;
    this.blockZ = blockZ;
    this.cornerIndex = Math.floor(Math.random() * 4);
    this.dirSign = Math.random() > 0.5 ? 1 : -1;

    const r = Math.random();
    if (r < 0.45) this.personality = 'cautious';
    else if (r < 0.72) this.personality = 'curious';
    else if (r < 0.9) this.personality = 'bold';
    else this.personality = 'aggressive';

    this.walkSpeed = 1.65 + Math.random() * 0.9;
    this.runSpeed = 4.9 + Math.random() * 1.4;

    const corner = this.getBlockCorner(this.blockX, this.blockZ, this.cornerIndex);
    this.pos.set(corner.x + (Math.random() - 0.5) * 2, 0, corner.z + (Math.random() - 0.5) * 2);
    this.advanceCorner();
    this.buildMesh();
    this.syncMesh();
  }

  private getBlockCorner(bx: number, bz: number, idx: number): THREE.Vector3 {
    const cx = blockCenterCoord(bx);
    const cz = blockCenterCoord(bz);
    const off = BLOCK_SIZE / 2 - SIDEWALK_WIDTH / 2;
    switch (idx & 3) {
      case 0:
        return new THREE.Vector3(cx - off, 0, cz - off);
      case 1:
        return new THREE.Vector3(cx + off, 0, cz - off);
      case 2:
        return new THREE.Vector3(cx + off, 0, cz + off);
      default:
        return new THREE.Vector3(cx - off, 0, cz + off);
    }
  }

  private advanceCorner(): void {
    // Occasionally cross the street to an adjacent block
    if (Math.random() < 0.25 && this.state === 'WANDER') {
      const nbX = Math.max(0, Math.min(GRID_BLOCKS - 1, this.blockX + (Math.random() > 0.5 ? 1 : -1)));
      const nbZ = Math.max(0, Math.min(GRID_BLOCKS - 1, this.blockZ + (Math.random() > 0.5 ? 1 : -1)));
      if (nbX !== this.blockX || nbZ !== this.blockZ) {
        this.blockX = nbX;
        this.blockZ = nbZ;
        this.state = 'CROSS_ROAD';
      }
    } else {
      this.cornerIndex = (this.cornerIndex + this.dirSign + 4) % 4;
    }
    const c = this.getBlockCorner(this.blockX, this.blockZ, this.cornerIndex);
    this.target.set(c.x + (Math.random() - 0.5) * 1.4, 0, c.z + (Math.random() - 0.5) * 1.4);
  }

  private buildMesh(): void {
    const shirt = SHIRT_COLORS[Math.floor(Math.random() * SHIRT_COLORS.length)];
    const pants = PANTS_COLORS[Math.floor(Math.random() * PANTS_COLORS.length)];
    const skin = SKIN_COLORS[Math.floor(Math.random() * SKIN_COLORS.length)];
    const scaleY = 0.92 + Math.random() * 0.16;

    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.68, 0.26),
      new THREE.MeshStandardMaterial({ color: shirt, roughness: 0.78 })
    );
    torso.position.y = 1.12;
    torso.castShadow = true;
    this.mesh.add(torso);

    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.34, 0.32),
      new THREE.MeshStandardMaterial({ color: skin, roughness: 0.7 })
    );
    head.position.y = 1.66;
    head.castShadow = true;
    this.mesh.add(head);

    const legMat = new THREE.MeshStandardMaterial({ color: pants, roughness: 0.85 });
    const legGeo = new THREE.BoxGeometry(0.18, 0.74, 0.18);
    this.leftLeg = new THREE.Mesh(legGeo, legMat);
    this.leftLeg.position.set(-0.13, 0.4, 0);
    this.mesh.add(this.leftLeg);

    this.rightLeg = new THREE.Mesh(legGeo, legMat);
    this.rightLeg.position.set(0.13, 0.4, 0);
    this.mesh.add(this.rightLeg);

    const armMat = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.75 });
    const armGeo = new THREE.BoxGeometry(0.14, 0.56, 0.14);
    this.leftArm = new THREE.Mesh(armGeo, armMat);
    this.leftArm.position.set(-0.33, 1.12, 0);
    this.mesh.add(this.leftArm);

    this.rightArm = new THREE.Mesh(armGeo, armMat);
    this.rightArm.position.set(0.33, 1.12, 0);
    this.mesh.add(this.rightArm);

    this.mesh.scale.set(1, scaleY, 1);
  }

  public reactToDanger(sourcePos: THREE.Vector3, severity: number): void {
    if (this.state === 'STUNNED') return;
    this.alertSource.copy(sourcePos);

    if (this.personality === 'aggressive' && severity < 0.9) {
      this.state = 'CONFRONT';
      this.stateTimer = 5.5;
    } else if (this.personality === 'curious' && severity < 0.75) {
      this.state = 'CURIOUS';
      this.stateTimer = 4.5;
    } else {
      this.state = 'FLEE';
      this.stateTimer = 5.5 + Math.random() * 3;
    }
  }

  public knockback(fromPos: THREE.Vector3, force: number): void {
    const dx = this.pos.x - fromPos.x;
    const dz = this.pos.z - fromPos.z;
    const d = Math.hypot(dx, dz) || 1;
    this.vel.set((dx / d) * Math.min(12, force), 0, (dz / d) * Math.min(12, force));
    this.state = 'STUNNED';
    this.stunnedTimer = 2.4;
    this.hitCooldown = 2.2;
    this.mesh.rotation.x = -Math.PI * 0.45;
    this.pos.y = 0.25;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    playerSpeed: number,
    wantedStars: number,
    colliders: AABB[]
  ): { attackPlayer: boolean } {
    let attackPlayer = false;
    if (this.hitCooldown > 0) this.hitCooldown -= dt;

    if (this.state === 'STUNNED') {
      this.stunnedTimer -= dt;
      this.pos.x += this.vel.x * dt;
      this.pos.z += this.vel.z * dt;
      this.vel.multiplyScalar(Math.max(0, 1 - 4.5 * dt));
      if (this.stunnedTimer <= 0) {
        this.mesh.rotation.x = 0;
        this.pos.y = 0;
        this.state = 'FLEE';
        this.stateTimer = 6;
        this.alertSource.copy(playerPos);
      }
      this.syncMesh();
      return { attackPlayer: false };
    }

    const distToPlayer = Math.hypot(playerPos.x - this.pos.x, playerPos.z - this.pos.z);

    // Passive AI awareness of speeding player / wanted chase nearby
    if (this.state === 'WANDER' || this.state === 'CROSS_ROAD') {
      if (distToPlayer < 13 && playerSpeed > 15) {
        this.reactToDanger(playerPos, 0.9);
      } else if (distToPlayer < 22 && wantedStars >= 2) {
        this.reactToDanger(playerPos, wantedStars >= 3 ? 0.95 : 0.65);
      }
    }

    let desiredX = 0;
    let desiredZ = 0;
    let moveSpeed = this.walkSpeed;

    if (this.state === 'WANDER' || this.state === 'CROSS_ROAD') {
      const dx = this.target.x - this.pos.x;
      const dz = this.target.z - this.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 1.8) {
        this.state = 'WANDER';
        this.advanceCorner();
      } else {
        desiredX = dx / d;
        desiredZ = dz / d;
      }
    } else if (this.state === 'FLEE') {
      this.stateTimer -= dt;
      moveSpeed = this.runSpeed;
      const dx = this.pos.x - this.alertSource.x;
      const dz = this.pos.z - this.alertSource.z;
      const d = Math.hypot(dx, dz) || 1;
      desiredX = dx / d;
      desiredZ = dz / d;
      if (this.stateTimer <= 0 || d > 48) {
        this.state = 'WANDER';
        this.advanceCorner();
      }
    } else if (this.state === 'CURIOUS') {
      this.stateTimer -= dt;
      const dx = this.alertSource.x - this.pos.x;
      const dz = this.alertSource.z - this.pos.z;
      const d = Math.hypot(dx, dz) || 1;
      // Stop at a safe viewing distance and look at the action
      if (d > 10) {
        desiredX = dx / d;
        desiredZ = dz / d;
        moveSpeed = this.walkSpeed * 0.9;
      } else {
        this.heading = Math.atan2(dx, dz);
      }
      if (this.stateTimer <= 0) {
        this.state = 'WANDER';
        this.advanceCorner();
      }
    } else if (this.state === 'CONFRONT') {
      this.stateTimer -= dt;
      const dx = playerPos.x - this.pos.x;
      const dz = playerPos.z - this.pos.z;
      const d = Math.hypot(dx, dz) || 1;
      moveSpeed = this.runSpeed * 0.85;
      if (d > 1.8) {
        desiredX = dx / d;
        desiredZ = dz / d;
      } else {
        this.heading = Math.atan2(dx, dz);
        attackPlayer = true;
      }
      if (this.stateTimer <= 0 || d > 28) {
        this.state = 'WANDER';
        this.advanceCorner();
      }
    }

    // Apply steering
    if (desiredX !== 0 || desiredZ !== 0) {
      this.vel.x = desiredX * moveSpeed;
      this.vel.z = desiredZ * moveSpeed;
      const targetH = Math.atan2(desiredX, desiredZ);
      let diff = targetH - this.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.heading += diff * Math.min(1, dt * 10);
    } else {
      this.vel.x *= 0.8;
      this.vel.z *= 0.8;
    }

    this.pos.x = Math.max(WORLD_MIN_X + 2, Math.min(WORLD_MAX_X - 2, this.pos.x + this.vel.x * dt));
    this.pos.z = Math.max(WORLD_MIN_Z + 2, Math.min(WORLD_MAX_Z - 2, this.pos.z + this.vel.z * dt));

    // Push out of buildings
    const r = 0.5;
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

    // Animate limbs
    const spd = Math.hypot(this.vel.x, this.vel.z);
    if (spd > 0.35) {
      this.walkPhase += dt * (spd > 3.5 ? 14 : 7.5);
      const swing = Math.sin(this.walkPhase) * (spd > 3.5 ? 0.72 : 0.42);
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
      this.leftArm.rotation.x = -swing * 0.85;
      this.rightArm.rotation.x = swing * 0.85;
    } else {
      this.leftLeg.rotation.x *= 0.85;
      this.rightLeg.rotation.x *= 0.85;
      this.leftArm.rotation.x *= 0.85;
      this.rightArm.rotation.x *= 0.85;
    }

    this.syncMesh();
    return { attackPlayer };
  }

  public syncMesh(): void {
    this.mesh.position.set(this.pos.x, this.pos.y, this.pos.z);
    if (this.state !== 'STUNNED') {
      this.mesh.rotation.set(0, this.heading, 0);
    } else {
      this.mesh.rotation.y = this.heading;
    }
  }
}

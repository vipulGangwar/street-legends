import * as THREE from 'three';
import { GRID_BLOCKS, LANE_OFFSET, roadCenterCoord } from '../config';
import { AABB, TrafficAIState } from '../types';
import { Vehicle } from './Vehicle';

export class TrafficAI {
  public vehicle: Vehicle;
  public state: TrafficAIState = 'CRUISE';
  private gridX: number;
  private gridZ: number;
  private dirX: number; // -1, 0, 1
  private dirZ: number; // -1, 0, 1
  private targetPos = new THREE.Vector3();
  private cruiseSpeed: number;
  private panicTimer = 0;

  constructor(vehicle: Vehicle, gx: number, gz: number, dx: number, dz: number) {
    this.vehicle = vehicle;
    this.gridX = gx;
    this.gridZ = gz;
    this.dirX = dx;
    this.dirZ = dz;
    this.cruiseSpeed = 10 + Math.random() * 6.5;
    this.pickNextTarget();
  }

  private getLanePoint(gx: number, gz: number, dx: number, dz: number): THREE.Vector3 {
    const rx = roadCenterCoord(gx);
    const rz = roadCenterCoord(gz);
    // Left-hand Indian driving lane offset relative to direction (dx, dz)
    const leftX = dz;
    const leftZ = -dx;
    return new THREE.Vector3(rx + leftX * LANE_OFFSET, 0, rz + leftZ * LANE_OFFSET);
  }

  private pickNextTarget(): void {
    const count = GRID_BLOCKS + 1;
    let nx = this.gridX + this.dirX;
    let nz = this.gridZ + this.dirZ;

    // If out of grid bounds or occasionally at intersections, choose a valid turn
    const canGoStraight = nx >= 0 && nx < count && nz >= 0 && nz < count;
    if (!canGoStraight || Math.random() < 0.34) {
      const candidates: Array<[number, number]> = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].filter(([cx, cz]) => {
        const tx = this.gridX + cx;
        const tz = this.gridZ + cz;
        if (tx < 0 || tx >= count || tz < 0 || tz >= count) return false;
        // Avoid instant U-turn unless dead end
        if (cx === -this.dirX && cz === -this.dirZ && canGoStraight) return false;
        return true;
      }) as Array<[number, number]>;

      if (candidates.length > 0) {
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        this.dirX = pick[0];
        this.dirZ = pick[1];
        nx = this.gridX + this.dirX;
        nz = this.gridZ + this.dirZ;
      } else {
        this.dirX = -this.dirX;
        this.dirZ = -this.dirZ;
        nx = this.gridX + this.dirX;
        nz = this.gridZ + this.dirZ;
      }
    }

    this.gridX = Math.max(0, Math.min(count - 1, nx));
    this.gridZ = Math.max(0, Math.min(count - 1, nz));
    this.targetPos.copy(this.getLanePoint(this.gridX, this.gridZ, this.dirX, this.dirZ));
  }

  public triggerPanic(duration = 5): void {
    this.state = 'PANIC';
    this.panicTimer = duration;
  }

  public update(
    dt: number,
    allVehicles: Vehicle[],
    playerPos: THREE.Vector3,
    playerInVehicle: boolean,
    colliders: AABB[]
  ): void {
    if (this.vehicle.occupiedByPlayer) return;

    const pos = this.vehicle.pos;
    const dx = this.targetPos.x - pos.x;
    const dz = this.targetPos.z - pos.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 6.5) {
      this.pickNextTarget();
    }

    // Desired heading toward lane waypoint
    const desiredHeading = Math.atan2(dx, dz);
    let headingDiff = desiredHeading - this.vehicle.heading;
    while (headingDiff > Math.PI) headingDiff -= Math.PI * 2;
    while (headingDiff < -Math.PI) headingDiff += Math.PI * 2;

    // Obstacle sensing cone directly ahead
    const fwdX = Math.sin(this.vehicle.heading);
    const fwdZ = Math.cos(this.vehicle.heading);
    let blocked = false;
    let closeBlocked = false;

    for (const other of allVehicles) {
      if (other.id === this.vehicle.id) continue;
      const ox = other.pos.x - pos.x;
      const oz = other.pos.z - pos.z;
      const od = Math.hypot(ox, oz);
      if (od < 16 && od > 0.1) {
        const dot = (ox * fwdX + oz * fwdZ) / od;
        if (dot > 0.78) {
          blocked = true;
          if (od < 8.5) closeBlocked = true;
        }
      }
    }

    if (!playerInVehicle) {
      const px = playerPos.x - pos.x;
      const pz = playerPos.z - pos.z;
      const pd = Math.hypot(px, pz);
      if (pd < 11 && pd > 0.1) {
        const dot = (px * fwdX + pz * fwdZ) / pd;
        if (dot > 0.8) {
          blocked = true;
          if (pd < 6) closeBlocked = true;
        }
      }
    }

    let targetSpeed = this.cruiseSpeed;
    if (this.panicTimer > 0) {
      this.panicTimer -= dt;
      this.state = 'PANIC';
      targetSpeed = this.cruiseSpeed * 1.6;
    } else if (closeBlocked) {
      this.state = 'BRAKE';
      targetSpeed = 0;
    } else if (blocked) {
      this.state = 'YIELD';
      targetSpeed = 3.5;
    } else {
      this.state = 'CRUISE';
      // Slow slightly for sharp corner turns
      if (Math.abs(headingDiff) > 0.45) {
        targetSpeed *= 0.58;
      }
    }

    const steer = THREE.MathUtils.clamp(-headingDiff * 1.65, -1, 1);
    let throttle = 0;
    if (this.vehicle.speed < targetSpeed - 1) {
      throttle = this.state === 'PANIC' ? 0.95 : 0.62;
    } else if (this.vehicle.speed > targetSpeed + 1.5) {
      throttle = -0.85;
    }

    this.vehicle.applyControls(dt, throttle, steer, false);
    this.vehicle.resolveBuildingCollisions(colliders);
    this.vehicle.updateVisuals(dt);
  }
}

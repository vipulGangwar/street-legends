import * as THREE from 'three';
import { GRID_BLOCKS, LANE_OFFSET, roadCenterCoord } from '../config';
import { AABB, PoliceAIState } from '../types';
import { Vehicle } from './Vehicle';

export class PoliceAI {
  public vehicle: Vehicle;
  public state: PoliceAIState = 'PATROL';
  private patrolTarget = new THREE.Vector3();
  private gridX: number;
  private gridZ: number;
  private searchTimer = 0;
  private stuckTimer = 0;
  private reverseTimer = 0;
  private flankAngle: number;

  constructor(vehicle: Vehicle, gx: number, gz: number) {
    this.vehicle = vehicle;
    this.gridX = gx;
    this.gridZ = gz;
    this.flankAngle = (Math.random() - 0.5) * 0.9;
    this.pickPatrolTarget();
  }

  private pickPatrolTarget(): void {
    const count = GRID_BLOCKS + 1;
    const dirs: Array<[number, number]> = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    const valid = dirs.filter(
      ([dx, dz]) =>
        this.gridX + dx >= 0 &&
        this.gridX + dx < count &&
        this.gridZ + dz >= 0 &&
        this.gridZ + dz < count
    );
    const pick = valid[Math.floor(Math.random() * valid.length)];
    this.gridX += pick[0];
    this.gridZ += pick[1];
    this.patrolTarget.set(
      roadCenterCoord(this.gridX) + pick[1] * LANE_OFFSET,
      0,
      roadCenterCoord(this.gridZ) - pick[0] * LANE_OFFSET
    );
  }

  private rayHitsBuilding(
    ox: number,
    oz: number,
    dx: number,
    dz: number,
    maxDist: number,
    colliders: AABB[]
  ): boolean {
    const steps = 6;
    for (let i = 1; i <= steps; i++) {
      const t = (i / steps) * maxDist;
      const px = ox + dx * t;
      const pz = oz + dz * t;
      for (const b of colliders) {
        if (b.kind === 'water') continue;
        if (px >= b.minX - 0.8 && px <= b.maxX + 0.8 && pz >= b.minZ - 0.8 && pz <= b.maxZ + 0.8) {
          return true;
        }
      }
    }
    return false;
  }

  public hasLineOfSight(playerPos: THREE.Vector3, colliders: AABB[]): boolean {
    const dx = playerPos.x - this.vehicle.pos.x;
    const dz = playerPos.z - this.vehicle.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 82) return false;
    if (dist < 14) return true;
    return !this.rayHitsBuilding(
      this.vehicle.pos.x,
      this.vehicle.pos.z,
      dx / dist,
      dz / dist,
      dist,
      colliders
    );
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    playerVel: THREE.Vector3,
    wantedStars: number,
    lastKnownPos: THREE.Vector3,
    colliders: AABB[]
  ): { seesPlayer: boolean; distToPlayer: number } {
    if (this.vehicle.occupiedByPlayer) {
      this.vehicle.sirenActive = false;
      return { seesPlayer: false, distToPlayer: 999 };
    }

    const pos = this.vehicle.pos;
    const distToPlayer = Math.hypot(playerPos.x - pos.x, playerPos.z - pos.z);
    const seesPlayer = wantedStars > 0 && this.hasLineOfSight(playerPos, colliders);

    let target = this.patrolTarget;
    let maxTargetSpeed = 13;

    if (wantedStars === 0) {
      this.state = 'PATROL';
      this.vehicle.sirenActive = false;
      if (Math.hypot(this.patrolTarget.x - pos.x, this.patrolTarget.z - pos.z) < 7) {
        this.pickPatrolTarget();
      }
    } else {
      this.vehicle.sirenActive = true;
      if (seesPlayer) {
        // Higher wanted stars use lead/intercept prediction!
        if (wantedStars >= 3 && distToPlayer > 18) {
          this.state = 'INTERCEPT';
          const leadTime = Math.min(1.6, distToPlayer / 28);
          target = new THREE.Vector3(
            playerPos.x + playerVel.x * leadTime + Math.cos(this.flankAngle) * 3.5,
            0,
            playerPos.z + playerVel.z * leadTime + Math.sin(this.flankAngle) * 3.5
          );
        } else {
          this.state = 'CHASE';
          target = playerPos;
        }
        maxTargetSpeed = 24 + wantedStars * 2.8;
        this.searchTimer = 0;
      } else {
        this.state = 'SEARCH';
        target = lastKnownPos;
        maxTargetSpeed = 22;
        this.searchTimer += dt;
        if (Math.hypot(lastKnownPos.x - pos.x, lastKnownPos.z - pos.z) < 10 && this.searchTimer > 2) {
          // Sweep nearby corner
          this.pickPatrolTarget();
          target = this.patrolTarget;
        }
      }
    }

    // Check if stuck against a wall and execute brief reverse recovery
    if (this.reverseTimer > 0) {
      this.reverseTimer -= dt;
      this.vehicle.applyControls(dt, -0.75, 0.75, false);
      this.vehicle.resolveBuildingCollisions(colliders);
      this.vehicle.updateVisuals(dt);
      return { seesPlayer, distToPlayer };
    }

    if (Math.abs(this.vehicle.speed) < 1.2 && wantedStars > 0 && distToPlayer > 7.5) {
      this.stuckTimer += dt;
      if (this.stuckTimer > 1.35) {
        this.reverseTimer = 0.9;
        this.stuckTimer = 0;
      }
    } else {
      this.stuckTimer = Math.max(0, this.stuckTimer - dt * 2);
    }

    // Compute steering with obstacle-avoidance whisker feelers
    const dx = target.x - pos.x;
    const dz = target.z - pos.z;
    const desiredHeading = Math.atan2(dx, dz);
    let headingDiff = desiredHeading - this.vehicle.heading;
    while (headingDiff > Math.PI) headingDiff -= Math.PI * 2;
    while (headingDiff < -Math.PI) headingDiff += Math.PI * 2;

    let steer = THREE.MathUtils.clamp(-headingDiff * 1.9, -1, 1);

    const feelerDist = 11.5;
    const leftAngle = this.vehicle.heading - 0.55;
    const rightAngle = this.vehicle.heading + 0.55;
    const fwdHit = this.rayHitsBuilding(
      pos.x,
      pos.z,
      Math.sin(this.vehicle.heading),
      Math.cos(this.vehicle.heading),
      feelerDist,
      colliders
    );
    const leftHit = this.rayHitsBuilding(
      pos.x,
      pos.z,
      Math.sin(leftAngle),
      Math.cos(leftAngle),
      feelerDist * 0.9,
      colliders
    );
    const rightHit = this.rayHitsBuilding(
      pos.x,
      pos.z,
      Math.sin(rightAngle),
      Math.cos(rightAngle),
      feelerDist * 0.9,
      colliders
    );

    if (fwdHit) {
      steer = leftHit && !rightHit ? 1 : -1;
    } else if (leftHit) {
      steer = Math.max(steer, 0.75);
    } else if (rightHit) {
      steer = Math.min(steer, -0.75);
    }

    let throttle = 0.85;
    if (this.vehicle.speed > maxTargetSpeed) throttle = 0;
    if (fwdHit && this.vehicle.speed > 10) throttle = -0.5;
    if (wantedStars > 0 && distToPlayer < 8 && seesPlayer) {
      // Gently box in / brake near stopped player
      throttle = playerVel.length() < 3 ? 0.15 : 0.7;
    }

    this.vehicle.applyControls(dt, throttle, steer, false);
    this.vehicle.resolveBuildingCollisions(colliders);
    this.vehicle.updateVisuals(dt);

    return { seesPlayer, distToPlayer };
  }
}

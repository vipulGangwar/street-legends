import * as THREE from 'three';
import { BEACH_START_X, blockCenterCoord, roadCenterCoord } from './config';

export interface MissionDef {
  id: string;
  title: string;
  targetName: string;
  x: number;
  z: number;
  timeLimit: number; // seconds
  reward: number;
  triggerHeat: number; // wanted heat added on start
}

export interface MissionHudInfo {
  title: string;
  targetName: string;
  distanceM: number;
  timeLeft: number;
  reward: number;
  targetX: number;
  targetZ: number;
  missionNumber: number;
}

const STORY_MISSIONS: MissionDef[] = [
  {
    id: 'm_phoenix',
    title: 'Jhumka Delivery',
    targetName: 'Phoenix United Mall',
    x: roadCenterCoord(4),
    z: roadCenterCoord(2),
    timeLimit: 65,
    reward: 1500,
    triggerHeat: 0,
  },
  {
    id: 'm_temple',
    title: 'Morning Darshan',
    targetName: 'Alakhnath Temple',
    x: roadCenterCoord(1),
    z: roadCenterCoord(4),
    timeLimit: 60,
    reward: 2000,
    triggerHeat: 0,
  },
  {
    id: 'm_bazaar',
    title: 'Kutubkhana Escape',
    targetName: 'Kutubkhana Bazaar',
    x: roadCenterCoord(5),
    z: roadCenterCoord(3),
    timeLimit: 60,
    reward: 2800,
    triggerHeat: 14,
  },
  {
    id: 'm_junction',
    title: 'Catch the Express',
    targetName: 'Bareilly Junction',
    x: roadCenterCoord(3),
    z: roadCenterCoord(5),
    timeLimit: 65,
    reward: 3500,
    triggerHeat: 0,
  },
  {
    id: 'm_ghat',
    title: 'Ramganga Sunset Run',
    targetName: 'Ramganga Ghat',
    x: BEACH_START_X - 3,
    z: blockCenterCoord(3),
    timeLimit: 70,
    reward: 5000,
    triggerHeat: 28,
  },
];

export class MissionSystem {
  public beaconGroup = new THREE.Group();
  public activeMission: MissionDef | null = null;
  public missionIndex = 0;
  public timeLeft = 0;
  public completedCount = 0;

  private ringMesh: THREE.Mesh;
  private beamMesh: THREE.Mesh;
  private pulseTime = 0;

  constructor() {
    const ringGeo = new THREE.TorusGeometry(4.2, 0.32, 10, 32);
    ringGeo.rotateX(Math.PI / 2);
    this.ringMesh = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: 0xffd43b, transparent: true, opacity: 0.92 })
    );
    this.ringMesh.position.y = 0.55;
    this.beaconGroup.add(this.ringMesh);

    const beamGeo = new THREE.CylinderGeometry(3.6, 3.6, 48, 20, 1, true);
    this.beamMesh = new THREE.Mesh(
      beamGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffaa00,
        transparent: true,
        opacity: 0.18,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.beamMesh.position.y = 24;
    this.beaconGroup.add(this.beamMesh);

    this.beaconGroup.visible = false;
  }

  public startNextMission(): { mission: MissionDef; heatAdded: number } {
    const def = STORY_MISSIONS[this.missionIndex % STORY_MISSIONS.length];
    this.activeMission = def;
    this.timeLeft = def.timeLimit;
    this.beaconGroup.position.set(def.x, 0, def.z);
    this.beaconGroup.visible = true;
    return { mission: def, heatAdded: def.triggerHeat };
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3
  ): {
    completed: MissionDef | null;
    failed: MissionDef | null;
    hud: MissionHudInfo | null;
  } {
    if (!this.activeMission) {
      return { completed: null, failed: null, hud: null };
    }

    this.pulseTime += dt;
    this.timeLeft = Math.max(0, this.timeLeft - dt);

    // Animate golden checkpoint beacon
    const scale = 1 + Math.sin(this.pulseTime * 4) * 0.08;
    this.ringMesh.scale.set(scale, scale, 1);
    this.ringMesh.position.y = 0.5 + Math.sin(this.pulseTime * 3.2) * 0.25;
    (this.beamMesh.material as THREE.MeshBasicMaterial).opacity =
      0.13 + Math.sin(this.pulseTime * 3) * 0.06;

    const dist = Math.hypot(
      this.activeMission.x - playerPos.x,
      this.activeMission.z - playerPos.z
    );

    if (dist < 6.5) {
      const done = this.activeMission;
      this.completedCount++;
      this.missionIndex++;
      this.activeMission = null;
      this.beaconGroup.visible = false;
      return { completed: done, failed: null, hud: null };
    }

    if (this.timeLeft <= 0) {
      const failed = this.activeMission;
      this.activeMission = null;
      this.beaconGroup.visible = false;
      return { completed: null, failed, hud: null };
    }

    return {
      completed: null,
      failed: null,
      hud: {
        title: this.activeMission.title,
        targetName: this.activeMission.targetName,
        distanceM: Math.round(dist),
        timeLeft: Math.ceil(this.timeLeft),
        reward: this.activeMission.reward,
        targetX: this.activeMission.x,
        targetZ: this.activeMission.z,
        missionNumber: this.completedCount + 1,
      },
    };
  }

  public reset(): void {
    this.missionIndex = 0;
    this.completedCount = 0;
    this.activeMission = null;
    this.beaconGroup.visible = false;
  }
}

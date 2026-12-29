import * as THREE from 'three';

export class WantedSystem {
  public heat = 0; // 0..100 continuous heat -> maps to 0..5 stars
  public stars = 0;
  public evading = false;
  public evadeTimer = 0;
  public evadeDuration = 12; // seconds out of police sight to cool down
  public lastKnownPlayerPos = new THREE.Vector3();
  private lastCrimeTime = 0;

  public addHeat(amount: number, playerPos: THREE.Vector3, time: number): boolean {
    const prevStars = this.stars;
    this.heat = Math.min(100, this.heat + amount);
    this.lastCrimeTime = time;
    this.lastKnownPlayerPos.copy(playerPos);
    this.evading = false;
    this.evadeTimer = 0;
    this.recomputeStars();
    return this.stars > prevStars;
  }

  public reportSighting(playerPos: THREE.Vector3): void {
    this.lastKnownPlayerPos.copy(playerPos);
    if (this.stars > 0) {
      this.evading = false;
      this.evadeTimer = 0;
    }
  }

  public update(dt: number, policeHaveLOS: boolean, time: number): boolean {
    if (this.stars === 0) {
      this.heat = Math.max(0, this.heat - dt * 2.5);
      this.evading = false;
      this.evadeTimer = 0;
      return false;
    }

    if (policeHaveLOS || time - this.lastCrimeTime < 3.5) {
      this.evading = false;
      this.evadeTimer = 0;
    } else {
      this.evading = true;
      this.evadeTimer += dt;
      this.evadeDuration = 10 + this.stars * 2.5;
      if (this.evadeTimer >= this.evadeDuration) {
        // Successfully evaded police!
        this.reset();
        return true;
      }
    }
    return false;
  }

  public get evadeProgress(): number {
    if (!this.evading || this.stars === 0) return 0;
    return Math.min(1, this.evadeTimer / this.evadeDuration);
  }

  public get targetPoliceCount(): number {
    if (this.stars === 0) return 2; // ambient patrols
    return Math.min(5, 1 + this.stars);
  }

  private recomputeStars(): void {
    if (this.heat >= 85) this.stars = 5;
    else if (this.heat >= 64) this.stars = 4;
    else if (this.heat >= 42) this.stars = 3;
    else if (this.heat >= 22) this.stars = 2;
    else if (this.heat >= 6) this.stars = 1;
    else this.stars = 0;
  }

  public reset(): void {
    this.heat = 0;
    this.stars = 0;
    this.evading = false;
    this.evadeTimer = 0;
  }
}

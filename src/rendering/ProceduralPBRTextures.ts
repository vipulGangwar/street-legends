import * as THREE from 'three';

export interface PBRTextureSet {
  asphaltMap: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  sidewalkMap: THREE.CanvasTexture;
  sidewalkBump: THREE.CanvasTexture;
  stuccoMap: THREE.CanvasTexture;
  stuccoBump: THREE.CanvasTexture;
  brickMap: THREE.CanvasTexture;
  brickBump: THREE.CanvasTexture;
  marbleFloorMap: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  rugMap: THREE.CanvasTexture;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function setupRepeat(tex: THREE.CanvasTexture, rx: number, ry: number, srgb = true): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export class ProceduralPBRTextures {
  private static instance: PBRTextureSet | null = null;

  public static get(): PBRTextureSet {
    if (this.instance) return this.instance;

    // 1. Wet-sheen Asphalt (aggregate + cracks + tire wear + puddle roughness map)
    const [aC, aCtx] = makeCanvas(512, 512);
    aCtx.fillStyle = '#262930';
    aCtx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 16000; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const v = 28 + Math.floor(Math.random() * 34);
      aCtx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
      aCtx.fillRect(x, y, 2, 2);
    }
    // Subtle dark cracks
    aCtx.strokeStyle = 'rgba(10,12,16,0.55)';
    aCtx.lineWidth = 1.4;
    for (let c = 0; c < 7; c++) {
      aCtx.beginPath();
      let x = Math.random() * 512;
      let y = Math.random() * 512;
      aCtx.moveTo(x, y);
      for (let s = 0; s < 6; s++) {
        x += (Math.random() - 0.5) * 48;
        y += (Math.random() - 0.5) * 48;
        aCtx.lineTo(x, y);
      }
      aCtx.stroke();
    }

    const [arC, arCtx] = makeCanvas(512, 512);
    arCtx.fillStyle = '#c8c8c8'; // mostly matte dry asphalt
    arCtx.fillRect(0, 0, 512, 512);
    // Subtle damp rain puddles (darker = lower roughness = mirror sheen!)
    for (let p = 0; p < 14; p++) {
      const px = Math.random() * 512;
      const py = Math.random() * 512;
      const pr = 26 + Math.random() * 56;
      const grad = arCtx.createRadialGradient(px, py, pr * 0.1, px, py, pr);
      grad.addColorStop(0, 'rgba(38,38,38,0.85)');
      grad.addColorStop(0.7, 'rgba(90,90,90,0.45)');
      grad.addColorStop(1, 'rgba(200,200,200,0)');
      arCtx.fillStyle = grad;
      arCtx.beginPath();
      arCtx.arc(px, py, pr, 0, Math.PI * 2);
      arCtx.fill();
    }

    const [abC, abCtx] = makeCanvas(256, 256);
    abCtx.fillStyle = '#808080';
    abCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 6500; i++) {
      const g = 90 + Math.floor(Math.random() * 75);
      abCtx.fillStyle = `rgb(${g},${g},${g})`;
      abCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }

    // 2. Concrete / Sandstone Paver Sidewalk
    const [sC, sCtx] = makeCanvas(256, 256);
    sCtx.fillStyle = '#cfc2ac';
    sCtx.fillRect(0, 0, 256, 256);
    const tile = 64;
    for (let y = 0; y < 256; y += tile) {
      for (let x = 0; x < 256; x += tile) {
        const tone = 192 + Math.floor((Math.random() - 0.5) * 20);
        sCtx.fillStyle = `rgb(${tone},${tone - 12},${tone - 28})`;
        sCtx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
      }
    }
    sCtx.strokeStyle = 'rgba(90,80,68,0.45)';
    sCtx.lineWidth = 3;
    for (let i = 0; i <= 256; i += tile) {
      sCtx.beginPath();
      sCtx.moveTo(i, 0);
      sCtx.lineTo(i, 256);
      sCtx.stroke();
      sCtx.beginPath();
      sCtx.moveTo(0, i);
      sCtx.lineTo(256, i);
      sCtx.stroke();
    }

    const [sbC, sbCtx] = makeCanvas(256, 256);
    sbCtx.fillStyle = '#d0d0d0';
    sbCtx.fillRect(0, 0, 256, 256);
    sbCtx.strokeStyle = '#383838';
    sbCtx.lineWidth = 4;
    for (let i = 0; i <= 256; i += tile) {
      sbCtx.beginPath();
      sbCtx.moveTo(i, 0);
      sbCtx.lineTo(i, 256);
      sbCtx.stroke();
      sbCtx.beginPath();
      sbCtx.moveTo(0, i);
      sbCtx.lineTo(256, i);
      sbCtx.stroke();
    }

    // 3. Weathered Plaster Stucco (buildings)
    const [stC, stCtx] = makeCanvas(256, 256);
    stCtx.fillStyle = '#eae0d0';
    stCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4200; i++) {
      const g = 215 + Math.floor((Math.random() - 0.5) * 32);
      stCtx.fillStyle = `rgb(${g},${g - 6},${g - 14})`;
      stCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
    }
    // Subtle lower-wall monsoon weathering gradient
    const wg = stCtx.createLinearGradient(0, 180, 0, 256);
    wg.addColorStop(0, 'rgba(90,78,66,0)');
    wg.addColorStop(1, 'rgba(90,78,66,0.22)');
    stCtx.fillStyle = wg;
    stCtx.fillRect(0, 180, 256, 76);

    const [stbC, stbCtx] = makeCanvas(256, 256);
    stbCtx.fillStyle = '#808080';
    stbCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4000; i++) {
      const g = 105 + Math.floor(Math.random() * 48);
      stbCtx.fillStyle = `rgb(${g},${g},${g})`;
      stbCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
    }

    // 4. North Indian Heritage Red Brick
    const [bC, bCtx] = makeCanvas(256, 256);
    bCtx.fillStyle = '#d3c8b8'; // mortar
    bCtx.fillRect(0, 0, 256, 256);
    const bh = 24;
    const bw = 56;
    for (let row = 0; row < 12; row++) {
      const y = row * bh;
      const off = row % 2 === 0 ? 0 : bw / 2;
      for (let col = -1; col < 6; col++) {
        const x = col * bw + off;
        const r = 160 + Math.floor((Math.random() - 0.5) * 32);
        const g = 74 + Math.floor((Math.random() - 0.5) * 18);
        const b = 56 + Math.floor((Math.random() - 0.5) * 14);
        bCtx.fillStyle = `rgb(${r},${g},${b})`;
        bCtx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      }
    }

    const [bbC, bbCtx] = makeCanvas(256, 256);
    bbCtx.fillStyle = '#303030';
    bbCtx.fillRect(0, 0, 256, 256);
    bbCtx.fillStyle = '#d5d5d5';
    for (let row = 0; row < 12; row++) {
      const y = row * bh;
      const off = row % 2 === 0 ? 0 : bw / 2;
      for (let col = -1; col < 6; col++) {
        bbCtx.fillRect(col * bw + off + 2, y + 2, bw - 4, bh - 4);
      }
    }

    // 5. Interior Marble Tile Floor
    const [mC, mCtx] = makeCanvas(256, 256);
    mCtx.fillStyle = '#f2ede4';
    mCtx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 64) {
      for (let x = 0; x < 256; x += 64) {
        const shade = 232 + Math.floor((Math.random() - 0.5) * 14);
        mCtx.fillStyle = `rgb(${shade},${shade - 4},${shade - 10})`;
        mCtx.fillRect(x + 1, y + 1, 62, 62);
        mCtx.strokeStyle = 'rgba(170,162,148,0.28)';
        mCtx.beginPath();
        mCtx.moveTo(x + 8, y + 16);
        mCtx.bezierCurveTo(x + 24, y + 28, x + 40, y + 10, x + 58, y + 48);
        mCtx.stroke();
      }
    }
    mCtx.strokeStyle = '#c8bfb0';
    mCtx.lineWidth = 2;
    for (let i = 0; i <= 256; i += 64) {
      mCtx.beginPath();
      mCtx.moveTo(i, 0);
      mCtx.lineTo(i, 256);
      mCtx.stroke();
      mCtx.beginPath();
      mCtx.moveTo(0, i);
      mCtx.lineTo(256, i);
      mCtx.stroke();
    }

    // 6. Warm Teak Wood Grain (doors, stairs, furniture)
    const [wC, wCtx] = makeCanvas(256, 256);
    wCtx.fillStyle = '#7c4d2d';
    wCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 90; i++) {
      const y = (i / 90) * 256;
      wCtx.strokeStyle = i % 2 === 0 ? 'rgba(58,34,18,0.35)' : 'rgba(155,102,60,0.28)';
      wCtx.lineWidth = 2 + Math.random() * 2;
      wCtx.beginPath();
      wCtx.moveTo(0, y);
      wCtx.bezierCurveTo(85, y + (Math.random() - 0.5) * 6, 170, y + (Math.random() - 0.5) * 6, 256, y);
      wCtx.stroke();
    }

    // 7. Indian Decorative Woven Rug
    const [rC, rCtx] = makeCanvas(256, 256);
    rCtx.fillStyle = '#8b2635';
    rCtx.fillRect(0, 0, 256, 256);
    rCtx.strokeStyle = '#e8b95b';
    rCtx.lineWidth = 10;
    rCtx.strokeRect(18, 18, 220, 220);
    rCtx.strokeStyle = '#f4e4c1';
    rCtx.lineWidth = 4;
    rCtx.strokeRect(36, 36, 184, 184);
    rCtx.fillStyle = '#2d4059';
    rCtx.beginPath();
    rCtx.moveTo(128, 68);
    rCtx.lineTo(188, 128);
    rCtx.lineTo(128, 188);
    rCtx.lineTo(68, 128);
    rCtx.closePath();
    rCtx.fill();
    rCtx.strokeStyle = '#e8b95b';
    rCtx.lineWidth = 4;
    rCtx.stroke();

    this.instance = {
      asphaltMap: setupRepeat(new THREE.CanvasTexture(aC), 24, 24, true),
      asphaltRoughness: setupRepeat(new THREE.CanvasTexture(arC), 16, 16, false),
      asphaltBump: setupRepeat(new THREE.CanvasTexture(abC), 28, 28, false),
      sidewalkMap: setupRepeat(new THREE.CanvasTexture(sC), 4, 4, true),
      sidewalkBump: setupRepeat(new THREE.CanvasTexture(sbC), 4, 4, false),
      stuccoMap: setupRepeat(new THREE.CanvasTexture(stC), 2, 2, true),
      stuccoBump: setupRepeat(new THREE.CanvasTexture(stbC), 2, 2, false),
      brickMap: setupRepeat(new THREE.CanvasTexture(bC), 2, 2, true),
      brickBump: setupRepeat(new THREE.CanvasTexture(bbC), 2, 2, false),
      marbleFloorMap: setupRepeat(new THREE.CanvasTexture(mC), 4, 4, true),
      woodMap: setupRepeat(new THREE.CanvasTexture(wC), 1, 1, true),
      rugMap: setupRepeat(new THREE.CanvasTexture(rC), 1, 1, true),
    };
    return this.instance;
  }
}

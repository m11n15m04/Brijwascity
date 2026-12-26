import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphaltMap: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  highwayMap: THREE.CanvasTexture;
  sidewalkMap: THREE.CanvasTexture;
  sidewalkBump: THREE.CanvasTexture;
  sandstoneMap: THREE.CanvasTexture;
  sandstoneBump: THREE.CanvasTexture;
  templeCarvingMap: THREE.CanvasTexture;
  terracottaTileMap: THREE.CanvasTexture;
  terracottaTileBump: THREE.CanvasTexture;
  plasterBump: THREE.CanvasTexture;
  shutterMap: THREE.CanvasTexture;
  shutterBump: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  terrainMap: THREE.CanvasTexture;
  terrainBump: THREE.CanvasTexture;
  speedoDialMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  aoSkirtMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

// Deterministic pseudo-random helper so stylized textures look crisp and repeatable
function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const created: THREE.Texture[] = [];
  const rand = seededRand(85108);

  const configureColorTex = (tex: THREE.CanvasTexture, repeatX = 1, repeatY = 1) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = maxAnisotropy;
    created.push(tex);
    return tex;
  };

  const configureDataTex = (tex: THREE.CanvasTexture, repeatX = 1, repeatY = 1) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = maxAnisotropy;
    created.push(tex);
    return tex;
  };

  // 1. Stylized Warm Indian Town Asphalt + Roughness Wear Tracks (crisp 512x512 painterly grain)
  const [asphaltCanvas, aCtx] = makeCanvas(512, 512);
  aCtx.fillStyle = '#39393f';
  aCtx.fillRect(0, 0, 512, 512);
  // Soft blended tire wheel tracks
  const trackGradL = aCtx.createLinearGradient(96, 0, 196, 0);
  trackGradL.addColorStop(0, 'rgba(20, 20, 24, 0)');
  trackGradL.addColorStop(0.5, 'rgba(20, 20, 24, 0.28)');
  trackGradL.addColorStop(1, 'rgba(20, 20, 24, 0)');
  aCtx.fillStyle = trackGradL;
  aCtx.fillRect(96, 0, 100, 512);

  const trackGradR = aCtx.createLinearGradient(316, 0, 416, 0);
  trackGradR.addColorStop(0, 'rgba(20, 20, 24, 0)');
  trackGradR.addColorStop(0.5, 'rgba(20, 20, 24, 0.28)');
  trackGradR.addColorStop(1, 'rgba(20, 20, 24, 0)');
  aCtx.fillStyle = trackGradR;
  aCtx.fillRect(316, 0, 100, 512);

  // Fine stylized stone flecks (never chunky grid pixels)
  for (let i = 0; i < 12000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const v = 46 + Math.floor(rand() * 28);
    aCtx.fillStyle = `rgb(${v + 3},${v + 2},${v})`;
    aCtx.fillRect(x, y, 1.4, 1.4);
  }
  // Dusty warm terracotta-earth shoulders
  const gradL = aCtx.createLinearGradient(0, 0, 56, 0);
  gradL.addColorStop(0, 'rgba(164, 126, 86, 0.9)');
  gradL.addColorStop(1, 'rgba(164, 126, 86, 0)');
  aCtx.fillStyle = gradL;
  aCtx.fillRect(0, 0, 56, 512);

  const gradR = aCtx.createLinearGradient(456, 0, 512, 0);
  gradR.addColorStop(0, 'rgba(164, 126, 86, 0)');
  gradR.addColorStop(1, 'rgba(164, 126, 86, 0.9)');
  aCtx.fillStyle = gradR;
  aCtx.fillRect(456, 0, 56, 512);

  // Crisp dashed weathered warm-cream center markings
  aCtx.fillStyle = '#efe3c8';
  for (let y = 16; y < 512; y += 128) {
    aCtx.fillRect(251, y, 10, 68);
  }
  const asphaltMap = configureColorTex(new THREE.CanvasTexture(asphaltCanvas), 1, 14);

  const [arCanvas, arCtx] = makeCanvas(512, 512);
  arCtx.fillStyle = '#dedede';
  arCtx.fillRect(0, 0, 512, 512);
  arCtx.fillStyle = '#adadad';
  arCtx.fillRect(114, 0, 64, 512);
  arCtx.fillRect(334, 0, 64, 512);
  for (let i = 0; i < 6000; i++) {
    const v = 172 + Math.floor(rand() * 68);
    arCtx.fillStyle = `rgb(${v},${v},${v})`;
    arCtx.fillRect(rand() * 512, rand() * 512, 1.5, 1.5);
  }
  const asphaltRoughness = configureDataTex(new THREE.CanvasTexture(arCanvas), 1, 14);

  // 2. Highway NH-19 Texture
  const [hwCanvas, hCtx] = makeCanvas(512, 512);
  hCtx.fillStyle = '#2d3138';
  hCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 10000; i++) {
    const v = 34 + Math.floor(rand() * 24);
    hCtx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
    hCtx.fillRect(rand() * 512, rand() * 512, 1.4, 1.4);
  }
  hCtx.fillStyle = '#f5efe0';
  hCtx.fillRect(22, 0, 12, 512);
  hCtx.fillRect(478, 0, 12, 512);
  hCtx.fillStyle = '#f3b72f';
  for (let y = 20; y < 512; y += 128) {
    hCtx.fillRect(247, y, 18, 72);
  }
  const highwayMap = configureColorTex(new THREE.CanvasTexture(hwCanvas), 1, 20);

  // 3. Interlocking Indian Sandstone Sidewalk Pavers (Patari)
  const [swCanvas, swCtx] = makeCanvas(256, 256);
  swCtx.fillStyle = '#9e896e';
  swCtx.fillRect(0, 0, 256, 256);
  const tileSize = 32;
  for (let y = 0; y < 256; y += tileSize) {
    for (let x = 0; x < 256; x += tileSize) {
      const check = ((x / tileSize) + (y / tileSize)) % 2 === 0;
      const warmTint = Math.floor(rand() * 14);
      if (check) {
        swCtx.fillStyle = `rgb(${196 + warmTint},${164 + warmTint},${128 + warmTint})`;
      } else {
        swCtx.fillStyle = `rgb(${178 + warmTint},${124 + warmTint},${92 + warmTint})`;
      }
      swCtx.fillRect(x + 2, y + 2, tileSize - 4, tileSize - 4);
      // Subtle top-left bevel highlight
      swCtx.fillStyle = 'rgba(255, 240, 214, 0.22)';
      swCtx.fillRect(x + 3, y + 3, tileSize - 6, 3);
    }
  }
  const sidewalkMap = configureColorTex(new THREE.CanvasTexture(swCanvas), 2, 16);

  const [swbCanvas, swbCtx] = makeCanvas(256, 256);
  swbCtx.fillStyle = '#c8c8c8';
  swbCtx.fillRect(0, 0, 256, 256);
  swbCtx.strokeStyle = '#383838';
  swbCtx.lineWidth = 3;
  for (let i = 0; i <= 256; i += tileSize) {
    swbCtx.beginPath();
    swbCtx.moveTo(i, 0);
    swbCtx.lineTo(i, 256);
    swbCtx.stroke();
    swbCtx.beginPath();
    swbCtx.moveTo(0, i);
    swbCtx.lineTo(256, i);
    swbCtx.stroke();
  }
  const sidewalkBump = configureDataTex(new THREE.CanvasTexture(swbCanvas), 2, 16);

  // 4. Stylized Hand-Painted Braj Red Sandstone + Carved Mortar Bump
  const [sandCanvas, sCtx] = makeCanvas(256, 256);
  sCtx.fillStyle = '#9e472c';
  sCtx.fillRect(0, 0, 256, 256);
  const rows = 8;
  const cols = 4;
  const rowH = 256 / rows;
  const colW = 256 / cols;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const shade = 172 + Math.floor(rand() * 34);
      const g = 82 + Math.floor(rand() * 22);
      const b = 52 + Math.floor(rand() * 16);
      const bx = c * colW + offset + 2;
      const by = r * rowH + 2;
      sCtx.fillStyle = `rgb(${shade},${g},${b})`;
      sCtx.fillRect(bx, by, colW - 4, rowH - 4);
      // Warm sunlit top highlight + painterly sandstone striations
      sCtx.fillStyle = 'rgba(250, 200, 140, 0.2)';
      sCtx.fillRect(bx + 2, by + 2, colW - 8, 4);
      sCtx.fillStyle = 'rgba(92, 34, 18, 0.16)';
      sCtx.fillRect(bx + 2, by + rowH - 8, colW - 8, 3);
    }
  }
  const sandstoneMap = configureColorTex(new THREE.CanvasTexture(sandCanvas), 2, 2);

  const [sbCanvas, sbCtx] = makeCanvas(256, 256);
  sbCtx.fillStyle = '#bcbcbc';
  sbCtx.fillRect(0, 0, 256, 256);
  sbCtx.strokeStyle = '#2d2d2d';
  sbCtx.lineWidth = 4;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    sbCtx.beginPath();
    sbCtx.moveTo(0, y);
    sbCtx.lineTo(256, y);
    sbCtx.stroke();
    const offset = (r % 2) * (colW * 0.5);
    for (let c = 0; c <= cols; c++) {
      const x = (c * colW + offset) % 256;
      sbCtx.beginPath();
      sbCtx.moveTo(x, y);
      sbCtx.lineTo(x, y + rowH);
      sbCtx.stroke();
    }
  }
  const sandstoneBump = configureDataTex(new THREE.CanvasTexture(sbCanvas), 2, 2);

  // 4b. Ornate Temple Carved Lotus & Arch Frieze Band
  const [carvCanvas, cCtx] = makeCanvas(256, 128);
  cCtx.fillStyle = '#d48d55';
  cCtx.fillRect(0, 0, 256, 128);
  cCtx.fillStyle = '#8b3c22';
  cCtx.fillRect(0, 0, 256, 14);
  cCtx.fillRect(0, 114, 256, 14);
  cCtx.strokeStyle = '#f7d188';
  cCtx.lineWidth = 3;
  for (let x = 16; x < 256; x += 32) {
    // Scalloped lotus arch motif
    cCtx.beginPath();
    cCtx.arc(x, 64, 13, Math.PI, 0);
    cCtx.lineTo(x + 13, 98);
    cCtx.lineTo(x - 13, 98);
    cCtx.closePath();
    cCtx.fillStyle = '#a8492c';
    cCtx.fill();
    cCtx.stroke();
    // Center lotus dot
    cCtx.beginPath();
    cCtx.arc(x, 62, 4, 0, Math.PI * 2);
    cCtx.fillStyle = '#f5c45e';
    cCtx.fill();
  }
  const templeCarvingMap = configureColorTex(new THREE.CanvasTexture(carvCanvas), 3, 1);

  // 4c. Stylized Terracotta Clay Roof Tiles (Khaprail)
  const [tileCanvas, tlCtx] = makeCanvas(256, 256);
  tlCtx.fillStyle = '#b45132';
  tlCtx.fillRect(0, 0, 256, 256);
  const [tileBumpCanvas, tlbCtx] = makeCanvas(256, 256);
  tlbCtx.fillStyle = '#707070';
  tlbCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r++) {
    const y = r * 32;
    for (let c = 0; c < 8; c++) {
      const x = c * 32;
      const v = Math.floor(rand() * 20);
      tlCtx.fillStyle = `rgb(${182 + v},${84 + Math.floor(v * 0.5)},${52 + Math.floor(v * 0.3)})`;
      tlCtx.fillRect(x + 2, y + 1, 28, 28);
      tlCtx.fillStyle = 'rgba(255, 200, 145, 0.25)';
      tlCtx.fillRect(x + 5, y + 2, 10, 26);

      tlbCtx.fillStyle = '#d4d4d4';
      tlbCtx.fillRect(x + 4, y + 2, 24, 24);
      tlbCtx.fillStyle = '#363636';
      tlbCtx.fillRect(x, y + 27, 32, 5);
    }
  }
  const terracottaTileMap = configureColorTex(new THREE.CanvasTexture(tileCanvas), 2, 2);
  const terracottaTileBump = configureDataTex(new THREE.CanvasTexture(tileBumpCanvas), 2, 2);

  // 5. Warm Hand-Troweled Stucco Plaster Bump Map
  const [plCanvas, pCtx] = makeCanvas(256, 256);
  pCtx.fillStyle = '#868686';
  pCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4500; i++) {
    const v = 104 + Math.floor(rand() * 52);
    pCtx.fillStyle = `rgb(${v},${v},${v})`;
    pCtx.fillRect(rand() * 256, rand() * 256, 4, 2.5);
  }
  const plasterBump = configureDataTex(new THREE.CanvasTexture(plCanvas), 3, 2);

  // 6. Corrugated Painted Shop Rolling Shutter Map + Dusty Bottom Gradient
  const [shCanvas, shCtx] = makeCanvas(128, 128);
  shCtx.fillStyle = '#31626b';
  shCtx.fillRect(0, 0, 128, 128);
  const [shbCanvas, shbCtx] = makeCanvas(128, 128);
  shbCtx.fillStyle = '#808080';
  shbCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 8) {
    shCtx.fillStyle = '#407b85';
    shCtx.fillRect(0, y, 128, 4);
    shCtx.fillStyle = '#254a52';
    shCtx.fillRect(0, y + 4, 128, 4);

    shbCtx.fillStyle = '#d6d6d6';
    shbCtx.fillRect(0, y, 128, 4);
    shbCtx.fillStyle = '#3a3a3a';
    shbCtx.fillRect(0, y + 4, 128, 4);
  }
  // Mustard horizontal painted shop band across shutter middle + dusty ground patina
  shCtx.fillStyle = 'rgba(227, 168, 73, 0.85)';
  shCtx.fillRect(0, 48, 128, 14);
  const dustGrad = shCtx.createLinearGradient(0, 92, 0, 128);
  dustGrad.addColorStop(0, 'rgba(130, 96, 62, 0)');
  dustGrad.addColorStop(1, 'rgba(130, 96, 62, 0.55)');
  shCtx.fillStyle = dustGrad;
  shCtx.fillRect(0, 92, 128, 36);
  const shutterMap = configureColorTex(new THREE.CanvasTexture(shCanvas), 1, 1);
  const shutterBump = configureDataTex(new THREE.CanvasTexture(shbCanvas), 1, 1);

  // 7. Rich Carved Dark Teak Wood Texture
  const [wdCanvas, wdCtx] = makeCanvas(128, 128);
  wdCtx.fillStyle = '#633920';
  wdCtx.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 4) {
    const tone = 46 + Math.floor(rand() * 24);
    wdCtx.fillStyle = `rgb(${tone + 44},${tone + 15},${tone - 12})`;
    wdCtx.fillRect(x, 0, 3, 128);
  }
  wdCtx.strokeStyle = '#3c2010';
  wdCtx.lineWidth = 3;
  wdCtx.strokeRect(8, 8, 112, 112);
  const woodMap = configureColorTex(new THREE.CanvasTexture(wdCanvas), 1, 1);

  // 8. Stylized Sunlit Braj Earth & Leaf-Green Grass + Bump
  const [terCanvas, tCtx] = makeCanvas(256, 256);
  tCtx.fillStyle = '#aa8a56';
  tCtx.fillRect(0, 0, 256, 256);
  const [terbCanvas, tbCtx] = makeCanvas(256, 256);
  tbCtx.fillStyle = '#808080';
  tbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4800; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const pick = rand();
    if (pick < 0.34) tCtx.fillStyle = '#927646';
    else if (pick < 0.68) tCtx.fillStyle = '#bc9c64';
    else tCtx.fillStyle = '#637c3b';
    tCtx.fillRect(x, y, 4, 4);

    const bv = 94 + Math.floor(rand() * 72);
    tbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    tbCtx.fillRect(x, y, 4, 4);
  }
  const terrainMap = configureColorTex(new THREE.CanvasTexture(terCanvas), 52, 52);
  const terrainBump = configureDataTex(new THREE.CanvasTexture(terbCanvas), 52, 52);

  // 8b. Analog Speedometer Dial Face for Motorcycle Instrument Cluster
  const [spCanvas, spCtx] = makeCanvas(128, 128);
  spCtx.fillStyle = '#181c20';
  spCtx.beginPath();
  spCtx.arc(64, 64, 62, 0, Math.PI * 2);
  spCtx.fill();
  spCtx.strokeStyle = '#e3a849';
  spCtx.lineWidth = 5;
  spCtx.stroke();
  for (let i = 0; i <= 10; i++) {
    const ang = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    spCtx.strokeStyle = i >= 8 ? '#e3563b' : '#f5ebd6';
    spCtx.lineWidth = 3;
    spCtx.beginPath();
    spCtx.moveTo(64 + Math.cos(ang) * 42, 64 + Math.sin(ang) * 42);
    spCtx.lineTo(64 + Math.cos(ang) * 53, 64 + Math.sin(ang) * 53);
    spCtx.stroke();
  }
  // Red needle
  spCtx.strokeStyle = '#ff5436';
  spCtx.lineWidth = 4;
  spCtx.beginPath();
  spCtx.moveTo(64, 64);
  spCtx.lineTo(36, 84);
  spCtx.stroke();
  spCtx.fillStyle = '#e3a849';
  spCtx.beginPath();
  spCtx.arc(64, 64, 7, 0, Math.PI * 2);
  spCtx.fill();
  const speedoDialMap = configureColorTex(new THREE.CanvasTexture(spCanvas), 1, 1);

  // 9. Soft Radial Contact Shadow Disc
  const [csCanvas, csCtx] = makeCanvas(128, 128);
  const rad = csCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  rad.addColorStop(0, 'rgba(14, 9, 5, 0.78)');
  rad.addColorStop(0.55, 'rgba(14, 9, 5, 0.36)');
  rad.addColorStop(1, 'rgba(14, 9, 5, 0)');
  csCtx.fillStyle = rad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(csCanvas);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;
  created.push(contactShadowMap);

  // 10. Ground Ambient Occlusion Skirt Gradient
  const [aoCanvas, aoCtx] = makeCanvas(128, 128);
  const aoGrad = aoCtx.createRadialGradient(64, 64, 24, 64, 64, 62);
  aoGrad.addColorStop(0, 'rgba(14, 9, 5, 0.48)');
  aoGrad.addColorStop(0.72, 'rgba(14, 9, 5, 0.24)');
  aoGrad.addColorStop(1, 'rgba(14, 9, 5, 0)');
  aoCtx.fillStyle = aoGrad;
  aoCtx.fillRect(0, 0, 128, 128);
  const aoSkirtMap = new THREE.CanvasTexture(aoCanvas);
  aoSkirtMap.colorSpace = THREE.SRGBColorSpace;
  created.push(aoSkirtMap);

  return {
    asphaltMap,
    asphaltRoughness,
    highwayMap,
    sidewalkMap,
    sidewalkBump,
    sandstoneMap,
    sandstoneBump,
    templeCarvingMap,
    terracottaTileMap,
    terracottaTileBump,
    plasterBump,
    shutterMap,
    shutterBump,
    woodMap,
    terrainMap,
    terrainBump,
    speedoDialMap,
    contactShadowMap,
    aoSkirtMap,
    dispose: () => {
      created.forEach((t) => t.dispose());
    },
  };
}

export function createSignboardTexture(
  text: string,
  bgColor: string,
  textColor: string,
  borderColor: string,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 128);
  const bgGrad = ctx.createLinearGradient(0, 0, 0, 128);
  bgGrad.addColorStop(0, bgColor);
  bgGrad.addColorStop(1, '#1f1610');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 512, 128);

  // Hand-painted Indian double border & corner lotus dots
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 7;
  ctx.strokeRect(7, 7, 498, 114);
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, 480, 96);

  ctx.fillStyle = borderColor;
  for (const [cx, cy] of [
    [26, 26],
    [486, 26],
    [26, 102],
    [486, 102],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.font = 'bold 33px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 258, 67, 444);

  ctx.fillStyle = textColor;
  ctx.fillText(text, 256, 65, 444);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

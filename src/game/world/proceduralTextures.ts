import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphaltMap: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  highwayMap: THREE.CanvasTexture;
  sidewalkMap: THREE.CanvasTexture;
  sidewalkBump: THREE.CanvasTexture;
  sandstoneMap: THREE.CanvasTexture;
  sandstoneBump: THREE.CanvasTexture;
  plasterBump: THREE.CanvasTexture;
  shutterMap: THREE.CanvasTexture;
  shutterBump: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  terrainMap: THREE.CanvasTexture;
  terrainBump: THREE.CanvasTexture;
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

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const created: THREE.Texture[] = [];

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

  // 1. Detailed Town Asphalt + Roughness Wear Tracks
  const [asphaltCanvas, aCtx] = makeCanvas(256, 256);
  aCtx.fillStyle = '#303338';
  aCtx.fillRect(0, 0, 256, 256);
  // Subtle darker tire wheel tracks
  aCtx.fillStyle = 'rgba(18, 20, 24, 0.25)';
  aCtx.fillRect(58, 0, 34, 256);
  aCtx.fillRect(164, 0, 34, 256);
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 32 + Math.floor(Math.random() * 38);
    aCtx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
    aCtx.fillRect(x, y, 2, 2);
  }
  // Dusty Indian road edge shoulders
  const gradL = aCtx.createLinearGradient(0, 0, 26, 0);
  gradL.addColorStop(0, 'rgba(146, 118, 84, 0.85)');
  gradL.addColorStop(1, 'rgba(146, 118, 84, 0)');
  aCtx.fillStyle = gradL;
  aCtx.fillRect(0, 0, 26, 256);

  const gradR = aCtx.createLinearGradient(230, 0, 256, 0);
  gradR.addColorStop(0, 'rgba(146, 118, 84, 0)');
  gradR.addColorStop(1, 'rgba(146, 118, 84, 0.85)');
  aCtx.fillStyle = gradR;
  aCtx.fillRect(230, 0, 26, 256);

  // Dashed weathered white center markings
  aCtx.fillStyle = '#e5dcc2';
  for (let y = 10; y < 256; y += 64) {
    aCtx.fillRect(125, y, 6, 34);
  }
  const asphaltMap = configureColorTex(new THREE.CanvasTexture(asphaltCanvas), 1, 10);

  const [arCanvas, arCtx] = makeCanvas(256, 256);
  arCtx.fillStyle = '#dcdcdc';
  arCtx.fillRect(0, 0, 256, 256);
  arCtx.fillStyle = '#a8a8a8';
  arCtx.fillRect(58, 0, 34, 256);
  arCtx.fillRect(164, 0, 34, 256);
  for (let i = 0; i < 3500; i++) {
    const v = 160 + Math.floor(Math.random() * 80);
    arCtx.fillStyle = `rgb(${v},${v},${v})`;
    arCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const asphaltRoughness = configureDataTex(new THREE.CanvasTexture(arCanvas), 1, 10);

  // 2. Highway NH-19 Texture
  const [hwCanvas, hCtx] = makeCanvas(256, 256);
  hCtx.fillStyle = '#282b30';
  hCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5500; i++) {
    const v = 28 + Math.floor(Math.random() * 28);
    hCtx.fillStyle = `rgb(${v},${v + 1},${v + 2})`;
    hCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  hCtx.fillStyle = '#f2efe4';
  hCtx.fillRect(12, 0, 6, 256);
  hCtx.fillRect(238, 0, 6, 256);
  hCtx.fillStyle = '#f5b82e';
  for (let y = 10; y < 256; y += 64) {
    hCtx.fillRect(123, y, 10, 38);
  }
  const highwayMap = configureColorTex(new THREE.CanvasTexture(hwCanvas), 1, 20);

  // 3. Interlocking Indian Sidewalk Paver Tiles (Patari)
  const [swCanvas, swCtx] = makeCanvas(256, 256);
  swCtx.fillStyle = '#b4a38a';
  swCtx.fillRect(0, 0, 256, 256);
  const tileSize = 32;
  for (let y = 0; y < 256; y += tileSize) {
    for (let x = 0; x < 256; x += tileSize) {
      const alt = ((x / tileSize) + (y / tileSize)) % 2 === 0;
      const base = alt ? 176 : 162;
      swCtx.fillStyle = `rgb(${base},${base - 18},${base - 38})`;
      swCtx.fillRect(x + 2, y + 2, tileSize - 4, tileSize - 4);
    }
  }
  const sidewalkMap = configureColorTex(new THREE.CanvasTexture(swCanvas), 2, 16);

  const [swbCanvas, swbCtx] = makeCanvas(256, 256);
  swbCtx.fillStyle = '#c0c0c0';
  swbCtx.fillRect(0, 0, 256, 256);
  swbCtx.strokeStyle = '#404040';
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

  // 4. Braj Red Sandstone Texture + Deep Carved Mortar Bump
  const [sandCanvas, sCtx] = makeCanvas(256, 256);
  sCtx.fillStyle = '#ad5234';
  sCtx.fillRect(0, 0, 256, 256);
  const rows = 8;
  const cols = 4;
  const rowH = 256 / rows;
  const colW = 256 / cols;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const shade = 158 + Math.floor(Math.random() * 40);
      const g = 72 + Math.floor(Math.random() * 24);
      const b = 46 + Math.floor(Math.random() * 18);
      sCtx.fillStyle = `rgb(${shade},${g},${b})`;
      sCtx.fillRect(c * colW + offset + 2, r * rowH + 2, colW - 4, rowH - 4);
      // Subtle sandstone vein highlights
      sCtx.fillStyle = 'rgba(240, 180, 120, 0.14)';
      sCtx.fillRect(c * colW + offset + 5, r * rowH + 6, colW - 10, 4);
    }
  }
  const sandstoneMap = configureColorTex(new THREE.CanvasTexture(sandCanvas), 2, 2);

  const [sbCanvas, sbCtx] = makeCanvas(256, 256);
  sbCtx.fillStyle = '#b4b4b4';
  sbCtx.fillRect(0, 0, 256, 256);
  sbCtx.strokeStyle = '#303030';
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

  // 5. Stucco Plaster Bump Map
  const [plCanvas, pCtx] = makeCanvas(256, 256);
  pCtx.fillStyle = '#848484';
  pCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8000; i++) {
    const v = 98 + Math.floor(Math.random() * 58);
    pCtx.fillStyle = `rgb(${v},${v},${v})`;
    pCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
  }
  const plasterBump = configureDataTex(new THREE.CanvasTexture(plCanvas), 3, 2);

  // 6. Corrugated Shop Rolling Shutter Map + Bump
  const [shCanvas, shCtx] = makeCanvas(128, 128);
  shCtx.fillStyle = '#5a6a75';
  shCtx.fillRect(0, 0, 128, 128);
  const [shbCanvas, shbCtx] = makeCanvas(128, 128);
  shbCtx.fillStyle = '#808080';
  shbCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 8) {
    shCtx.fillStyle = '#70828f';
    shCtx.fillRect(0, y, 128, 4);
    shCtx.fillStyle = '#3f4b54';
    shCtx.fillRect(0, y + 4, 128, 4);

    shbCtx.fillStyle = '#d6d6d6';
    shbCtx.fillRect(0, y, 128, 4);
    shbCtx.fillStyle = '#3a3a3a';
    shbCtx.fillRect(0, y + 4, 128, 4);
  }
  const shutterMap = configureColorTex(new THREE.CanvasTexture(shCanvas), 1, 1);
  const shutterBump = configureDataTex(new THREE.CanvasTexture(shbCanvas), 1, 1);

  // 7. Rich Dark Teak Wood Texture
  const [wdCanvas, wdCtx] = makeCanvas(128, 128);
  wdCtx.fillStyle = '#5a351e';
  wdCtx.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 4) {
    const tone = 42 + Math.floor(Math.random() * 24);
    wdCtx.fillStyle = `rgb(${tone + 38},${tone + 12},${tone - 12})`;
    wdCtx.fillRect(x, 0, 3, 128);
  }
  const woodMap = configureColorTex(new THREE.CanvasTexture(wdCanvas), 1, 1);

  // 8. Terrain Earth & Grass + Bump
  const [terCanvas, tCtx] = makeCanvas(256, 256);
  tCtx.fillStyle = '#9c8356';
  tCtx.fillRect(0, 0, 256, 256);
  const [terbCanvas, tbCtx] = makeCanvas(256, 256);
  tbCtx.fillStyle = '#808080';
  tbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 7500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const pick = Math.random();
    if (pick < 0.35) tCtx.fillStyle = '#877548';
    else if (pick < 0.68) tCtx.fillStyle = '#ad9262';
    else tCtx.fillStyle = '#677b3d';
    tCtx.fillRect(x, y, 3, 3);

    const bv = 90 + Math.floor(Math.random() * 75);
    tbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    tbCtx.fillRect(x, y, 3, 3);
  }
  const terrainMap = configureColorTex(new THREE.CanvasTexture(terCanvas), 52, 52);
  const terrainBump = configureDataTex(new THREE.CanvasTexture(terbCanvas), 52, 52);

  // 9. Soft Radial Contact Shadow Disc
  const [csCanvas, csCtx] = makeCanvas(128, 128);
  const rad = csCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  rad.addColorStop(0, 'rgba(10, 7, 4, 0.78)');
  rad.addColorStop(0.55, 'rgba(10, 7, 4, 0.36)');
  rad.addColorStop(1, 'rgba(10, 7, 4, 0)');
  csCtx.fillStyle = rad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(csCanvas);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;
  created.push(contactShadowMap);

  // 10. Ground Ambient Occlusion Skirt Gradient (soft darkened edge around building plinths)
  const [aoCanvas, aoCtx] = makeCanvas(128, 128);
  const aoGrad = aoCtx.createRadialGradient(64, 64, 24, 64, 64, 62);
  aoGrad.addColorStop(0, 'rgba(12, 8, 4, 0.45)');
  aoGrad.addColorStop(0.72, 'rgba(12, 8, 4, 0.22)');
  aoGrad.addColorStop(1, 'rgba(12, 8, 4, 0)');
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
    plasterBump,
    shutterMap,
    shutterBump,
    woodMap,
    terrainMap,
    terrainBump,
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
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 128);

  // Subtle decorative Indian corner motifs
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 7;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, 480, 96);

  ctx.fillStyle = textColor;
  ctx.font = 'bold 33px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 65, 452);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

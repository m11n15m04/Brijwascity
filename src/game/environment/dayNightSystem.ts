import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import type { GraphicsQuality, WeatherType } from '../../config/gameConfig';

export interface StreetLampRef {
  bulbMat: THREE.MeshStandardMaterial;
  x: number;
  z: number;
  maxEmissive?: number;
}

const _fogColor = new THREE.Color();
const _sunColor = new THREE.Color();
const _hemiSky = new THREE.Color();
const _hemiGround = new THREE.Color();
const _sunVec = new THREE.Vector3();

export class DayNightSystem {
  public sunLight: THREE.DirectionalLight;
  public hemiLight: THREE.HemisphereLight;
  public nightPoolLights: THREE.PointLight[] = [];
  private sky: Sky;
  private stars: THREE.Points;
  private lamps: StreetLampRef[] = [];
  private scene: THREE.Scene;

  // Rain particles (pooled Points)
  private rainPoints: THREE.Points;
  private rainPositions: Float32Array;
  private rainCount = 520;

  constructor(scene: THREE.Scene, isSoftwareGl: boolean) {
    this.scene = scene;

    // Physical Atmospheric Sky Dome (Rayleigh / Mie scattering)
    this.sky = new Sky();
    this.sky.scale.setScalar(2200);
    const skyUniforms = this.sky.material.uniforms;
    skyUniforms.rayleigh.value = 2.4;
    skyUniforms.mieCoefficient.value = 0.006;
    skyUniforms.mieDirectionalG.value = 0.80;
    scene.add(this.sky);

    // Subtle Night Starfield Dome
    const starCount = 260;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.15 + Math.random() * 0.85);
      const r = 740;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xfff5e0,
      size: 1.8,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    });
    this.stars = new THREE.Points(starGeo, starMat);
    scene.add(this.stars);

    // Key Directional Sun Light (sole shadow caster, tight shadow frustum)
    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.35);
    this.sunLight.position.set(45, 70, 35);
    if (!isSoftwareGl) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      const d = 52;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.camera.near = 5;
      this.sunLight.shadow.camera.far = 190;
      this.sunLight.shadow.bias = -0.0004;
      this.sunLight.shadow.normalBias = 0.02;
      this.sunLight.shadow.radius = 2.2;
    }
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    // Warm/cool Hemisphere fill
    this.hemiLight = new THREE.HemisphereLight(0x8ec5fc, 0x8f6b43, 0.82);
    scene.add(this.hemiLight);

    // 4 active unshadowed PointLights for key evening town hubs
    const lightPositions = [
      { x: 0, y: 5.5, z: -20, color: 0xffaa44 },
      { x: -12, y: 5.5, z: 4, color: 0xffb35c },
      { x: 36, y: 5.5, z: -8, color: 0xffbe6b },
      { x: -36, y: 5.0, z: -64, color: 0xff9838 },
    ];
    for (const lp of lightPositions) {
      const pl = new THREE.PointLight(lp.color, 0, 28, 1.5);
      pl.position.set(lp.x, lp.y, lp.z);
      scene.add(pl);
      this.nightPoolLights.push(pl);
    }

    // Horizon Fog matched to atmospheric sky
    scene.fog = new THREE.FogExp2(0xd8c6a8, 0.0044);
    scene.background = new THREE.Color(0x9bc7e8);

    // Pooled rain streaks
    this.rainPositions = new Float32Array(this.rainCount * 3);
    for (let i = 0; i < this.rainCount; i++) {
      this.rainPositions[i * 3] = (Math.random() - 0.5) * 65;
      this.rainPositions[i * 3 + 1] = Math.random() * 24;
      this.rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 65;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const rainMat = new THREE.PointsMaterial({
      color: 0xcbe4f5,
      size: 0.16,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    this.rainPoints = new THREE.Points(rainGeo, rainMat);
    this.rainPoints.visible = false;
    this.rainPoints.frustumCulled = false;
    scene.add(this.rainPoints);
  }

  public registerLamp(lamp: StreetLampRef): void {
    this.lamps.push(lamp);
  }

  public update(
    worldTimeHours: number,
    weather: WeatherType,
    focusX: number,
    focusZ: number,
    dt: number,
    quality: GraphicsQuality = 'high',
  ): void {
    const h = ((worldTimeHours % 24) + 24) % 24;
    const sunAngle = ((h - 6) / 24) * Math.PI * 2;
    const sunElevation = Math.sin(sunAngle); // -1..+1
    const sunHoriz = Math.cos(sunAngle);

    // Update Sky shader uniforms (no deprecated turbidity assignment)
    const skyUniforms = this.sky.material.uniforms;
    const elevDeg = THREE.MathUtils.clamp(sunElevation * 78, -6, 78);
    const phi = THREE.MathUtils.degToRad(90 - elevDeg);
    const theta = THREE.MathUtils.degToRad(110 + sunHoriz * 55);
    _sunVec.setFromSphericalCoords(1, phi, theta);
    skyUniforms.sunPosition.value.copy(_sunVec);
    skyUniforms.mieCoefficient.value =
      weather === 'haze' ? 0.022 : weather === 'rain' ? 0.032 : 0.006;
    skyUniforms.rayleigh.value = weather === 'rain' ? 0.9 : weather === 'haze' ? 1.5 : 2.6;

    // Hide Sky mesh smoothly into deep night sky at night
    const dayFactor = THREE.MathUtils.smoothstep(sunElevation, -0.15, 0.35);
    this.sky.visible = dayFactor > 0.04;
    const starMat = this.stars.material as THREE.PointsMaterial;
    starMat.opacity = Math.max(0, (1 - dayFactor * 2.5) * 0.85);
    this.stars.visible = starMat.opacity > 0.02;
    this.stars.position.set(focusX * 0.4, 0, focusZ * 0.4);

    // Directional Sun Shadow Frustum centered on player
    this.sunLight.target.position.set(focusX, 0, focusZ);
    const sunDist = 85;
    const elevClamped = Math.max(0.2, Math.abs(sunElevation));
    this.sunLight.position.set(
      focusX + sunHoriz * sunDist,
      elevClamped * sunDist,
      focusZ + 32,
    );

    const goldenFactor =
      Math.max(0, 1 - Math.abs(sunElevation - 0.14) * 3.4) * (sunElevation > -0.2 ? 1 : 0);

    const nightSky = 0x0b1326;
    const dawnSky = 0xf0935b;
    const daySky = weather === 'rain' ? 0x6b8296 : weather === 'haze' ? 0xe0c597 : 0x8ec3e8;

    _fogColor.setHex(nightSky).lerp(_sunColor.setHex(daySky), dayFactor);
    if (goldenFactor > 0.01 && weather !== 'rain') {
      _fogColor.lerp(_sunColor.setHex(dawnSky), goldenFactor * 0.62);
    }
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(_fogColor);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(_fogColor);
      const qBoost = quality === 'low' ? 0.0014 : quality === 'medium' ? 0.0005 : 0;
      const baseDensity = weather === 'haze' ? 0.0058 : weather === 'rain' ? 0.0074 : 0.0021;
      this.scene.fog.density = baseDensity + qBoost + (1 - dayFactor) * 0.0014;
    }

    const weatherDim = weather === 'rain' ? 0.56 : weather === 'haze' ? 0.84 : 1.0;
    this.sunLight.intensity = (0.48 + dayFactor * 3.15) * weatherDim;
    _sunColor.setHex(0x88a8e6).lerp(_hemiSky.setHex(0xfff0d1), dayFactor);
    if (goldenFactor > 0.05) {
      _sunColor.lerp(_hemiSky.setHex(0xffa44d), goldenFactor * 0.7);
    }
    this.sunLight.color.copy(_sunColor);

    this.hemiLight.intensity = (0.44 + dayFactor * 0.82) * weatherDim;
    _hemiSky.setHex(0x28385e).lerp(_sunColor.setHex(0xa3d4ff), dayFactor);
    _hemiGround.setHex(0x221810).lerp(_sunColor.setHex(0x9e7448), dayFactor);
    this.hemiLight.color.copy(_hemiSky);
    this.hemiLight.groundColor.copy(_hemiGround);

    const nightWeight = 1 - THREE.MathUtils.smoothstep(sunElevation, -0.1, 0.22);
    for (let i = 0; i < this.nightPoolLights.length; i++) {
      this.nightPoolLights[i].intensity = nightWeight * 17;
    }
    for (let i = 0; i < this.lamps.length; i++) {
      const maxE = this.lamps[i].maxEmissive ?? 2.4;
      const minE = maxE * 0.08;
      this.lamps[i].bulbMat.emissiveIntensity = minE + nightWeight * (maxE - minE);
    }

    if (weather === 'rain') {
      this.rainPoints.visible = true;
      this.rainPoints.position.set(focusX, 0, focusZ);
      const posAttr = this.rainPoints.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const fallSpeed = 24 * dt;
      for (let i = 0; i < this.rainCount; i++) {
        let y = arr[i * 3 + 1] - fallSpeed;
        if (y < 0) y += 24;
        arr[i * 3 + 1] = y;
      }
      posAttr.needsUpdate = true;
    } else {
      this.rainPoints.visible = false;
    }
  }

  public dispose(): void {
    this.lamps.length = 0;
    this.sky.geometry.dispose();
    (this.sky.material as THREE.Material).dispose();
    this.stars.geometry.dispose();
    (this.stars.material as THREE.Material).dispose();
    this.rainPoints.geometry.dispose();
    (this.rainPoints.material as THREE.Material).dispose();
  }
}

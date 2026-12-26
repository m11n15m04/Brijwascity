import * as THREE from 'three';

const _anchor = new THREE.Vector3();
const _desiredPos = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();

export class ThirdPersonCamera {
  public camera: THREE.PerspectiveCamera;
  public yaw = -0.34;
  public pitch = 0.16;
  private currentPos = new THREE.Vector3(-14, 3.2, 14);
  private currentLook = new THREE.Vector3(-12, 1.8, 6);
  private raycaster = new THREE.Raycaster();
  private trauma = 0;
  private titleTime = 0;
  private manualRotateCooldown = 0;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(58, aspect, 0.2, 960);
    this.camera.position.copy(this.currentPos);
  }

  public addTrauma(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  public rotate(deltaX: number, deltaY: number, sensitivity: number): void {
    this.manualRotateCooldown = 1.05;
    this.yaw -= deltaX * 0.0042 * sensitivity;
    this.pitch = THREE.MathUtils.clamp(
      this.pitch + deltaY * 0.0032 * sensitivity,
      -0.18,
      1.05,
    );
  }

  public snapBehind(targetPos: THREE.Vector3, targetYaw: number, distance: number): void {
    this.yaw = targetYaw;
    this.pitch = 0.16;
    const hDist = Math.cos(this.pitch) * distance;
    const vDist = Math.sin(this.pitch) * distance;
    this.currentPos.set(
      targetPos.x + Math.sin(this.yaw) * hDist,
      targetPos.y + 1.6 + vDist,
      targetPos.z + Math.cos(this.yaw) * hDist,
    );
    this.currentLook.set(targetPos.x, targetPos.y + 1.65, targetPos.z);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }

  public updateTitleOrbit(dt: number): void {
    this.titleTime += dt;
    const angle = 0.55 + this.titleTime * 0.12;
    const cx = -6 + Math.cos(angle) * 40;
    const cz = -6 + Math.sin(angle) * 40;
    const cy = 14.5 + Math.sin(this.titleTime * 0.35) * 1.8;
    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(-3, 7.2, -22);
    if (this.camera.fov !== 54) {
      this.camera.fov = 54;
      this.camera.updateProjectionMatrix();
    }
  }

  public updateFollow(
    dt: number,
    targetPos: THREE.Vector3,
    desiredDistance: number,
    speedKmh: number,
    isRiding: boolean,
    occluders: THREE.Object3D[],
    extraDistance = 0,
    anchorHeightOffset = 0,
    targetYaw?: number,
    leanAngle = 0,
  ): void {
    this.manualRotateCooldown = Math.max(0, this.manualRotateCooldown - dt);

    // Gentle chase-camera alignment behind vehicle when moving without manual mouse drag
    if (isRiding && targetYaw !== undefined && speedKmh > 5 && this.manualRotateCooldown <= 0) {
      let diff = targetYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const followLambda = 1.6 + Math.min(2.2, speedKmh * 0.04);
      this.yaw += diff * (1 - Math.exp(-followLambda * dt));
    }

    // Dynamic speed FOV kick
    const targetFov = isRiding ? 58 + Math.min(15, speedKmh * 0.16) : 58;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }

    _anchor.set(
      targetPos.x,
      targetPos.y + (isRiding ? 1.65 : 1.5) + anchorHeightOffset,
      targetPos.z,
    );

    const dist = (isRiding ? desiredDistance + 1.2 : desiredDistance) + extraDistance;
    const horizDist = Math.cos(this.pitch) * dist;
    const vertDist = Math.sin(this.pitch) * dist;

    _desiredPos.set(
      _anchor.x + Math.sin(this.yaw) * horizDist,
      _anchor.y + vertDist,
      _anchor.z + Math.cos(this.yaw) * horizDist,
    );

    // Prevent camera from going below terrain when near ground
    if (anchorHeightOffset < 0.5 && _desiredPos.y < targetPos.y + 0.65) {
      _desiredPos.y = targetPos.y + 0.65;
    }

    // Raycast against building occluders to pull camera in cleanly before clipping
    _rayDir.copy(_desiredPos).sub(_anchor);
    const fullDist = _rayDir.length();
    if (fullDist > 0.1 && occluders.length > 0) {
      _rayDir.normalize();
      this.raycaster.set(_anchor, _rayDir);
      this.raycaster.near = 0.25;
      this.raycaster.far = fullDist;
      const hits = this.raycaster.intersectObjects(occluders, false);
      if (hits.length > 0) {
        const pullDist = Math.max(1.3, hits[0].distance - 0.35);
        _desiredPos.copy(_anchor).addScaledVector(_rayDir, pullDist);
      }
    }

    const posAlpha = 1 - Math.exp(-10 * dt);
    this.currentPos.lerp(_desiredPos, posAlpha);

    _lookTarget.set(targetPos.x, targetPos.y + 1.35, targetPos.z);
    const lookAlpha = 1 - Math.exp(-14 * dt);
    this.currentLook.lerp(_lookTarget, lookAlpha);

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);

    if (isRiding && Math.abs(leanAngle) > 0.01) {
      this.camera.rotation.z += leanAngle * 0.045;
    }

    // Trauma shake
    if (this.trauma > 0.001) {
      const shake = this.trauma * this.trauma;
      this.camera.rotation.z += (Math.random() - 0.5) * 0.06 * shake;
      this.camera.rotation.x += (Math.random() - 0.5) * 0.04 * shake;
      this.trauma = Math.max(0, this.trauma - dt * 1.9);
    }
  }

  public resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }
}

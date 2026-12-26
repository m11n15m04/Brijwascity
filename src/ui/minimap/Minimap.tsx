import React, { useEffect, useRef } from 'react';
import { BUILDINGS, NPCS, ROADS } from '../../config/worldData';
import { getActiveMission, getActiveSideMission } from '../../game/missions/missionManager';
import {
  GOVARDHAN_HILL,
  KUSUM_SAROVAR_BASIN,
  YAMUNA_BRIDGES,
  yamunaCenterX,
  yamunaHalfWidth,
} from '../../game/world/brajTerrain';
import { useGameStore } from '../../store/gameStore';

export const Minimap: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const playerPos = useGameStore((s) => s.playerPos);
  const playerYaw = useGameStore((s) => s.playerYaw);
  const motorcyclePos = useGameStore((s) => s.motorcyclePos);
  const tractorPos = useGameStore((s) => s.tractorPos);
  const isRiding = useGameStore((s) => s.isRiding);
  const isDrivingTractor = useGameStore((s) => s.isDrivingTractor);
  const missions = useGameStore((s) => s.missions);
  const sideMissions = useGameStore((s) => s.sideMissions);
  const activeSideMissionId = useGameStore((s) => s.activeSideMissionId);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 136;
    const half = size / 2;
    const scale = 0.65; // ~105m radius visible

    ctx.clearRect(0, 0, size, size);

    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.clip();

    // Background warm terrain
    ctx.fillStyle = '#231c14';
    ctx.fillRect(0, 0, size, size);

    // Subtle grid
    ctx.strokeStyle = 'rgba(227, 168, 73, 0.08)';
    ctx.lineWidth = 1;
    for (let g = 16; g < size; g += 24) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, g);
      ctx.lineTo(size, g);
      ctx.stroke();
    }

    const toMini = (wx: number, wz: number) => ({
      x: half + (wx - playerPos.x) * scale,
      y: half + (wz - playerPos.z) * scale,
    });

    // Govardhan Hill subtle contour when nearby
    const gHill = toMini(GOVARDHAN_HILL.centerX, GOVARDHAN_HILL.centerZ);
    if (Math.hypot(gHill.x - half, gHill.y - half) < size + GOVARDHAN_HILL.radiusZ * scale) {
      ctx.fillStyle = 'rgba(130, 108, 74, 0.42)';
      ctx.beginPath();
      ctx.ellipse(
        gHill.x,
        gHill.y,
        GOVARDHAN_HILL.radiusX * scale,
        GOVARDHAN_HILL.radiusZ * scale,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    // Continuous Yamuna River Polygon across visible Z span
    const zMin = playerPos.z - 135;
    const zMax = playerPos.z + 135;
    const stepZ = 15;
    ctx.fillStyle = '#1e5b68';
    ctx.beginPath();
    let started = false;
    for (let z = zMin; z <= zMax; z += stepZ) {
      const cx = yamunaCenterX(z);
      const hw = yamunaHalfWidth(z);
      const p = toMini(cx - hw, z);
      if (!started) {
        ctx.moveTo(p.x, p.y);
        started = true;
      } else {
        ctx.lineTo(p.x, p.y);
      }
    }
    for (let z = zMax; z >= zMin; z -= stepZ) {
      const cx = yamunaCenterX(z);
      const hw = yamunaHalfWidth(z);
      const p = toMini(cx + hw, z);
      ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.fill();

    // Kusum Sarovar water tank
    const kPos = toMini(KUSUM_SAROVAR_BASIN.centerX, KUSUM_SAROVAR_BASIN.centerZ);
    const kHalfPx = KUSUM_SAROVAR_BASIN.halfSize * scale;
    if (Math.abs(kPos.x - half) < size && Math.abs(kPos.y - half) < size) {
      ctx.fillStyle = '#257080';
      ctx.fillRect(kPos.x - kHalfPx, kPos.y - kHalfPx, kHalfPx * 2, kHalfPx * 2);
      ctx.strokeStyle = '#d49a6a';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(kPos.x - kHalfPx, kPos.y - kHalfPx, kHalfPx * 2, kHalfPx * 2);
    }

    // Roads
    for (const r of ROADS) {
      if (Math.hypot(r.x - playerPos.x, r.z - playerPos.z) > Math.max(r.length, r.width) + 130) {
        continue;
      }
      const p = toMini(r.x, r.z);
      ctx.save();
      ctx.translate(p.x, p.y);
      if (r.rotationY) ctx.rotate(-r.rotationY);
      ctx.fillStyle = r.isHighway ? '#4b5059' : '#3a3c42';
      ctx.fillRect(
        -(r.width * scale) / 2,
        -(r.length * scale) / 2,
        r.width * scale,
        r.length * scale,
      );
      ctx.restore();
    }

    // Yamuna Bridge Decks
    for (const br of YAMUNA_BRIDGES) {
      const bp = toMini((br.xStart + br.xEnd) / 2, br.zCenter);
      const bw = (br.xEnd - br.xStart) * scale;
      const bh = br.halfWidthZ * 2 * scale;
      ctx.fillStyle = '#9b7b56';
      ctx.fillRect(bp.x - bw / 2, bp.y - bh / 2, bw, bh);
    }

    // Buildings
    ctx.fillStyle = '#8b6a48';
    for (const b of BUILDINGS) {
      if (Math.abs(b.x - playerPos.x) > 135 || Math.abs(b.z - playerPos.z) > 135) continue;
      const p = toMini(b.x, b.z);
      ctx.fillRect(
        p.x - (b.width * scale) / 2,
        p.y - (b.depth * scale) / 2,
        b.width * scale,
        b.depth * scale,
      );
    }

    // NPCs
    for (const n of NPCS) {
      if (Math.abs(n.x - playerPos.x) > 130 || Math.abs(n.z - playerPos.z) > 130) continue;
      const p = toMini(n.x, n.z);
      ctx.fillStyle = n.isVillain ? '#e85d5d' : '#6ad1e3';
      ctx.beginPath();
      ctx.arc(p.x, p.y, n.isVillain ? 2.6 : 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Motorcycle marker
    if (!isRiding) {
      const mp = toMini(motorcyclePos.x, motorcyclePos.z);
      ctx.fillStyle = '#e85d35';
      ctx.beginPath();
      ctx.arc(mp.x, mp.y, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Tractor marker
    if (!isDrivingTractor) {
      const tp = toMini(tractorPos.x, tractorPos.z);
      ctx.fillStyle = '#4db85c';
      ctx.beginPath();
      ctx.arc(tp.x, tp.y, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    const drawPin = (wx: number, wz: number, fillColor: string) => {
      const tx = (wx - playerPos.x) * scale;
      const tz = (wz - playerPos.z) * scale;
      const dist = Math.hypot(tx, tz);
      const maxR = half - 9;
      const cx = dist > maxR ? half + (tx / dist) * maxR : half + tx;
      const cy = dist > maxR ? half + (tz / dist) * maxR : half + tz;

      ctx.fillStyle = fillColor;
      ctx.beginPath();
      ctx.arc(cx, cy, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#140f0a';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    };

    // Active Main Story objective pin
    const active = getActiveMission(missions);
    if (active?.step.targetPos) {
      drawPin(active.step.targetPos.x, active.step.targetPos.z, '#ffbf38');
    }

    // Active Side Mission objective pin (Cyan)
    const activeSide = getActiveSideMission(sideMissions, activeSideMissionId);
    if (activeSide?.step.targetPos) {
      drawPin(activeSide.step.targetPos.x, activeSide.step.targetPos.z, '#52e3f7');
    }

    // Player directional triangle at center
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(-playerYaw);
    ctx.fillStyle = '#fff5df';
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(4.5, 4.5);
    ctx.lineTo(0, 2.2);
    ctx.lineTo(-4.5, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }, [
    playerPos,
    playerYaw,
    motorcyclePos,
    tractorPos,
    isRiding,
    isDrivingTractor,
    missions,
    sideMissions,
    activeSideMissionId,
  ]);

  return (
    <div className="relative w-[136px] h-[136px] rounded-full border-2 border-[#e3a849]/65 bg-[#16110c] shadow-[0_6px_24px_rgba(0,0,0,0.65)] overflow-hidden">
      <canvas ref={canvasRef} width={136} height={136} className="block w-full h-full" />
      <span className="absolute top-1 left-1/2 -translate-x-1/2 text-[9px] font-bold tracking-widest text-[#f5ca7b]">
        N
      </span>
    </div>
  );
};

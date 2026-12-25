import React, { useEffect, useRef } from 'react';
import { BUILDINGS, NPCS, ROADS } from '../../config/worldData';
import { getActiveMission } from '../../game/missions/missionLogic';
import { useGameStore } from '../../store/gameStore';

export const Minimap: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const playerPos = useGameStore((s) => s.playerPos);
  const playerYaw = useGameStore((s) => s.playerYaw);
  const motorcyclePos = useGameStore((s) => s.motorcyclePos);
  const isRiding = useGameStore((s) => s.isRiding);
  const missions = useGameStore((s) => s.missions);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 136;
    const half = size / 2;
    const scale = 0.72; // 1m = 0.72px -> ~94m radius visible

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

    // Roads
    for (const r of ROADS) {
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

    // Buildings
    ctx.fillStyle = '#8b6a48';
    for (const b of BUILDINGS) {
      const p = toMini(b.x, b.z);
      ctx.fillRect(
        p.x - (b.width * scale) / 2,
        p.y - (b.depth * scale) / 2,
        b.width * scale,
        b.depth * scale,
      );
    }

    // NPCs
    ctx.fillStyle = '#6ad1e3';
    for (const n of NPCS) {
      const p = toMini(n.x, n.z);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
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

    // Active mission objective pin (clamped to minimap edge if distant)
    const active = getActiveMission(missions);
    if (active?.step.targetPos) {
      const tx = (active.step.targetPos.x - playerPos.x) * scale;
      const tz = (active.step.targetPos.z - playerPos.z) * scale;
      const dist = Math.hypot(tx, tz);
      const maxR = half - 9;
      const cx = dist > maxR ? half + (tx / dist) * maxR : half + tx;
      const cy = dist > maxR ? half + (tz / dist) * maxR : half + tz;

      ctx.fillStyle = '#ffbf38';
      ctx.beginPath();
      ctx.arc(cx, cy, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#140f0a';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Player directional triangle at center
    ctx.save();
    ctx.translate(half, half);
    // Player yaw=0 faces -Z (up on minimap)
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
  }, [playerPos, playerYaw, motorcyclePos, isRiding, missions]);

  return (
    <div className="relative w-[136px] h-[136px] rounded-full border-2 border-[#e3a849]/65 bg-[#16110c] shadow-[0_6px_24px_rgba(0,0,0,0.65)] overflow-hidden">
      <canvas ref={canvasRef} width={136} height={136} className="block w-full h-full" />
      <span className="absolute top-1 left-1/2 -translate-x-1/2 text-[9px] font-bold tracking-widest text-[#f5ca7b]">
        N
      </span>
    </div>
  );
};

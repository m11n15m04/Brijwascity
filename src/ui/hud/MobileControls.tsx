import React, { useEffect, useRef, useState } from 'react';
import type { DesiFrontierEngine } from '../../game/engine/DesiFrontierEngine';
import { useGameStore } from '../../store/gameStore';

interface MobileControlsProps {
  engineRef: React.RefObject<DesiFrontierEngine | null>;
}

export const MobileControls: React.FC<MobileControlsProps> = ({ engineRef }) => {
  const mobilePref = useGameStore((s) => s.settings.mobileControls);
  const isRiding = useGameStore((s) => s.isRiding);
  const isDrivingTractor = useGameStore((s) => s.isDrivingTractor);
  const activeFleetVehicleId = useGameStore((s) => s.activeFleetVehicleId);
  const combat = useGameStore((s) => s.combat);
  const interactionTarget = useGameStore((s) => s.interactionTarget);
  const activeDialogue = useGameStore((s) => s.activeDialogue);
  const shopOpen = useGameStore((s) => s.shopOpen);
  const showroomOpen = useGameStore((s) => s.showroomOpen);
  const fullMapOpen = useGameStore((s) => s.fullMapOpen);
  const journalOpen = useGameStore((s) => s.journalOpen);
  const activeActivity = useGameStore((s) => s.activeActivity);
  const setFullMapOpen = useGameStore((s) => s.setFullMapOpen);
  const setJournalOpen = useGameStore((s) => s.setJournalOpen);
  const setShowroomOpen = useGameStore((s) => s.setShowroomOpen);
  const setPhase = useGameStore((s) => s.setPhase);

  const [isMobileDevice, setIsMobileDevice] = useState(false);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const joyTouchId = useRef<number | null>(null);
  const joyCenter = useRef({ x: 0, y: 0 });
  const camTouchId = useRef<number | null>(null);
  const camLast = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const check = () => {
      const coarse = window.matchMedia?.('(pointer: coarse)').matches;
      setIsMobileDevice(coarse || window.innerWidth <= 820);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const visible = mobilePref === 'on' || (mobilePref === 'auto' && isMobileDevice);
  if (
    !visible ||
    activeDialogue ||
    shopOpen ||
    showroomOpen ||
    fullMapOpen ||
    journalOpen ||
    activeActivity
  ) {
    return null;
  }

  const maxRadius = 42;
  const inVehicle = isRiding || isDrivingTractor || Boolean(activeFleetVehicleId);
  const isAircraft =
    activeFleetVehicleId === 'pushpak_airplane' || activeFleetVehicleId === 'braj_helicopter';

  const onJoyStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (joyTouchId.current !== null) return;
    const t = e.changedTouches[0];
    const rect = e.currentTarget.getBoundingClientRect();
    joyTouchId.current = t.identifier;
    joyCenter.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoy(t.clientX, t.clientY);
  };

  const updateJoy = (cx: number, cy: number) => {
    const dx = cx - joyCenter.current.x;
    const dy = cy - joyCenter.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxRadius);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;
    setKnob({ x: kx, y: ky });
    engineRef.current?.setMobileMove(kx / maxRadius, -ky / maxRadius);
  };

  const onJoyMove = (e: React.TouchEvent<HTMLDivElement>) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === joyTouchId.current) {
        updateJoy(t.clientX, t.clientY);
      }
    }
  };

  const onJoyEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyTouchId.current) {
        joyTouchId.current = null;
        setKnob({ x: 0, y: 0 });
        engineRef.current?.setMobileMove(0, 0);
      }
    }
  };

  const onCamStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (camTouchId.current !== null) return;
    const t = e.changedTouches[0];
    camTouchId.current = t.identifier;
    camLast.current = { x: t.clientX, y: t.clientY };
  };

  const onCamMove = (e: React.TouchEvent<HTMLDivElement>) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === camTouchId.current) {
        const dx = t.clientX - camLast.current.x;
        const dy = t.clientY - camLast.current.y;
        camLast.current = { x: t.clientX, y: t.clientY };
        engineRef.current?.rotateCamera(dx * 1.4, dy * 1.2);
      }
    }
  };

  const onCamEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === camTouchId.current) {
        camTouchId.current = null;
      }
    }
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none safe-bottom safe-left safe-right">
      {/* Right-side invisible camera swipe zone */}
      <div
        onTouchStart={onCamStart}
        onTouchMove={onCamMove}
        onTouchEnd={onCamEnd}
        onTouchCancel={onCamEnd}
        className="pointer-events-auto absolute right-0 top-16 bottom-44 w-1/2"
        aria-label="Camera swipe area"
      />

      {/* Left Virtual Joystick */}
      <div
        onTouchStart={onJoyStart}
        onTouchMove={onJoyMove}
        onTouchEnd={onJoyEnd}
        onTouchCancel={onJoyEnd}
        className="pointer-events-auto absolute bottom-8 left-5 flex h-28 w-28 items-center justify-center rounded-full border-2 border-[#e3a849]/50 bg-[#140e09]/65"
        aria-label="Movement joystick"
      >
        <div
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
          className="h-12 w-12 rounded-full border-2 border-[#fff3d6] bg-[#e3a849]/80 shadow-lg"
        />
      </div>

      {/* Right Action Cluster */}
      <div className="pointer-events-auto absolute bottom-7 right-4 flex flex-col items-end gap-2.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowroomOpen(true)}
            className="h-9 rounded-full border border-[#e3a849]/45 bg-[#1b140d]/85 px-2.5 text-[11px] font-bold text-[#ffd88a]"
          >
            GARAGE
          </button>
          <button
            type="button"
            onClick={() => setJournalOpen(true)}
            className="h-9 rounded-full border border-[#e3a849]/45 bg-[#1b140d]/85 px-2.5 text-[11px] font-bold text-[#f7dfb6]"
          >
            JOURNAL
          </button>
          <button
            type="button"
            onClick={() => setFullMapOpen(true)}
            className="h-9 rounded-full border border-[#e3a849]/45 bg-[#1b140d]/85 px-2.5 text-[11px] font-bold text-[#f7dfb6]"
          >
            MAP
          </button>
          <button
            type="button"
            onClick={() => setPhase('paused')}
            className="h-9 rounded-full border border-[#e3a849]/45 bg-[#1b140d]/85 px-2.5 text-[11px] font-bold text-[#f7dfb6]"
          >
            PAUSE
          </button>
        </div>

        {isAircraft && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onTouchStart={() => engineRef.current?.setMobileDescend(true)}
              onTouchEnd={() => engineRef.current?.setMobileDescend(false)}
              onTouchCancel={() => engineRef.current?.setMobileDescend(false)}
              className="h-11 rounded-full border border-[#f5ca7b]/60 bg-[#2b1f15]/90 px-3 text-[11px] font-extrabold text-[#f5ca7b]"
            >
              DESCEND
            </button>
            <button
              type="button"
              onTouchStart={() => engineRef.current?.setMobileAscend(true)}
              onTouchEnd={() => engineRef.current?.setMobileAscend(false)}
              onTouchCancel={() => engineRef.current?.setMobileAscend(false)}
              className="h-11 rounded-full border border-[#6ad1e3]/70 bg-[#143038]/90 px-3 text-[11px] font-extrabold text-[#a7f0fc]"
            >
              ASCEND
            </button>
          </div>
        )}

        {inVehicle && (
          <div className="flex items-center gap-2">
            {isRiding && (
              <button
                type="button"
                onTouchStart={() => engineRef.current?.setMobileHandbrake(true)}
                onTouchEnd={() => engineRef.current?.setMobileHandbrake(false)}
                onTouchCancel={() => engineRef.current?.setMobileHandbrake(false)}
                onPointerDown={() => engineRef.current?.setMobileHandbrake(true)}
                onPointerUp={() => engineRef.current?.setMobileHandbrake(false)}
                onPointerLeave={() => engineRef.current?.setMobileHandbrake(false)}
                className="h-10 rounded-full border border-[#f5ca7b]/60 bg-[#2b1f15]/90 px-3 text-[11px] font-extrabold text-[#f5ca7b]"
              >
                DRIFT
              </button>
            )}
            <button
              type="button"
              aria-label="Vehicle horn"
              onTouchStart={() => engineRef.current?.setMobileHorn(true)}
              onTouchEnd={() => engineRef.current?.setMobileHorn(false)}
              onTouchCancel={() => engineRef.current?.setMobileHorn(false)}
              onPointerDown={() => engineRef.current?.setMobileHorn(true)}
              onPointerUp={() => engineRef.current?.setMobileHorn(false)}
              onPointerLeave={() => engineRef.current?.setMobileHorn(false)}
              className="h-10 rounded-full border border-[#ffd88a]/70 bg-[#3a2812]/90 px-3.5 text-[11px] font-extrabold text-[#ffd88a]"
            >
              HORN
            </button>
          </div>
        )}

        <div className="flex items-center gap-2.5">
          {(combat.active || interactionTarget?.type === 'combat') && (
            <button
              type="button"
              onClick={() => engineRef.current?.triggerMobileStrike()}
              className="h-14 min-w-[74px] rounded-full border-2 border-[#ffb3a7] bg-[#a82b20] px-3 text-xs font-extrabold uppercase tracking-wide text-white shadow-lg"
            >
              STRIKE
            </button>
          )}

          {interactionTarget && interactionTarget.type !== 'combat' && (
            <button
              type="button"
              onClick={() => engineRef.current?.triggerMobileInteract()}
              className="h-14 min-w-[74px] rounded-full border-2 border-[#ffe099] bg-[#d97724] px-3 text-xs font-extrabold uppercase tracking-wide text-white shadow-lg"
            >
              {inVehicle ? 'EXIT' : 'INTERACT'}
            </button>
          )}

          {inVehicle ? (
            <>
              <button
                type="button"
                onTouchStart={() => engineRef.current?.setMobileThrottle(-1)}
                onTouchEnd={() => engineRef.current?.setMobileThrottle(0)}
                onTouchCancel={() => engineRef.current?.setMobileThrottle(0)}
                className="h-14 w-16 rounded-full border-2 border-[#e06a5c] bg-[#6e211b]/90 text-xs font-extrabold text-white"
              >
                BRAKE
              </button>
              <button
                type="button"
                onTouchStart={() => engineRef.current?.setMobileThrottle(1)}
                onTouchEnd={() => engineRef.current?.setMobileThrottle(0)}
                onTouchCancel={() => engineRef.current?.setMobileThrottle(0)}
                className="h-16 w-16 rounded-full border-2 border-[#82d987] bg-[#246134]/90 text-xs font-extrabold text-white"
              >
                GAS
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onTouchStart={() => engineRef.current?.setMobileSprint(true)}
                onTouchEnd={() => engineRef.current?.setMobileSprint(false)}
                onTouchCancel={() => engineRef.current?.setMobileSprint(false)}
                className="h-12 w-14 rounded-full border border-[#e3a849]/60 bg-[#261c12]/85 text-xs font-bold text-[#f7dfb6]"
              >
                RUN
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.triggerMobileJump()}
                className="h-14 w-14 rounded-full border-2 border-[#e3a849] bg-[#362717]/90 text-xs font-extrabold text-[#ffdfb0]"
              >
                JUMP
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

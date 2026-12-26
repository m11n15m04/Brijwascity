import React, { useEffect, useState } from 'react';
import { Camera, Coffee, Trophy, Wind, X } from 'lucide-react';
import { checkPhotoTarget } from '../../game/activities/activitySystem';
import { useGameStore } from '../../store/gameStore';

export const ActivityOverlay: React.FC = () => {
  const activeActivity = useGameStore((s) => s.activeActivity);
  const closeActivity = useGameStore((s) => s.closeActivity);
  const completeMinigameActivity = useGameStore((s) => s.completeMinigameActivity);
  const capturePhotoLandmark = useGameStore((s) => s.capturePhotoLandmark);
  const capturedLandmarks = useGameStore((s) => s.capturedLandmarks);
  const playerPos = useGameStore((s) => s.playerPos);

  // Cricket state (6 balls, target 12 runs)
  const [cricketBalls, setCricketBalls] = useState(6);
  const [cricketRuns, setCricketRuns] = useState(0);
  const [cricketBar, setCricketBar] = useState(50);
  const [cricketLastShot, setCricketLastShot] = useState('Press BAT when marker enters the golden sweet spot!');
  const [cricketDone, setCricketDone] = useState(false);

  // Kite state (wind tension duel, reach 100% cut progress before tension hits 100%)
  const [kiteProgress, setKiteProgress] = useState(20);
  const [kiteTension, setKiteTension] = useState(40);
  const [kiteDone, setKiteDone] = useState(false);

  // Tea Brew state (3 steps: Boil -> Spice -> Pour)
  const [teaStage, setTeaStage] = useState<1 | 2 | 3>(1);
  const [teaQuality, setTeaQuality] = useState(0);
  const [teaMarker, setTeaMarker] = useState(20);

  // Reset sub-states when activity changes
  useEffect(() => {
    setCricketBalls(6);
    setCricketRuns(0);
    setCricketBar(50);
    setCricketLastShot('Time your swing in the golden zone for boundaries (4 or 6)!');
    setCricketDone(false);

    setKiteProgress(25);
    setKiteTension(38);
    setKiteDone(false);

    setTeaStage(1);
    setTeaQuality(0);
    setTeaMarker(15);
  }, [activeActivity]);

  // Animate cricket timing marker
  useEffect(() => {
    if (activeActivity !== 'cricket' || cricketDone) return;
    let t = 0;
    const id = window.setInterval(() => {
      t += 0.14;
      setCricketBar(Math.round(50 + Math.sin(t) * 46));
    }, 35);
    return () => clearInterval(id);
  }, [activeActivity, cricketDone]);

  // Animate kite wind drift
  useEffect(() => {
    if (activeActivity !== 'kite' || kiteDone) return;
    const id = window.setInterval(() => {
      setKiteTension((prev) => Math.max(8, Math.min(98, prev + (Math.random() > 0.45 ? 4 : -3))));
    }, 240);
    return () => clearInterval(id);
  }, [activeActivity, kiteDone]);

  // Animate tea boil/spice meter
  useEffect(() => {
    if (activeActivity !== 'tea_brew') return;
    let t = 0;
    const id = window.setInterval(() => {
      t += 0.13;
      setTeaMarker(Math.round(50 + Math.sin(t) * 45));
    }, 35);
    return () => clearInterval(id);
  }, [activeActivity]);

  if (!activeActivity) return null;

  const swingBat = () => {
    if (cricketDone || cricketBalls <= 0) return;
    const distFromCenter = Math.abs(cricketBar - 50);
    const runsHit =
      distFromCenter <= 10 ? 6 : distFromCenter <= 22 ? 4 : distFromCenter <= 34 ? 2 : 1;
    const nextRuns = cricketRuns + runsHit;
    const nextBalls = cricketBalls - 1;
    setCricketRuns(nextRuns);
    setCricketBalls(nextBalls);
    setCricketLastShot(
      runsHit === 6
        ? 'CHHAKKA! Massive 6 over Mandir wall!'
        : runsHit === 4
          ? 'CHAUKA! Crisp 4 through covers!'
          : `Quick ${runsHit} run${runsHit > 1 ? 's' : ''}!`,
    );

    if (nextRuns >= 12 || nextBalls === 0) {
      setCricketDone(true);
      const won = nextRuns >= 12;
      completeMinigameActivity(
        'cricket',
        won,
        `Scored ${nextRuns} runs in ${6 - nextBalls} balls!`,
      );
    }
  };

  const pullKite = (mode: 'kheench' | 'dheel') => {
    if (kiteDone) return;
    let nextProg = kiteProgress;
    let nextTens = kiteTension;
    if (mode === 'kheench') {
      nextProg = Math.min(100, kiteProgress + (kiteTension < 75 ? 24 : 10));
      nextTens = Math.min(100, kiteTension + 18);
    } else {
      nextProg = Math.min(100, kiteProgress + 8);
      nextTens = Math.max(10, kiteTension - 24);
    }
    setKiteProgress(nextProg);
    setKiteTension(nextTens);

    if (nextTens >= 98) {
      setKiteDone(true);
      completeMinigameActivity('kite', false, 'Manjha snapped from high tension! Try balancing Kheench & Dheel.');
    } else if (nextProg >= 100) {
      setKiteDone(true);
      completeMinigameActivity('kite', true, 'Kai Po Che! Opponent kite cut cleanly!');
    }
  };

  const brewStep = () => {
    const score = Math.max(10, 35 - Math.abs(teaMarker - 50));
    const nextQual = teaQuality + score;
    if (teaStage < 3) {
      setTeaQuality(nextQual);
      setTeaStage((s) => (s + 1) as 1 | 2 | 3);
    } else {
      const won = nextQual >= 65;
      completeMinigameActivity(
        'tea_brew',
        won,
        `Kulhad Chai brewed at ${Math.min(100, Math.round(nextQual))}% aroma!`,
      );
      closeActivity();
    }
  };

  const photoInfo = activeActivity === 'photo_hunt'
    ? checkPhotoTarget(playerPos.x, playerPos.z, capturedLandmarks)
    : null;

  return (
    <div
      data-testid="activity-overlay"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 pointer-events-auto"
    >
      <div className="w-full max-w-md rounded-xl border border-[#e3a849]/55 bg-[#17110c] p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#e3a849]/25 pb-3">
          <div className="flex items-center gap-2">
            {activeActivity === 'cricket' && <Trophy className="h-5 w-5 text-[#e3a849]" />}
            {activeActivity === 'kite' && <Wind className="h-5 w-5 text-[#6ad1e3]" />}
            {activeActivity === 'tea_brew' && <Coffee className="h-5 w-5 text-[#f2b84b]" />}
            {activeActivity === 'photo_hunt' && <Camera className="h-5 w-5 text-[#8ee38c]" />}
            <h2 className="font-display text-lg font-bold text-[#fff4db]">
              {activeActivity === 'cricket' && 'Gully Cricket · Braj Maidan'}
              {activeActivity === 'kite' && 'Kite Master · Makar Sankranti'}
              {activeActivity === 'tea_brew' && "Chacha's Special Masala Chai"}
              {activeActivity === 'photo_hunt' && 'Brajpur Landmark Camera'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close activity"
            onClick={closeActivity}
            className="rounded-lg border border-[#e3a849]/30 bg-[#2a2016] p-1.5 text-[#f5dfb6] hover:bg-[#3a2c1e]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* CRICKET */}
        {activeActivity === 'cricket' && (
          <div className="mt-4 space-y-4">
            <div className="flex justify-between rounded-lg bg-[#241a10] p-3 text-center">
              <div>
                <div className="text-[10px] uppercase text-[#bfa88a]">Runs</div>
                <div className="font-mono-num text-2xl font-extrabold text-[#8ee38c]">{cricketRuns} / 12</div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-[#bfa88a]">Balls Left</div>
                <div className="font-mono-num text-2xl font-extrabold text-[#ffd06b]">{cricketBalls}</div>
              </div>
            </div>

            <p className="text-xs text-[#e6d5bc]">{cricketLastShot}</p>

            <div className="relative h-7 w-full overflow-hidden rounded-lg border border-[#e3a849]/40 bg-[#120d08]">
              <div className="absolute inset-y-0 left-[40%] w-[20%] bg-[#e3a849]/40" />
              <div
                style={{ left: `${cricketBar}%` }}
                className="absolute top-0 bottom-0 w-2 -translate-x-1/2 bg-white shadow"
              />
            </div>

            {!cricketDone ? (
              <button
                type="button"
                onClick={swingBat}
                className="w-full rounded-lg bg-[#e3a849] py-2.5 text-sm font-extrabold uppercase text-[#1a120b] hover:bg-[#f2bb61]"
              >
                Swing Bat!
              </button>
            ) : (
              <button
                type="button"
                onClick={closeActivity}
                className="w-full rounded-lg bg-[#357a42] py-2.5 text-sm font-extrabold uppercase text-white"
              >
                Finish Innings
              </button>
            )}
          </div>
        )}

        {/* KITE MASTER */}
        {activeActivity === 'kite' && (
          <div className="mt-4 space-y-4">
            <div>
              <div className="flex justify-between text-xs font-bold text-[#e6d5bc]">
                <span>Duel Cut Progress</span>
                <span className="font-mono-num">{kiteProgress}%</span>
              </div>
              <div className="mt-1 h-3 w-full overflow-hidden rounded bg-[#120d08]">
                <div style={{ width: `${kiteProgress}%` }} className="h-full bg-[#6ad1e3]" />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-bold text-[#e6d5bc]">
                <span>Manjha Tension (Don’t hit 100%)</span>
                <span className="font-mono-num">{kiteTension}%</span>
              </div>
              <div className="mt-1 h-3 w-full overflow-hidden rounded bg-[#120d08]">
                <div
                  style={{ width: `${kiteTension}%` }}
                  className={`h-full ${kiteTension > 75 ? 'bg-[#e3513b]' : 'bg-[#e3a849]'}`}
                />
              </div>
            </div>

            {!kiteDone ? (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => pullKite('kheench')}
                  className="rounded-lg bg-[#e3a849] py-2.5 text-xs font-extrabold uppercase text-[#1a120b] hover:bg-[#f2bb61]"
                >
                  Kheench (Pull!)
                </button>
                <button
                  type="button"
                  onClick={() => pullKite('dheel')}
                  className="rounded-lg border border-[#6ad1e3]/50 bg-[#1b2b33] py-2.5 text-xs font-extrabold uppercase text-[#8ee6f5]"
                >
                  Dheel (Release)
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={closeActivity}
                className="w-full rounded-lg bg-[#357a42] py-2.5 text-sm font-extrabold uppercase text-white"
              >
                Return to Rooftop
              </button>
            )}
          </div>
        )}

        {/* CHACHA'S TEA BREW */}
        {activeActivity === 'tea_brew' && (
          <div className="mt-4 space-y-4">
            <div className="rounded-lg bg-[#241a10] p-3 text-xs text-[#e6d5bc]">
              Step {teaStage}/3:{' '}
              {teaStage === 1
                ? 'Simmer crushed ginger & cardamom at peak boil!'
                : teaStage === 2
                  ? 'Add fresh milk & Assam tea leaves in the sweet spot!'
                  : 'Pour steaming masala chai cleanly into clay kulhads!'}
            </div>

            <div className="relative h-7 w-full overflow-hidden rounded-lg border border-[#e3a849]/40 bg-[#120d08]">
              <div className="absolute inset-y-0 left-[38%] w-[24%] bg-[#8ee38c]/35" />
              <div
                style={{ left: `${teaMarker}%` }}
                className="absolute top-0 bottom-0 w-2 -translate-x-1/2 bg-[#ffd06b]"
              />
            </div>

            <button
              type="button"
              onClick={brewStep}
              className="w-full rounded-lg bg-[#e3a849] py-2.5 text-sm font-extrabold uppercase text-[#1a120b] hover:bg-[#f2bb61]"
            >
              {teaStage < 3 ? 'Timed Pour!' : 'Serve Kulhad Chai!'}
            </button>
          </div>
        )}

        {/* PHOTO HUNT VIEWFINDER */}
        {activeActivity === 'photo_hunt' && photoInfo && (
          <div className="mt-4 space-y-3">
            <div className="rounded-lg border-2 border-dashed border-[#8ee38c]/50 bg-[#121614] p-4 text-center">
              <div className="text-[11px] font-bold uppercase tracking-widest text-[#8ee38c]">
                CAPTURED LANDMARKS: {capturedLandmarks.length} / 6
              </div>
              {photoInfo.nearest && (
                <>
                  <div className="mt-1 font-display text-base font-bold text-[#fff4db]">
                    Nearest: {photoInfo.nearest.name}
                  </div>
                  <div className="mt-0.5 font-mono-num text-xs text-[#cbb89d]">
                    Distance: {photoInfo.nearest.distance}m ·{' '}
                    {photoInfo.inRange
                      ? 'IN CAMERA FRAME!'
                      : 'Move within 18m of landmark to snap'}
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              disabled={!photoInfo.inRange || !photoInfo.nearest}
              onClick={() => {
                if (photoInfo.nearest && photoInfo.inRange) {
                  capturePhotoLandmark(photoInfo.nearest.id, photoInfo.nearest.name);
                }
              }}
              className={`w-full rounded-lg py-2.5 text-sm font-extrabold uppercase ${
                photoInfo.inRange
                  ? 'bg-[#8ee38c] text-[#112111] hover:bg-[#a6f0a4]'
                  : 'bg-[#2a2118] text-[#8f7e69]'
              }`}
            >
              {photoInfo.nearest?.alreadyCaptured
                ? 'Already Photographed'
                : photoInfo.inRange
                  ? 'Snap Landmark Photo!'
                  : 'Get Closer to Landmark'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

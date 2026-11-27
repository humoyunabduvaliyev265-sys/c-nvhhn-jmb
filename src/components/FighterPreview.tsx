import { useEffect, useRef } from 'react';
import { drawFighterSkeleton, sampleFighterPose } from '../game/skeleton';
import type { FighterId } from '../game/types';

interface FighterPreviewProps {
  fighterId: FighterId;
  facing?: 1 | -1;
}

export function FighterPreview({ fighterId, facing = 1 }: FighterPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let t = 0;
    let last = performance.now();

    const draw = (now: number) => {
      rafId = window.requestAnimationFrame(draw);
      const rawDt = (now - last) / 1000;
      if (rawDt < 0.04) return;
      const dt = Math.min(rawDt, 0.05);
      last = now;
      t += dt;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Dramatic pedestal glow
      const grad = ctx.createRadialGradient(110, 200, 12, 110, 200, 110);
      grad.addColorStop(0, 'rgba(225, 29, 72, 0.25)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const pose = sampleFighterPose('idle', null, 0, t, 0, 0);
      ctx.save();
      // Translate so grounded skeleton stands neatly inside preview canvas
      ctx.translate(110, -372);
      drawFighterSkeleton(ctx, {
        id: fighterId,
        x: 0,
        y: 598,
        facing,
        pose,
        animTime: t,
        velX: 0,
        hitFlash: 0,
        frozen: false,
        armorFlash: false,
      });
      ctx.restore();
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [fighterId, facing]);

  return (
    <canvas
      ref={canvasRef}
      width={220}
      height={260}
      className="w-[180px] h-[210px] mx-auto block"
      aria-label={`${fighterId} animated preview`}
    />
  );
}

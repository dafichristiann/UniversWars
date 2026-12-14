import React, { useEffect, useRef } from 'react';
import { spriteLoader } from '../utils/spriteLoader';

interface SpriteIconProps {
  frame: string; // Naruto sheet name (e.g. 'Naruto', 'Sasuke')
  frameIndex?: number;
  size?: number;
  className?: string;
}

export const SpriteIcon: React.FC<SpriteIconProps> = ({
  frame,
  frameIndex,
  size = 48,
  className = ''
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    const render = async () => {
      await spriteLoader.loadAtlas();
      const sheet = spriteLoader.getSheet(frame);
      if (!sheet || cancelled) return;
      await spriteLoader.loadImage(sheet.sheet);
      if (cancelled) return;

      const idx = frameIndex ?? spriteLoader.getCharAnim(frame).icon;
      const f = spriteLoader.getFrame(frame, idx);
      if (!f) return;

      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, size, size);
      const scale = Math.min((size - 4) / f.w, (size - 4) / f.h_px);
      const dw = f.w * scale;
      const dh = f.h_px * scale;
      spriteLoader.drawNarutoFrame(
        ctx,
        frame,
        idx,
        (size - dw) / 2,
        (size - dh) / 2,
        dw,
        dh,
        false
      );
    };
    void render();
    return () => {
      cancelled = true;
    };
  }, [frame, frameIndex, size]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      className={className}
      style={{ width: size, height: size, display: 'block' }}
    />
  );
};

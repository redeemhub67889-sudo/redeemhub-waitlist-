import React, { useEffect, useRef } from 'react';

interface GeometricMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  shape: 'square' | 'diamond' | 'plus';
}

export const ParticleBackdrop: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let animationId = 0;
    let motes: GeometricMote[] = [];

    const palette = ['rgba(255, 87, 1, 0.22)', 'rgba(124, 58, 237, 0.18)', 'rgba(14, 165, 233, 0.22)', 'rgba(17, 24, 39, 0.12)'];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = Math.min(22, Math.max(10, Math.floor(window.innerWidth / 70)));
      const shapes: GeometricMote['shape'][] = ['square', 'diamond', 'plus'];
      motes = Array.from({ length: count }, (_, idx) => ({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        vx: (Math.random() - 0.5) * 0.22,
        vy: (Math.random() - 0.5) * 0.22,
        size: Math.random() * 6 + 6,
        color: palette[idx % palette.length],
        shape: shapes[idx % shapes.length],
      }));
    };

    const draw = () => {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      for (const m of motes) {
        if (!reducedMotionQuery.matches) {
          m.x += m.vx;
          m.y += m.vy;
          if (m.x < -20) m.x = window.innerWidth + 20;
          if (m.x > window.innerWidth + 20) m.x = -20;
          if (m.y < -20) m.y = window.innerHeight + 20;
          if (m.y > window.innerHeight + 20) m.y = -20;
        }

        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.strokeStyle = m.color;
        ctx.lineWidth = 1.75;

        if (m.shape === 'square') {
          ctx.strokeRect(-m.size / 2, -m.size / 2, m.size, m.size);
        } else if (m.shape === 'diamond') {
          ctx.rotate(Math.PI / 4);
          ctx.strokeRect(-m.size / 2, -m.size / 2, m.size, m.size);
        } else {
          ctx.beginPath();
          ctx.moveTo(-m.size / 2, 0);
          ctx.lineTo(m.size / 2, 0);
          ctx.moveTo(0, -m.size / 2);
          ctx.lineTo(0, m.size / 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (!reducedMotionQuery.matches) {
        animationId = window.requestAnimationFrame(draw);
      }
    };

    resize();
    draw();

    window.addEventListener('resize', resize);
    const handleMotionChange = () => {
      window.cancelAnimationFrame(animationId);
      draw();
    };
    reducedMotionQuery.addEventListener('change', handleMotionChange);

    return () => {
      window.cancelAnimationFrame(animationId);
      window.removeEventListener('resize', resize);
      reducedMotionQuery.removeEventListener('change', handleMotionChange);
    };
  }, []);

  return (
    <div aria-hidden="true" className="fixed inset-0 pointer-events-none overflow-hidden z-0">
      <canvas ref={canvasRef} className="absolute inset-0" />
    </div>
  );
};

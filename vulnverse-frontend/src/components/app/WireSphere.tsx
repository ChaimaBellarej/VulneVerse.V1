import { useEffect, useRef } from "react";

const LATITUDES = 12;
const LONGITUDES = 22;
const TILT = 0.35;

type Point = { x: number; y: number; z: number };

const hslVar = (el: HTMLElement, name: string) => getComputedStyle(el).getPropertyValue(name).trim().split(/\s+/).join(",");

/** Procedural wireframe globe in the accent colour (2D canvas, no assets). Static under reduced motion. */
const WireSphere = ({ size = 320 }: { size?: number }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const accent = hslVar(canvas, "--accent");
    const glow = hslVar(canvas, "--network-glow");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);

    const radius = size * 0.42;
    const center = size / 2;
    const grid: Point[][] = Array.from({ length: LATITUDES + 1 }, (_, i) => {
      const phi = (i / LATITUDES) * Math.PI;
      return Array.from({ length: LONGITUDES }, (_, j) => {
        const theta = (j / LONGITUDES) * Math.PI * 2;
        return { x: Math.sin(phi) * Math.cos(theta), y: Math.cos(phi), z: Math.sin(phi) * Math.sin(theta) };
      });
    });

    const project = (point: Point, angle: number) => {
      const x = point.x * Math.cos(angle) - point.z * Math.sin(angle);
      const z1 = point.x * Math.sin(angle) + point.z * Math.cos(angle);
      const y = point.y * Math.cos(TILT) - z1 * Math.sin(TILT);
      const z = point.y * Math.sin(TILT) + z1 * Math.cos(TILT);
      return { sx: center + x * radius, sy: center - y * radius, depth: (z + 1) / 2 };
    };

    const segment = (a: Point, b: Point, angle: number) => {
      const pa = project(a, angle);
      const pb = project(b, angle);
      const depth = (pa.depth + pb.depth) / 2;
      context.strokeStyle = `hsla(${accent},${0.08 + depth * 0.55})`;
      context.lineWidth = 0.5 + depth * 0.8;
      context.beginPath();
      context.moveTo(pa.sx, pa.sy);
      context.lineTo(pb.sx, pb.sy);
      context.stroke();
    };

    const draw = (angle: number) => {
      context.clearRect(0, 0, size, size);
      for (let i = 0; i <= LATITUDES; i++) {
        for (let j = 0; j < LONGITUDES; j++) {
          const point = grid[i][j];
          segment(point, grid[i][(j + 1) % LONGITUDES], angle);
          if (i < LATITUDES) {
            segment(point, grid[i + 1][j], angle);
            if ((i + j) % 2 === 0) segment(point, grid[i + 1][(j + 1) % LONGITUDES], angle);
          }
          const p = project(point, angle);
          if (p.depth > 0.75 && (i * 7 + j) % 5 === 0) {
            context.fillStyle = `hsla(${glow},${p.depth})`;
            context.beginPath();
            context.arc(p.sx, p.sy, 1.4, 0, Math.PI * 2);
            context.fill();
          }
        }
      }
    };

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let angle = 0.6;
    let frame = 0;
    let visible = true;
    const step = () => {
      angle += 0.0035;
      draw(angle);
      frame = requestAnimationFrame(step);
    };
    const run = () => {
      cancelAnimationFrame(frame);
      if (!reduced && visible && !document.hidden) frame = requestAnimationFrame(step);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true;
      run();
    });

    draw(angle);
    observer.observe(canvas);
    document.addEventListener("visibilitychange", run);
    run();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange", run);
    };
  }, [size]);

  return <canvas ref={canvasRef} aria-hidden="true" style={{ width: size, height: size }} className="max-w-full" />;
};

export default WireSphere;

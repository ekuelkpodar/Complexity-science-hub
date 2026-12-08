"use client";

import { useEffect, useRef } from "react";
import { forceCenter, forceCollide, forceLink, forceManyBody, forceSimulation, type SimulationLinkDatum, type SimulationNodeDatum } from "d3";

interface N extends SimulationNodeDatum {
  r: number;
  hue: 0 | 1;
}

/**
 * Decorative force-directed network for the hero. The nodes and links are
 * randomly generated and carry no scientific meaning (the caption says so).
 */
export function HeroNetwork() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Small deterministic generator so the picture is stable between visits.
    let seed = 20240817;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const count = 58;
    const nodes: N[] = Array.from({ length: count }, (_, i) => ({ r: i < 6 ? 6.5 : 2.4 + rand() * 2.6, hue: rand() < 0.62 ? 0 : 1 }));
    const links: SimulationLinkDatum<N>[] = [];
    for (let i = 6; i < count; i++) {
      links.push({ source: i, target: Math.floor(rand() * Math.min(i, 6 + i / 3)) });
      if (rand() < 0.32) links.push({ source: i, target: Math.floor(rand() * i) });
    }
    for (let i = 0; i < 6; i++) links.push({ source: i, target: (i + 1) % 6 });

    let width = 0;
    let height = 0;
    const simulation = forceSimulation(nodes)
      .force("charge", forceManyBody().strength(-95))
      .force("link", forceLink(links).distance(46).strength(0.55))
      .force("collide", forceCollide<N>().radius((d) => d.r + 5))
      .stop();

    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.lineWidth = 1;
      for (const l of links) {
        const a = l.source as N;
        const b = l.target as N;
        ctx.strokeStyle = "rgba(137, 200, 206, 0.26)";
        ctx.beginPath();
        ctx.moveTo(a.x ?? 0, a.y ?? 0);
        ctx.lineTo(b.x ?? 0, b.y ?? 0);
        ctx.stroke();
      }
      for (const n of nodes) {
        ctx.beginPath();
        ctx.arc(n.x ?? 0, n.y ?? 0, n.r, 0, Math.PI * 2);
        ctx.fillStyle = n.hue === 0 ? "#B8E39B" : "#89C8CE";
        ctx.globalAlpha = n.r > 6 ? 1 : 0.85;
        ctx.fill();
        if (n.r > 6) {
          ctx.globalAlpha = 0.25;
          ctx.beginPath();
          ctx.arc(n.x ?? 0, n.y ?? 0, n.r + 6, 0, Math.PI * 2);
          ctx.strokeStyle = "#B8E39B";
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      simulation.force("center", forceCenter(width / 2, height / 2));
      simulation.alpha(0.9);
      if (reduced) {
        simulation.tick(260);
        draw();
      }
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    let frame = 0;
    let running = !reduced;
    let t = 0;
    const loop = () => {
      if (!running) return;
      t += 1;
      // Keep the layout gently alive: a low constant temperature plus a slow drift.
      simulation.alphaTarget(0.035);
      if (t % 90 === 0) {
        const n = nodes[Math.floor(rand() * nodes.length)];
        if (n) {
          n.vx = (n.vx ?? 0) + (rand() - 0.5) * 2.4;
          n.vy = (n.vy ?? 0) + (rand() - 0.5) * 2.4;
        }
      }
      simulation.tick();
      draw();
      frame = requestAnimationFrame(loop);
    };
    const onVisibility = () => {
      const visible = document.visibilityState === "visible";
      if (visible && !running && !reduced) {
        running = true;
        frame = requestAnimationFrame(loop);
      } else if (!visible) {
        running = false;
        cancelAnimationFrame(frame);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    if (running) frame = requestAnimationFrame(loop);

    return () => {
      running = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      simulation.stop();
    };
  }, []);

  return (
    <figure className="relative h-full min-h-[300px] w-full">
      <canvas ref={canvasRef} className="absolute inset-0 size-full" role="img" aria-label="Decorative animation of a network of connected nodes" />
      <figcaption className="absolute bottom-2 right-3 rounded bg-bg/85 px-1.5 py-0.5 font-mono text-[0.65rem] text-muted">Illustrative network · not actual scientific relationships</figcaption>
    </figure>
  );
}

import { createRandom } from './core/random.ts';
import { formatInt, lowerBound, smoothstep } from './core/math.ts';
import { frameGeometry, parseInset } from './scene/geometry.ts';
import { layoutSectors, ringRotation } from './scene/layout.ts';
import { deriveVisuals } from './scene/visuals.ts';
import { context, rgba, text } from './components/canvas.ts';
import { createWeb } from './components/web.ts';
import { createRing, type Ring } from './components/ring.ts';
import { createExhaust, eventAngle, type Exhaust } from './components/exhaust.ts';
import { drawBacklog } from './components/backlog.ts';
import { drawRibbons, drawFlashes, drawTraces } from './components/ribbons.ts';
import { drawChains, drawHopTraces, hopEnds, sampleEdges, type HopRing } from './components/chains.ts';
import { drawCallouts } from './components/callouts.ts';
import { drawTopBar } from './components/topbar.ts';
import { drawPanels } from './components/panels.ts';
import { createGrain, drawFinish } from './components/effects.ts';
import type { Bundle, Burst, Callout, ChainPreset, ChainSim, Frame, Layout, Placement, RingGeo, Scene, SceneOptions, Theme } from './types.ts';

const SPIN = [-0.05, 0.07, -0.06, 0.08, -0.05, 0.07];

interface Wheel extends RingGeo, HopRing {
  svc: ChainSim['services'][number];
  layout: Layout;
  rotation: (t: number) => number;
  bundles: Bundle[];
  bursts: Burst[];
  depth: number;
  ring: Ring;
  exhaust: Exhaust;
}

export function concentricLayout(base: Frame, count: number): RingGeo[] {
  const H = base.stageBottom - base.top;
  const cx = base.w;
  const cy = base.top + H / 2;
  const first = Math.min(base.w, H) * 0.2;
  const last = cx - base.w * 0.38;
  const step = count > 1 ? (last - first) / (count - 1) : 0;
  return Array.from({ length: count }, (_, i) => {
    const ro = first + step * i;
    return { cx, cy, ro, ri: ro - (60 + 8 * i), facing: null };
  });
}

export function createChainScene(
  canvas: HTMLCanvasElement,
  { preset, theme, width = 1080, height = 1350, fps = 60, panels = 'auto', inset, seed = 7, title, subtitle }: SceneOptions & { preset: ChainPreset },
): Scene {
  canvas.width = width;
  canvas.height = height;
  const ctx = context(canvas);
  const base = frameGeometry({ width, height, hero: 'arc-right', panels, inset: parseInset(inset) });
  const sim = preset.chain(seed);
  const duration = preset.duration ?? sim.duration;
  const timeline = sim.combined;
  const rnd = createRandom(seed * 31 + 5);
  const grain = createGrain(rnd);

  const geos = concentricLayout(base, sim.services.length);
  const tone = (i: number): Theme => {
    const c = theme.series?.[i % theme.series.length];
    return c ? { ...theme, ink: c, tints: [c, c, theme.ink] } : theme;
  };
  const wheels: Wheel[] = geos.map((geo, i) => {
    const svc = sim.services[i];
    const look = tone(i);
    const layout = layoutSectors(svc.timeline.groups, svc.timeline.handlers);
    const rotation = ringRotation(layout, svc.hot?.[0] ?? svc.groups[0].name, duration, { facing: Math.PI, omega: SPIN[i % SPIN.length] });
    const { bundles, bursts } = deriveVisuals(svc.timeline, layout, { seed: seed + i, base: i ? 4 : 6, extra: i ? 8 : 14, rim: i > 0 });
    const outer = geos[i + 1];
    return {
      ...geo,
      svc,
      layout,
      rotation,
      bundles,
      bursts,
      look,
      depth: i ? geo.ri - geos[i - 1].ro - 18 : geo.ri * 0.62,
      ring: createRing(geo, layout, look, rnd),
      exhaust: createExhaust(geo, look, layout, svc.timeline, outer ? { reach: 0.5, limit: outer.ri - geo.ro - 24 } : { reach: 0.75 }),
      angleOf: (group: string, id: number, t: number) => eventAngle(layout, group, id) + rotation(t),
    };
  });
  const web = createWeb(geos[0], tone(0), rnd);
  const edges = sampleEdges(sim.edges, timeline.load, { seed, base: 4, extra: 14 });

  const counts = new Map<string, number>();
  for (const e of timeline.created) counts.set(e.group, (counts.get(e.group) ?? 0) + 1);
  const topGroups = [...counts].sort((a, b) => b[1] - a[1]).map(([g]) => g);
  const failed = timeline.deliveries.filter((d) => !d.ok);
  const startIndex = lowerBound(timeline.created, 't', 0);
  const hopStart = lowerBound(sim.edges, 't0', 0);
  const peakPerSecond = Math.max(1, ...Array.from({ length: Math.ceil(duration * 10) }, (_, i) => timeline.binAt(i / 10).perSecond));

  const resolve = (c: Callout, t: number): Placement => {
    const anchor = 'wheel' in c.anchor ? c.anchor : { wheel: 0, angle: Math.PI };
    const w = wheels[anchor.wheel];
    const a = 'group' in anchor ? w.angleOf(anchor.group, 0, t) : anchor.angle;
    return {
      anchor: [w.cx + Math.cos(a) * (w.ro + 4), w.cy + Math.sin(a) * (w.ro + 4)],
      box: [c.box[0] * base.w, base.top + c.box[1] * (base.stageBottom - base.top)],
    };
  };

  function wheelPass(w: Wheel, t: number, load: number) {
    const rot = w.rotation(t);
    ctx.save();
    ctx.translate(w.cx, w.cy);
    drawBacklog(ctx, w.svc.timeline, t, rot, w, w.layout, w.look, { depth: w.depth });
    w.ring.draw(ctx, rot);
    ctx.globalCompositeOperation = 'lighter';
    w.ring.pulse(ctx, t, w.svc.timeline.tick, load);
    drawFlashes(ctx, w.bundles, t, rot, w.ring);
    const alarms = new Map<string, number>();
    for (let i = lowerBound(failed, 't', t - 0.6); i < lowerBound(failed, 't', t); i++) {
      if (w.layout.producers.has(failed[i].group)) alarms.set(failed[i].group, failed[i].t);
    }
    for (const [group, at] of alarms) {
      const sector = w.layout.producers.get(group);
      if (sector) w.ring.alarm(ctx, sector, rot, t, 1 - smoothstep(0.25, 0.6, t - at));
    }
    drawRibbons(ctx, w.bundles, t, rot, w, w.look);
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  }

  function hopFlashes(t: number) {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = lowerBound(edges, 't0', t - 3); i < lowerBound(edges, 't0', t); i++) {
      const e = edges[i];
      const { A, B, a, b } = hopEnds(e, t, wheels);
      const ends: [Wheel, number, number][] = [
        [A as Wheel, a, t - e.t0],
        [B as Wheel, b, t - e.t1],
      ];
      for (const [w, angle, age] of ends) {
        if (age < 0 || age > 0.35) continue;
        ctx.save();
        ctx.translate(w.cx, w.cy);
        w.ring.flash(ctx, angle, 1 - age / 0.35, false);
        ctx.restore();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawStage(t: number) {
    const load = timeline.load(t);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, base.clipTop, base.w, base.clipBottom - base.clipTop);
    ctx.clip();
    const zoom = 1 + 0.025 * load;
    const fx = wheels[0].cx;
    const fy = wheels[0].cy;
    ctx.translate(fx, fy);
    ctx.scale(zoom, zoom);
    ctx.translate(-fx, -fy);

    ctx.save();
    ctx.translate(wheels[0].cx, wheels[0].cy);
    web.draw(ctx, wheels[0].rotation(t), 0.85 + 0.15 * load);
    ctx.restore();
    ctx.globalCompositeOperation = 'lighter';
    for (const w of wheels) {
      ctx.save();
      ctx.translate(w.cx, w.cy);
      drawTraces(ctx, w.bundles, t, w.rotation(t), w, w.look);
      ctx.restore();
    }
    drawHopTraces(ctx, sim.edges, t, wheels);
    for (const w of wheels) {
      const rot = w.rotation(t);
      ctx.save();
      ctx.translate(w.cx, w.cy);
      w.exhaust.draw(ctx, t, rot);
      w.exhaust.bursts(ctx, w.bursts, t, rot);
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'source-over';
    for (const w of wheels) wheelPass(w, t, load);
    ctx.globalCompositeOperation = 'lighter';
    drawChains(ctx, edges, t, wheels);
    ctx.globalCompositeOperation = 'source-over';
    hopFlashes(t);

    for (const [i, w] of wheels.entries()) {
      const tx = w.cx - w.ro + (w.ro - w.ri) / 2;
      ctx.fillStyle = theme.panel;
      ctx.fillRect(tx - 9, w.cy - 7, 18, 13);
      text(ctx, tx, w.cy + 3, String(i + 1).padStart(2, '0'), { size: 8, color: rgba(w.look.ink, 0.95), weight: 'bold', align: 'center' });
    }
    ctx.restore();
  }

  function drawLegend(t: number) {
    const y0 = base.stageBottom - 16 - wheels.length * 22;
    ctx.fillStyle = theme.panel;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(12, y0 - 16, 300, wheels.length * 22 + 10);
    ctx.globalAlpha = 1;
    for (const [i, w] of wheels.entries()) {
      const backlog = w.svc.timeline.tickAt(t).backlog * preset.scale;
      const y = y0 + i * 22;
      ctx.fillStyle = rgba(w.look.ink, 1);
      ctx.fillRect(20, y - 7, 3, 9);
      text(ctx, 28, y, `${String(i + 1).padStart(2, '0')} / ${w.svc.name.toUpperCase()}`, { size: 8, color: rgba(theme.ink, 0.85), weight: 'bold' });
      text(ctx, 132, y, `${w.svc.handlers.length} consumers · ${formatInt(backlog)} queued`, {
        size: 7,
        color: backlog > 400 * preset.scale ? rgba(theme.accent, 0.9) : rgba(theme.ink, 0.45),
      });
    }
  }

  function render(frame: number) {
    const t = frame / fps;
    ctx.setTransform(base.scale, 0, 0, base.scale, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.textBaseline = 'alphabetic';
    if (theme.bg === 'transparent') ctx.clearRect(0, 0, base.w, base.h);
    else { ctx.fillStyle = theme.bg; ctx.fillRect(0, 0, base.w, base.h); }
    drawStage(t);
    drawLegend(t);
    drawCallouts(ctx, preset.callouts, t, resolve, theme);
    const bin = timeline.binAt(t);
    const stats = {
      total: preset.counterBase + (lowerBound(timeline.created, 't', t) - startIndex) * preset.scale,
      backlog: timeline.tickAt(t).backlog * preset.scale,
      perSecond: bin.perSecond * preset.scale,
      p99: bin.p99,
    };
    drawTopBar(ctx, base, theme, {
      t,
      duration,
      title: title ?? preset.title,
      subtitle: subtitle ?? preset.subtitle,
      phases: preset.phases,
      stats: [
        { label: 'EVENTS', value: formatInt(stats.total) },
        { label: 'HOPS', value: formatInt((lowerBound(sim.edges, 't0', t) - hopStart) * preset.scale) },
        { label: 'EV / S', value: formatInt(stats.perSecond) },
        { label: 'P99', value: `${stats.p99.toFixed(0)}ms`, hot: stats.p99 > 300 },
        { label: 'SERVICES', value: String(sim.services.length) },
      ],
    });
    drawPanels(ctx, base, theme, {
      t,
      timeline,
      scale: preset.scale,
      stats,
      topGroups,
      peakPerSecond,
      presetName: preset.name,
      failures: lowerBound(failed, 't', t) - lowerBound(failed, 't', 0),
      lastFailure: failed[lowerBound(failed, 't', t) - 1]?.t ?? -Infinity,
    });
    drawFinish(ctx, base, grain, frame);
  }

  return { frames: Math.round(duration * fps), fps, render };
}

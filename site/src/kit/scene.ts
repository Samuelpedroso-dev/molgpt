import { createRandom } from './core/random.ts';
import { easeInOut, clamp, formatInt, lowerBound, smoothstep } from './core/math.ts';
import { frameGeometry, parseInset } from './scene/geometry.ts';
import { layoutSectors, ringRotation } from './scene/layout.ts';
import { deriveVisuals } from './scene/visuals.ts';
import { context } from './components/canvas.ts';
import { createWeb } from './components/web.ts';
import { createRing } from './components/ring.ts';
import { createExhaust } from './components/exhaust.ts';
import { drawBacklog } from './components/backlog.ts';
import { drawRibbons, drawFlashes } from './components/ribbons.ts';
import { drawCallouts } from './components/callouts.ts';
import { drawTopBar } from './components/topbar.ts';
import { drawPanels } from './components/panels.ts';
import { createGrain, drawFinish } from './components/effects.ts';
import type { Callout, OutboxPreset, Placement, Point, Scene, SceneOptions, Stats } from './types.ts';

export function createScene(
  canvas: HTMLCanvasElement,
  { preset, theme, width = 1080, height = 1350, fps = 60, hero = 'arc', panels = 'auto', inset, seed = 7, title, subtitle }: SceneOptions & { preset: OutboxPreset },
): Scene {
  canvas.width = width;
  canvas.height = height;
  const ctx = context(canvas);
  const geo = frameGeometry({ width, height, hero, panels, inset: parseInset(inset) });
  const timeline = preset.timeline(seed);
  const duration = preset.duration ?? timeline.duration;
  const layout = layoutSectors(timeline.groups, timeline.handlers);
  const rotation = ringRotation(layout, preset.focus, duration, { facing: geo.facing ?? 0 });
  const { bundles, bursts } = deriveVisuals(timeline, layout, { seed, ...preset.visuals });

  const rnd = createRandom(seed * 31 + 5);
  const web = createWeb(geo, theme, rnd);
  const ring = createRing(geo, layout, theme, rnd);
  const exhaust = createExhaust(geo, theme, layout, timeline);
  const grain = createGrain(rnd);

  const counts = new Map<string, number>();
  for (const e of timeline.created) counts.set(e.group, (counts.get(e.group) ?? 0) + 1);
  const topGroups = [...counts].sort((a, b) => b[1] - a[1]).map(([g]) => g);
  const failed = timeline.deliveries.filter((d) => !d.ok);
  const startIndex = lowerBound(timeline.created, 't', 0);
  const peakPerSecond = Math.max(1, ...Array.from({ length: Math.ceil(duration * 10) }, (_, i) => timeline.binAt(i / 10).perSecond));

  const stats = (t: number): Stats => {
    const bin = timeline.binAt(t);
    return {
      total: preset.counterBase + (lowerBound(timeline.created, 't', t) - startIndex) * preset.scale,
      backlog: timeline.tickAt(t).backlog * preset.scale,
      perSecond: bin.perSecond * preset.scale,
      p99: bin.p99,
    };
  };

  const flip = geo.facing != null && Math.cos(geo.facing) < 0 ? -1 : 1;
  const resolve = (c: Callout, t: number): Placement => {
    let anchor: Point;
    if ('group' in c.anchor) {
      const s = layout.producers.get(c.anchor.group) ?? layout.sectors[0];
      const a = s.mid + rotation(t);
      anchor = [geo.cx + Math.cos(a) * geo.ro, geo.cy + Math.sin(a) * geo.ro];
    } else {
      const inner = 'inner' in c.anchor ? c.anchor.inner : c.anchor.angle;
      anchor = [geo.cx + flip * Math.cos(inner) * (geo.ri - 20), geo.cy + Math.sin(inner) * (geo.ri - 20)];
    }
    const x = flip < 0 ? (1 - c.box[0]) * geo.w : c.box[0] * geo.w;
    return { anchor, box: [x, geo.top + c.box[1] * (geo.stageBottom - geo.top)], right: flip < 0 };
  };

  function drawStage(t: number) {
    const load = timeline.load(t);
    const rot = rotation(t);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, geo.clipTop, geo.w, geo.clipBottom - geo.clipTop);
    ctx.clip();
    const zoom = 1 + 0.035 * easeInOut(clamp(t / duration, 0, 1)) + 0.03 * load;
    const fx = geo.facing != null ? geo.cx + Math.cos(geo.facing) * geo.ro : geo.cx;
    ctx.translate(fx, geo.cy);
    ctx.scale(zoom, zoom);
    ctx.translate(geo.cx - fx, 0);

    web.draw(ctx, rot, 0.9 + 0.1 * load);
    ctx.globalCompositeOperation = 'lighter';
    exhaust.draw(ctx, t, rot);
    exhaust.bursts(ctx, bursts, t, rot);
    ctx.globalCompositeOperation = 'source-over';
    drawBacklog(ctx, timeline, t, rot, geo, layout, theme);
    ring.draw(ctx, rot);
    ctx.globalCompositeOperation = 'lighter';
    ring.pulse(ctx, t, timeline.tick, load);
    drawFlashes(ctx, bundles, t, rot, ring);
    const alarms = new Map<string, number>();
    for (let i = lowerBound(failed, 't', t - 0.6); i < lowerBound(failed, 't', t); i++) alarms.set(failed[i].group, failed[i].t);
    for (const [group, at] of alarms) {
      const sector = layout.producers.get(group);
      if (sector) ring.alarm(ctx, sector, rot, t, 1 - smoothstep(0.25, 0.6, t - at));
    }
    drawRibbons(ctx, bundles, t, rot, geo, theme);
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  }

  function render(frame: number) {
    const t = frame / fps;
    ctx.setTransform(geo.scale, 0, 0, geo.scale, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.textBaseline = 'alphabetic';
    if (theme.bg === 'transparent') ctx.clearRect(0, 0, geo.w, geo.h);
    else { ctx.fillStyle = theme.bg; ctx.fillRect(0, 0, geo.w, geo.h); }
    drawStage(t);
    drawCallouts(ctx, preset.callouts, t, resolve, theme);
    const s = stats(t);
    drawTopBar(ctx, geo, theme, {
      t,
      duration,
      title: title ?? preset.title,
      subtitle: subtitle ?? preset.subtitle,
      phases: preset.phases,
      stats: [
        { label: 'EVENTS', value: formatInt(s.total) },
        { label: 'BACKLOG', value: formatInt(s.backlog), hot: s.backlog > 400 * preset.scale },
        { label: 'EV / S', value: formatInt(s.perSecond) },
        { label: 'P99', value: `${s.p99.toFixed(0)}ms`, hot: s.p99 > 300 },
        { label: 'CONSUMERS', value: String(timeline.handlers.length) },
      ],
    });
    drawPanels(ctx, geo, theme, {
      t,
      timeline,
      scale: preset.scale,
      stats: s,
      topGroups,
      peakPerSecond,
      presetName: preset.name,
      failures: lowerBound(failed, 't', t) - lowerBound(failed, 't', 0),
      lastFailure: failed[lowerBound(failed, 't', t) - 1]?.t ?? -Infinity,
    });
    drawFinish(ctx, geo, grain, frame);
  }

  return { frames: Math.round(duration * fps), fps, render };
}

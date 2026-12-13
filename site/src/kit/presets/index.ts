import storm from './storm.ts';
import steady from './steady.ts';
import chain from './chain.ts';
import type { OutboxPreset, Preset, Timeline } from '../types.ts';

export const presets: Record<string, Preset> = { storm, steady, chain };

export function recordedPreset(timeline: Timeline, name = 'recorded'): OutboxPreset {
  const counts = new Map<string, number>();
  for (const e of timeline.created) counts.set(e.group, (counts.get(e.group) ?? 0) + 1);
  const focus = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
  return {
    name,
    duration: timeline.duration,
    title: 'PRETTY EVENTS / REPLAY',
    subtitle: `${timeline.created.length} events · ${timeline.handlers.length} consumers`,
    focus,
    scale: 1,
    counterBase: 0,
    visuals: { base: 8, extra: 22 },
    phases: [],
    callouts: [],
    timeline: () => timeline,
  };
}

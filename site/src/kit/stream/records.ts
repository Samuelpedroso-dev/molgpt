import { buildTimeline } from './timeline.ts';
import type { Delivery, EventRecord, OutboxRow, RawEvent, RecordOptions, Recording, Timeline } from '../types.ts';

const seconds = (v: number | string): number => (typeof v === 'number' ? v : Date.parse(v) / 1000);

export function fromEvents(events: EventRecord[], { groups, handlers, tick = 0.25 }: RecordOptions = {}): Timeline {
  const rows = events.map((e, i) => {
    const at = seconds(e.at);
    const deliveredAt = e.deliveredAt != null ? seconds(e.deliveredAt) : at + (e.latency ?? 0) / 1000;
    return { e, i, at, deliveredAt };
  });
  const origin = Math.min(...rows.map((r) => r.at));
  const created: RawEvent[] = [];
  const deliveries: Delivery[] = [];
  for (const { e, i, at, deliveredAt } of rows) {
    const base = {
      type: e.type,
      group: e.group ?? e.type.split('.')[0],
      id: e.id ?? i,
    };
    created.push({ ...base, t: at - origin });
    if (e.deliveredAt === null) continue;
    deliveries.push({
      ...base,
      t: deliveredAt - origin,
      ok: e.ok ?? true,
      latency: e.latency ?? Math.max(0, (deliveredAt - at) * 1000),
      handler: e.handler ?? 'consumer',
    });
  }
  return buildTimeline({ created, deliveries, groups, handlers, tick });
}

export function fromOutboxRows(rows: OutboxRow[], options: RecordOptions = {}): Timeline {
  return fromEvents(
    rows.map((r) => ({
      id: r.id,
      type: r.event_type ?? r.type ?? 'unknown',
      at: r.created_at ?? r.createdAt ?? 0,
      deliveredAt: r.processed_at ?? r.processedAt ?? null,
      ok: !(r.last_error ?? r.lastError),
      handler: r.handler,
    })),
    options,
  );
}

export function fromRecording(data: Recording, options: RecordOptions = {}): Timeline {
  if (data.kind === 'outbox') return fromOutboxRows(data.rows, { ...data.options, ...options });
  return fromEvents(data.events, { ...data.options, ...options });
}

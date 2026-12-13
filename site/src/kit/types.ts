export type Rgb = string;
export type Point = [number, number];

export interface Theme {
  bg: string;
  hud: string;
  panel: string;
  ring: string;
  card: [number, number, number];
  ink: Rgb;
  accent: Rgb;
  tints: [Rgb, Rgb, Rgb];
  series?: Rgb[];
}

export interface Group {
  name: string;
  types: string[];
}

export interface RawEvent {
  t: number;
  group: string;
  type: string;
  id: number;
}

export interface CreatedEvent extends RawEvent {
  okAt: number;
  failAt: number;
}

export interface Delivery extends RawEvent {
  ok: boolean;
  latency: number;
  handler: string;
}

export interface Tick {
  t: number;
  batch: number;
  backlog: number;
}

export interface Bin {
  t: number;
  p50: number;
  p95: number;
  p99: number;
  failed: number;
  perSecond: number;
}

export type LoadFn = (t: number) => number;

export interface Timeline {
  created: CreatedEvent[];
  deliveries: Delivery[];
  ticks: Tick[];
  groups: Group[];
  handlers: string[];
  tick: number;
  batch: number;
  duration: number;
  load: LoadFn;
  binAt: (t: number) => Bin;
  tickAt: (t: number) => Tick;
}

export interface Fault {
  group: string;
  handler: string;
  t0: number;
  t1: number;
  service?: string;
}

export interface Service {
  name: string;
  groups: Group[];
  handlers: string[];
  hot?: string[];
}

export interface Link {
  from: number;
  to: number;
  p: number;
}

export interface Edge {
  t0: number;
  t1: number;
  from: number;
  to: number;
  fromGroup: string;
  fromId: number;
  toGroup: string;
  toId: number;
}

export interface ChainSim {
  services: (Service & { timeline: Timeline })[];
  edges: Edge[];
  combined: Timeline;
  duration: number;
}

export interface Sector extends Group {
  kind: 'producer' | 'consumer';
  weight: number;
  a0: number;
  a1: number;
  mid: number;
}

export interface Layout {
  sectors: Sector[];
  producers: Map<string, Sector>;
  consumers: Map<string, Sector>;
}

export interface Bundle {
  t0: number;
  dur: number;
  a0: number;
  a1: number;
  k: number;
  n: number;
  spacing: number;
  cross: boolean;
  alpha: number;
  trail: number;
  failed: boolean;
}

export interface Burst {
  t: number;
  a: number;
  n: number;
  len: number;
  seed: number;
  failed?: boolean;
}

export type Hero = 'arc' | 'arc-right' | 'orbit';

export interface Inset {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface Frame {
  w: number;
  h: number;
  scale: number;
  rows: number;
  barY: number;
  top: number;
  stageBottom: number;
  hudBottom: number;
  hudLeft: number;
  hudRight: number;
  clipTop: number;
  clipBottom: number;
}

export interface RingGeo {
  cx: number;
  cy: number;
  ri: number;
  ro: number;
  facing: number | null;
}

export type Geo = Frame & RingGeo;

export interface Phase {
  name: string;
  at: number;
  alert?: boolean;
}

export type Anchor = { inner: number } | { group: string } | { wheel: number; angle: number } | { wheel: number; group: string };

export interface Callout {
  t0: number;
  t1: number;
  title: string;
  lines: string[];
  anchor: Anchor;
  box: Point;
  alert?: boolean;
}

export interface Placement {
  anchor: Point;
  box: Point;
  right?: boolean;
}

interface PresetBase {
  name: string;
  duration?: number;
  title: string;
  subtitle: string;
  scale: number;
  counterBase: number;
  phases: Phase[];
  callouts: Callout[];
}

export interface OutboxPreset extends PresetBase {
  kind?: 'outbox';
  focus?: string;
  visuals?: { base: number; extra: number };
  timeline: (seed: number) => Timeline;
}

export interface ChainPreset extends PresetBase {
  kind: 'chain';
  chain: (seed: number) => ChainSim;
}

export type Preset = OutboxPreset | ChainPreset;

export interface Stats {
  total: number;
  backlog: number;
  perSecond: number;
  p99: number;
}

export interface Stat {
  label: string;
  value: string;
  hot?: boolean;
}

export interface PanelState {
  t: number;
  timeline: Timeline;
  scale: number;
  stats: Stats;
  topGroups: string[];
  peakPerSecond: number;
  presetName: string;
  failures: number;
  lastFailure: number;
}

export interface SceneOptions {
  preset: Preset;
  theme: Theme;
  width?: number;
  height?: number;
  fps?: number;
  hero?: Hero;
  panels?: string;
  inset?: string;
  seed?: number;
  title?: string;
  subtitle?: string;
}

export interface Scene {
  frames: number;
  fps: number;
  render: (frame: number) => void;
}

export interface EventRecord {
  type: string;
  at: number | string;
  deliveredAt?: number | string | null;
  latency?: number;
  ok?: boolean;
  handler?: string;
  group?: string;
  id?: number;
}

export interface OutboxRow {
  id?: number;
  event_type?: string;
  type?: string;
  created_at?: string | number;
  createdAt?: string | number;
  processed_at?: string | number | null;
  processedAt?: string | number | null;
  last_error?: string | null;
  lastError?: string | null;
  handler?: string;
}

export interface RecordOptions {
  groups?: Group[];
  handlers?: string[];
  tick?: number;
}

export type Recording =
  | { kind: 'outbox'; name?: string; rows: OutboxRow[]; options?: RecordOptions }
  | { kind?: 'events'; name?: string; events: EventRecord[]; options?: RecordOptions };

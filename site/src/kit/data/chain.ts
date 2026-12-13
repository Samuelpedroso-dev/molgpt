import { groups } from './commerce.ts';
import type { Group, Link, Service } from '../types.ts';

const pick = (...names: string[]): Group[] => groups.filter((g) => names.includes(g.name));

export const services: Service[] = [
  { name: 'checkout', groups: pick('orders', 'carts', 'catalog', 'users', 'auth'), hot: ['orders', 'carts'], handlers: ['OrderProjector', 'CartCleaner', 'FraudScorer', 'AuditLogger'] },
  { name: 'payments', groups: pick('payments', 'billing', 'webhooks'), handlers: ['LedgerProjector', 'PayoutScheduler', 'WebhookDispatcher'] },
  { name: 'fulfilment', groups: pick('inventory', 'shipping', 'notifications', 'support'), handlers: ['PickListBuilder', 'CarrierBooker', 'EmailNotifier'] },
];

export const links: Link[] = [
  { from: 0, to: 1, p: 0.55 },
  { from: 0, to: 2, p: 0.15 },
  { from: 1, to: 2, p: 0.7 },
];

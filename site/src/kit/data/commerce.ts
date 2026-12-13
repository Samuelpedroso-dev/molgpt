import type { Group } from '../types.ts';

const group = (name: string, suffixes: string[]): Group => ({ name, types: suffixes.map((s) => `${name}.${s}`) });

export const groups: Group[] = [
  group('orders', ['order.placed', 'order.paid', 'order.cancelled', 'order.refunded', 'order.fulfilled', 'order.split']),
  group('payments', ['payment.authorized', 'payment.captured', 'payment.failed', 'payment.refunded', 'payment.disputed', 'payout.sent']),
  group('carts', ['cart.created', 'cart.item_added', 'cart.item_removed', 'cart.abandoned', 'cart.checked_out']),
  group('inventory', ['stock.reserved', 'stock.released', 'stock.depleted', 'stock.restocked', 'stock.counted']),
  group('shipping', ['shipment.created', 'shipment.dispatched', 'shipment.delayed', 'shipment.delivered', 'shipment.returned']),
  group('users', ['user.registered', 'user.verified', 'user.profile_updated', 'user.deleted']),
  group('auth', ['session.started', 'session.revoked', 'password.reset_requested', 'mfa.enabled', 'key.rotated']),
  group('catalog', ['product.created', 'product.updated', 'price.changed', 'product.archived', 'variant.added']),
  group('reviews', ['review.posted', 'review.flagged', 'review.published']),
  group('billing', ['invoice.issued', 'invoice.paid', 'subscription.renewed', 'subscription.cancelled']),
  group('notifications', ['email.sent', 'email.bounced', 'push.sent', 'sms.sent']),
  group('search', ['index.updated', 'synonym.added', 'query.logged']),
  group('support', ['ticket.opened', 'ticket.replied', 'ticket.closed']),
  group('webhooks', ['webhook.delivered', 'webhook.failed', 'endpoint.disabled']),
];

export const handlers: string[] = [
  'EmailNotifier',
  'SearchIndexer',
  'LedgerProjector',
  'WebhookDispatcher',
  'AnalyticsSink',
  'AuditLogger',
  'CacheInvalidator',
  'FraudScorer',
];

export const hot: string[] = ['orders', 'payments', 'carts', 'inventory', 'shipping', 'catalog', 'notifications', 'users', 'billing', 'reviews'];

// Pure order logic. Time is absolute (Date.now-style ms), never frame-counted,
// so tab throttling, navigation and refresh cannot skew the countdown.
export const PREP_MS = 60_000;

export function createOrder(drink, dessert, now) {
  return { drink, dessert: dessert || null, startedAt: now, readyAt: now + PREP_MS, collected: false, announced: false };
}
export function remainingMs(order, now) { return order ? Math.max(0, order.readyAt - now) : 0; }
export function orderStatus(order, now) {
  if (!order) return 'none';
  if (order.collected) return 'collected';
  return now >= order.readyAt ? 'ready' : 'preparing';
}
// Returns a new order marked announced exactly once.
export function announce(order) { return order && !order.announced ? { ...order, announced: true } : order; }
export function collect(order, now) { return orderStatus(order, now) === 'ready' ? { ...order, collected: true } : order; }
export function formatRemaining(ms) {
  const s = Math.ceil(ms / 1000);
  const f = new Intl.NumberFormat('fa-IR', { minimumIntegerDigits: 2 });
  return `${f.format(Math.floor(s / 60))}:${f.format(s % 60)}`;
}

/** A copy of the set with the item added, or removed when it was there. Consumers: age-select.tsx, categories-select.tsx. */
export function toggled<T>(items: ReadonlySet<T>, item: T): Set<T> {
  const next = new Set(items);
  if (!next.delete(item)) next.add(item);
  return next;
}

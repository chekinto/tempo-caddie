export function createSequence(length: number, startValue = 0): readonly number[] {
  if (length <= 0) {
    return [];
  }
  return Array.from({ length }, (_unused, offset) => startValue + offset);
}

export function findMinBy<Item>(
  items: readonly Item[],
  getScore: (item: Item) => number
): Item | undefined {
  if (items.length === 0) {
    return undefined;
  }
  return items.reduce((bestItem, candidateItem) =>
    getScore(candidateItem) < getScore(bestItem) ? candidateItem : bestItem
  );
}

export function findMaxBy<Item>(
  items: readonly Item[],
  getScore: (item: Item) => number
): Item | undefined {
  if (items.length === 0) {
    return undefined;
  }
  return items.reduce((bestItem, candidateItem) =>
    getScore(candidateItem) > getScore(bestItem) ? candidateItem : bestItem
  );
}

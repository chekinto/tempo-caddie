export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function roundToDecimals(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

export function roundToIncrement(value: number, increment: number): number {
  if (increment <= 0) {
    return value;
  }
  return Math.round(value / increment) * increment;
}

export function findNearestIndex(
  values: readonly number[],
  targetValue: number,
  maxScanLength?: number
): number {
  if (values.length === 0) {
    return -1;
  }
  const scanLimit =
    maxScanLength === undefined ? values.length : Math.min(values.length, maxScanLength);
  const slicedValues = values.slice(0, scanLimit);

  return slicedValues.reduce(
    (bestIndex, currentValue, currentIndex) =>
      Math.abs(currentValue - targetValue) < Math.abs(slicedValues[bestIndex] - targetValue)
        ? currentIndex
        : bestIndex,
    0
  );
}

export function estimateAmountText(rawText: string, fallback: string) {
  const match = rawText.match(/(\d+(\.\d+)?\s?(个|碗|片|份|杯|ml|g))/i);
  if (match) {
    return match[1].replace(/\s+/g, "");
  }

  return fallback;
}

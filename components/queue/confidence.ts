export function confidenceLevel(confidence: number) {
  if (confidence >= 0.85) return "High";
  if (confidence >= 0.7) return "Medium";
  return "Low";
}

export const percent = (share: number) => `${Math.round(share * 100)}%`;

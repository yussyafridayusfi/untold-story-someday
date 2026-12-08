// Why the last session ended ('idle' | 'expired' | null), so the sign-in page can explain it.
// Read without clearing (StrictMode renders twice); cleared when the user signs in again.
let endReason = null;

export function markSessionEnded(reason) {
  endReason = reason;
}

export function sessionEndReason() {
  return endReason;
}

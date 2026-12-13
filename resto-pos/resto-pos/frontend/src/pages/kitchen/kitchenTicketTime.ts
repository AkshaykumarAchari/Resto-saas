export function kitchenReceivedDate(value: unknown): Date | null {
  let date: Date;
  if (typeof value === 'string' && !/^\s*[+-]?\d+\s*$/.test(value)) {
    date = new Date(value);
    const calendar = /^(\d{4}-\d{2}-\d{2})(?:T| |$)/.exec(value)?.[1];
    if (calendar) {
      const midnight = new Date(calendar + 'T00:00:00Z');
      if (!Number.isFinite(midnight.getTime()) || midnight.toISOString().slice(0, 10) !== calendar) return null;
    }
  } else if (value && typeof value === 'object' && '_seconds' in value && '_nanoseconds' in value) {
    // The existing realtime and targeted lookup can carry a Firestore Timestamp.
    const { _seconds, _nanoseconds } = value;
    if (typeof _seconds !== 'number' || !Number.isSafeInteger(_seconds) ||
        typeof _nanoseconds !== 'number' || !Number.isInteger(_nanoseconds) || _nanoseconds < 0 || _nanoseconds >= 1e9) return null;
    date = new Date(_seconds * 1000 + Math.floor(_nanoseconds / 1e6));
  } else return null;
  return Number.isFinite(date.getTime()) ? date : null;
}

export const receivedClock = (date: Date | null) =>
  date?.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) ?? 'Unknown';
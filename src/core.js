export function normalizeDomain(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split(/[/?#]/)[0]
    .replace(/\.$/, "");
}

export function isWithinWindow(start, end, date = new Date()) {
  const parse = (value, fallback) => {
    const match = /^(\d{1,2}):(\d{2})$/.exec(String(value || ""));
    if (!match) return fallback;
    const hours = Number(match[1]);
    const minutes = Number(match[2]);
    if (hours > 23 || minutes > 59) return fallback;
    return hours * 60 + minutes;
  };
  const from = parse(start, 22 * 60);
  const to = parse(end, 6 * 60 + 30);
  const current = date.getHours() * 60 + date.getMinutes();
  if (from === to) return true;
  if (from < to) return current >= from && current < to;
  return current >= from || current < to;
}

export function estimateRecoveredHours(hoursPerDay, days = 7) {
  const value = Number(hoursPerDay);
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.round(value * days * 10) / 10;
}

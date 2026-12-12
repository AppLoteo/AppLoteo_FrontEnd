const pad = (value: number): string => String(value).padStart(2, "0");

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/;

export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function formatDate(value: unknown): string {
  if (value == null || value === "") return "";
  const raw = String(value);
  const match = raw.match(ISO_DATE);
  if (match) return `${match[3]}/${match[2]}/${match[1]}`;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export function formatDateTime(value: unknown): string {
  if (value == null || value === "") return "";
  const raw = String(value);
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return formatDate(raw);
  return `${formatDate(raw)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

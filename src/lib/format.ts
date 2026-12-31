const DAY = 86_400_000;
const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

/** `now` is passed in so one page render uses one clock. */
export function timeAgo(iso: string, now: number): string {
  const ms = new Date(iso).getTime() - now;
  const minutes = Math.round(ms / 60_000);
  if (Math.abs(minutes) < 60) return relative.format(minutes, "minute");
  if (Math.abs(ms) < DAY) return relative.format(Math.round(ms / 3_600_000), "hour");
  const days = Math.round(ms / DAY);
  if (Math.abs(days) < 45) return relative.format(days, "day");
  return Math.abs(days) < 545 ? relative.format(Math.round(days / 30), "month") : relative.format(Math.round(days / 365), "year");
}

export const isRecent = (iso: string | null, now: number) => iso !== null && now - new Date(iso).getTime() < 3 * DAY;

type Pay = { salary_min: number | null; salary_max: number | null; salary_currency: string | null; salary_period: string | null };

export function formatSalary(pay: Pay): string | null {
  const { salary_min: min, salary_max: max, salary_currency: currency } = pay;
  if (!currency || (min === null && max === null)) return null;
  const format = new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", { style: "currency", currency, maximumFractionDigits: 0 });
  const amount =
    min !== null && max !== null && min !== max ? `${format.format(min)} – ${format.format(max)}`
    : min !== null && max === null ? `From ${format.format(min)}`
    : min === null ? `Up to ${format.format(max!)}`
    : format.format(min);
  return pay.salary_period ? `${amount} a ${pay.salary_period}`.replace("a hour", "an hour") : amount;
}

export const SOURCE_LABELS: Record<string, string> = {
  greenhouse: "Greenhouse", lever: "Lever", ashby: "Ashby", manual: "Added by you", feed: "Feed", linkedin: "LinkedIn", indeed: "Indeed",
};

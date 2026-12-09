import Link from "next/link";
import { formatClassTime } from "@/lib/mentorship/class-time";

type CalendarClass = {
  id: string;
  title: string;
  status: string;
  starts_at: string;
};

const dayKey = (date: Date) => date.toISOString().slice(0, 10);

function shiftDays(date: Date, offset: number) {
  const shifted = new Date(date);
  shifted.setUTCDate(shifted.getUTCDate() + offset);
  return shifted;
}

export function ProgrammeCalendar({
  classes,
  timezone,
  joinable,
  date,
  view,
  admin = false,
  filters = {},
}: {
  classes: CalendarClass[];
  timezone: string;
  joinable?: Set<string>;
  date?: string;
  view?: string;
  admin?: boolean;
  filters?: Record<string, string>;
}) {
  const formatter = new Intl.DateTimeFormat("sv-SE", { timeZone: timezone });
  const dateKey = (date: Date) => formatter.format(date);
  const today = dateKey(new Date());
  const selected =
    date && /^20\d\d-\d\d-\d\d$/.test(date) ? new Date(date) : new Date(today);
  const cursor =
    !Number.isNaN(selected.valueOf()) && dayKey(selected) === date
      ? selected
      : new Date(today);
  const thirdView = admin ? "day" : "agenda";
  const mode = view === "week" || view === thirdView ? view : "month";
  const first =
    mode === "month"
      ? new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth(), 1))
      : mode === "week"
        ? shiftDays(cursor, -((cursor.getUTCDay() + 6) % 7))
        : cursor;
  const span =
    mode === "month"
      ? new Date(
          Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 0),
        ).getUTCDate()
      : mode === "agenda"
        ? 30
        : mode === "week"
          ? 7
          : 1;
  const days = Array.from({ length: span }, (_, index) =>
    shiftDays(first, index),
  );
  const route = admin
    ? "/admin/mentorship/programme"
    : "/dashboard/programme/calendar";
  const url = (day: Date, nextView: string = mode) =>
    `${route}?${new URLSearchParams({ ...filters, view: nextView, date: dayKey(day) })}`;
  const move = (offset: number) =>
    mode === "month"
      ? new Date(
          Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + offset, 1),
        )
      : shiftDays(first, offset * span);
  const dayLabel = new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  const renderedDays =
    mode === "agenda"
      ? days.filter((day) =>
          classes.some(
            (item) => dateKey(new Date(item.starts_at)) === dayKey(day),
          ),
        )
      : days;
  const linkStyle = "text-navy text-sm font-semibold underline";
  return (
    <div className="space-y-4">
      <nav aria-label="Calendar views" className="flex flex-wrap gap-4">
        {["month", "week", thirdView].map((nextView) => (
          <Link
            key={nextView}
            className={`${linkStyle} capitalize`}
            href={url(cursor, nextView)}
            aria-current={nextView === mode ? "page" : undefined}
          >
            {nextView}
          </Link>
        ))}
      </nav>
      <nav aria-label="Calendar dates" className="flex flex-wrap gap-4">
        <Link className={linkStyle} href={url(move(-1))}>
          Previous {mode === "agenda" ? "30 days" : mode}
        </Link>
        <Link className={linkStyle} href={url(new Date(today))}>
          Today
        </Link>
        <Link className={linkStyle} href={url(move(1))}>
          Next {mode === "agenda" ? "30 days" : mode}
        </Link>
      </nav>
      <p className="text-muted text-sm">
        {dayLabel.format(first)} – {dayLabel.format(days[days.length - 1])} ·{" "}
        {timezone}
      </p>
      {!renderedDays.length && <p>No classes in this date range.</p>}
      <ol
        className={
          mode === "month" || mode === "week"
            ? "grid grid-cols-2 gap-2 sm:grid-cols-7"
            : "space-y-2"
        }
      >
        {renderedDays.map((day, index) => {
          const key = dayKey(day);
          const events = classes.filter(
            (item) => dateKey(new Date(item.starts_at)) === key,
          );
          return (
            <li
              key={key}
              className="border-line min-w-0 rounded-lg border bg-white p-2 sm:col-start-[var(--calendar-start,auto)]"
              style={
                mode === "month" && index === 0
                  ? ({
                      "--calendar-start": ((day.getUTCDay() + 6) % 7) + 1,
                    } as React.CSSProperties)
                  : undefined
              }
            >
              <p className="text-navy text-sm font-bold">
                <time
                  dateTime={key}
                  aria-current={key === today ? "date" : undefined}
                >
                  {dayLabel.format(day)}
                </time>
              </p>
              {admin && (
                <Link
                  className="text-navy text-xs underline"
                  href={`?section=classes&date=${key}`}
                  aria-label={`Create class for ${dayLabel.format(day)}`}
                >
                  Add class
                </Link>
              )}
              <ul className="mt-2 space-y-2">
                {events.map((item) => (
                  <li key={item.id} className="text-xs break-words">
                    <Link
                      className="font-semibold underline"
                      href={
                        admin
                          ? `?section=classes&edit=${item.id}`
                          : `/dashboard/programme/classes#class-${item.id}`
                      }
                      prefetch={false}
                    >
                      {item.title}
                    </Link>
                    {!admin && joinable?.has(item.id) && (
                      <Link
                        className="text-navy block font-semibold underline"
                        href={`/dashboard/programme/join/${item.id}`}
                        prefetch={false}
                      >
                        Join Teams
                      </Link>
                    )}
                    <p>
                      {formatClassTime(item.starts_at, timezone)} ·{" "}
                      <span className="capitalize">{item.status}</span>
                    </p>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

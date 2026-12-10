import Link from "next/link";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  Video,
} from "lucide-react";

type CalendarClass = {
  id: string;
  title: string;
  status: string;
  starts_at: string;
};

const statusStyles: Record<string, string> = {
  cancelled: "border-red-200 bg-red-50 text-red-900",
  rescheduled: "border-amber-200 bg-amber-50 text-amber-950",
  published: "border-blue-200 bg-blue-50 text-blue-950",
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
  const byDate = new Map<string, CalendarClass[]>();
  for (const item of classes) {
    const key = dateKey(new Date(item.starts_at));
    const entries = byDate.get(key);
    if (entries) entries.push(item);
    else byDate.set(key, [item]);
  }

  const dateRange = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  const month = new Intl.DateTimeFormat("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const time = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: timezone,
  });
  const period =
    mode === "month"
      ? month.format(first)
      : mode === "day"
        ? dateRange.format(first)
        : dateRange.formatRange(first, days[days.length - 1]);
  const periodUnit = mode === "agenda" ? "30 days" : mode;
  const grid = mode === "week" || mode === "month";
  const leading = grid ? (first.getUTCDay() + 6) % 7 : 0;
  const trailing = grid ? (7 - ((leading + span) % 7)) % 7 : 0;
  const hasClasses = days.some((day) => byDate.has(dayKey(day)));
  const control =
    "focus-visible:outline-navy border-line hover:bg-off-white inline-flex min-h-11 items-center justify-center rounded-lg border bg-white px-3 text-sm font-semibold outline-offset-2 focus-visible:outline-2";
  return (
    <section
      aria-label="Class schedule"
      className="border-line @container overflow-hidden rounded-2xl border bg-white shadow-sm"
    >
      <div className="bg-deep-navy flex flex-wrap items-center justify-between gap-4 px-4 py-5 text-white sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="bg-amber/15 text-amber grid size-10 shrink-0 place-items-center rounded-xl">
            <CalendarDays size={20} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-lg leading-tight font-extrabold sm:text-2xl">
              {period}
            </h2>
            <p className="mt-1 text-xs [overflow-wrap:anywhere] text-white/75">
              {timezone}
            </p>
          </div>
        </div>
        <nav
          aria-label="Calendar views"
          className="flex flex-wrap gap-1 rounded-xl border border-white/15 bg-white/5 p-1"
        >
          {["month", "week", thirdView].map((nextView) => (
            <Link
              key={nextView}
              className="aria-[current=page]:bg-amber aria-[current=page]:text-deep-navy focus-visible:outline-amber inline-flex min-h-10 items-center rounded-lg px-2.5 text-sm font-bold capitalize hover:bg-white/10 focus-visible:outline-2 sm:px-3"
              href={url(cursor, nextView)}
              aria-current={nextView === mode ? "page" : undefined}
            >
              {nextView}
            </Link>
          ))}
        </nav>
      </div>
      <div className="border-line text-navy flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-6">
        <nav aria-label="Calendar dates" className="flex items-center gap-2">
          <Link
            className={control}
            href={url(move(-1))}
            aria-label={`Previous ${periodUnit}`}
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </Link>
          <Link className={control} href={url(new Date(today))}>
            Today
          </Link>
          <Link
            className={control}
            href={url(move(1))}
            aria-label={`Next ${periodUnit}`}
          >
            <ChevronRight size={18} aria-hidden="true" />
          </Link>
        </nav>
        {admin && (
          <Link
            className={`${control} gap-2`}
            href={`${route}?section=classes&date=${dayKey(cursor)}#programme-editor`}
          >
            <Plus size={16} aria-hidden="true" /> New class
          </Link>
        )}
      </div>
      {admin && grid && (
        <form className="border-line flex flex-wrap items-end gap-2 border-b px-4 py-3 @[52rem]:hidden">
          {Object.entries({ ...filters, view: "day" }).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          <label className="text-navy grid min-w-0 gap-1 text-xs font-bold">
            Go to date
            <input
              type="date"
              name="date"
              required
              defaultValue={dayKey(cursor)}
              className="border-line min-h-11 min-w-0 rounded-lg border bg-white px-2 text-sm font-normal"
            />
          </label>
          <button className={control}>Open day</button>
        </form>
      )}
      {!hasClasses && (
        <p className="text-muted px-4 py-4 text-sm sm:px-6">
          No classes in this date range.
        </p>
      )}
      {grid && (
        <div
          aria-hidden="true"
          className="bg-off-white border-line text-navy hidden grid-cols-7 border-b text-center text-xs font-bold @[52rem]:grid"
        >
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((name) => (
            <span key={name} className="py-3">
              {name}
            </span>
          ))}
        </div>
      )}
      <ol
        aria-label="Class dates"
        className={
          grid
            ? "grid gap-px bg-slate-200 @[52rem]:grid-cols-7"
            : "grid gap-px bg-slate-200"
        }
      >
        {Array.from({ length: leading }, (_, index) => (
          <li
            key={`before-${index}`}
            aria-hidden="true"
            className="bg-off-white hidden @[52rem]:block"
          />
        ))}
        {days.map((day) => {
          const key = dayKey(day);
          const events = byDate.get(key) ?? [];
          const isToday = key === today;
          if (mode === "agenda" && !events.length) return null;
          const compactEmptyDay = grid && !events.length && !isToday;
          return (
            <li
              key={key}
              className={`min-w-0 bg-white p-3 ${grid ? "@[52rem]:min-h-28 @[52rem]:p-2" : "sm:px-6"} ${compactEmptyDay ? "hidden @[52rem]:block" : ""}`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <time
                  dateTime={key}
                  aria-current={isToday ? "date" : undefined}
                  className={`inline-flex min-h-8 min-w-8 items-center justify-center rounded-lg px-1.5 text-sm font-extrabold ${isToday ? "bg-amber text-deep-navy" : "text-navy"}`}
                >
                  <span className={grid ? "@[52rem]:sr-only" : undefined}>
                    {dayLabel.format(day)}
                  </span>
                  {grid && (
                    <span aria-hidden="true" className="hidden @[52rem]:inline">
                      {day.getUTCDate()}
                    </span>
                  )}
                </time>
                {admin && (
                  <Link
                    className="text-navy hover:bg-off-white focus-visible:outline-navy grid size-9 shrink-0 place-items-center rounded-lg focus-visible:outline-2"
                    href={`${route}?section=classes&date=${key}#programme-editor`}
                    aria-label={`Create class for ${dayLabel.format(day)}`}
                  >
                    <Plus size={16} aria-hidden="true" />
                  </Link>
                )}
              </div>
              {events.length > 0 && (
                <ul className="mt-2 space-y-2">
                  {events.map((item) => {
                    const state =
                      statusStyles[item.status] ??
                      "border-slate-200 bg-slate-50 text-slate-900";
                    return (
                      <li
                        key={item.id}
                        className={`rounded-lg border px-2 py-2 text-xs [overflow-wrap:anywhere] ${state}`}
                      >
                        <time dateTime={item.starts_at} className="font-medium">
                          {time.format(new Date(item.starts_at))}
                        </time>
                        <Link
                          className="mt-0.5 block text-sm leading-snug font-bold hover:underline focus-visible:underline"
                          href={
                            admin
                              ? `${route}?section=classes&edit=${item.id}#programme-editor`
                              : `/dashboard/programme/classes#class-${item.id}`
                          }
                          prefetch={false}
                        >
                          {item.title}
                        </Link>
                        <p className="mt-1 capitalize">{item.status}</p>
                        {!admin && joinable?.has(item.id) && (
                          <Link
                            className="mt-1 inline-flex min-h-9 items-center gap-1.5 font-bold underline underline-offset-2"
                            href={`/dashboard/programme/join/${item.id}`}
                            prefetch={false}
                          >
                            <Video size={14} aria-hidden="true" /> Join Teams
                          </Link>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          );
        })}
        {Array.from({ length: trailing }, (_, index) => (
          <li
            key={`after-${index}`}
            aria-hidden="true"
            className="bg-off-white hidden @[52rem]:block"
          />
        ))}
      </ol>
    </section>
  );
}

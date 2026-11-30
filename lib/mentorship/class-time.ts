export function formatClassTime(value: string, timezone: string) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: timezone,
    timeZoneName: "shortOffset",
  }).format(new Date(value));
}

export function calendarClassTime(
  date: string,
  hour: string,
  timezone: string,
) {
  const civilTime = `${date}T${hour}:00:00`;
  const utcGuess = new Date(`${civilTime}Z`);
  if (Number.isNaN(utcGuess.valueOf())) return "";
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    timeZoneName: "longOffset",
  });
  const getOffset = (value: Date) =>
    formatter
      .formatToParts(value)
      .find((part) => part.type === "timeZoneName")
      ?.value.slice(3) || "+00:00";
  const first = getOffset(utcGuess);
  const localInstant = new Date(`${civilTime}${first}`);
  return `${civilTime}${getOffset(localInstant)}`;
}

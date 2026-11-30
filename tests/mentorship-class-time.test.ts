import assert from "node:assert/strict";
import test from "node:test";
import {
  calendarClassTime,
  formatClassTime,
} from "../lib/mentorship/class-time";

test("the class timetable distinguishes repeated times when DST ends", () => {
  const earlier = formatClassTime("2027-11-07T05:30:00Z", "America/New_York");
  const later = formatClassTime("2027-11-07T06:30:00Z", "America/New_York");
  assert.match(earlier, /01:30 GMT-4/);
  assert.match(later, /01:30 GMT-5/);
});

test("calendar interactions prefill local class hours with the applicable UTC offset", () => {
  assert.equal(
    calendarClassTime("2027-03-13", "09", "America/New_York"),
    "2027-03-13T09:00:00-05:00",
  );
  assert.equal(
    calendarClassTime("2027-03-14", "09", "America/New_York"),
    "2027-03-14T09:00:00-04:00",
  );
});

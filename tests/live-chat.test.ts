import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_PROFILE, parseStoredProfile } from "../src/lib/business-profile";
import { chatMessageProblem, isOfficeOpen, uploadsAllowed } from "../src/lib/chat-rules";
import { mergeMessages, type ChatMessage } from "../src/components/chat/chat-client";

test("chat messages: not empty, not too long, and never an SSN or card number", () => {
  assert.equal(chatMessageProblem("Hello, when are you open?"), null);
  assert.equal(chatMessageProblem("Call me at 718-555-0142"), null);
  assert.match(chatMessageProblem("   ") ?? "", /Type a message/);
  assert.match(chatMessageProblem("x".repeat(2001)) ?? "", /2000/);
  assert.match(chatMessageProblem("my ssn is 123-45-6789") ?? "", /Social Security/);
  assert.match(chatMessageProblem("card 4111 1111 1111 1111") ?? "", /card/);
});

test("file sending is allowed only until the time staff chose", () => {
  const now = new Date("2026-11-29T15:00:00Z");
  assert.ok(uploadsAllowed("2026-11-29T15:30:00Z", now));
  assert.ok(!uploadsAllowed("2026-11-29T14:59:59Z", now));
  assert.ok(!uploadsAllowed(null, now));
});

test("office open follows the saved hours in New York time", () => {
  const hours = DEFAULT_PROFILE.weeklyHours; // Monday–Saturday 9:00–19:00, Sunday closed
  const tz = "America/New_York";
  assert.ok(isOfficeOpen(hours, tz, new Date("2026-11-30T15:00:00Z"))); // Monday 10:00
  assert.ok(!isOfficeOpen(hours, tz, new Date("2026-11-30T13:30:00Z"))); // Monday 8:30
  assert.ok(!isOfficeOpen(hours, tz, new Date("2026-12-01T00:00:00Z"))); // Monday 19:00, closing time
  assert.ok(!isOfficeOpen(hours, tz, new Date("2026-11-29T16:00:00Z"))); // Sunday
});

test("polled messages merge without duplicates, in time order", () => {
  const m = (id: string, at: string): ChatMessage => ({ id, sender: "USER", body: id, file: null, options: [], createdAt: at });
  const merged = mergeMessages([m("a", "2026-01-01T10:00:00.000Z"), m("b", "2026-01-01T10:01:00.000Z")], [m("b", "2026-01-01T10:01:00.000Z"), m("c", "2026-01-01T10:00:30.000Z")]);
  assert.deepEqual(merged.map((x) => x.id), ["a", "c", "b"]);
});

test("live chat can be switched off, and older settings get it switched on", () => {
  assert.equal(parseStoredProfile({ ...DEFAULT_PROFILE, services: { shipping: true } })?.services.liveChat, true);
  assert.equal(parseStoredProfile({ ...DEFAULT_PROFILE, services: { ...DEFAULT_PROFILE.services, liveChat: false } })?.services.liveChat, false);
});

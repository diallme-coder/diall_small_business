import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_PROFILE, deriveBusiness } from "../src/lib/business-profile";
import { botGreeting, botReply, findTrackingNumber, matchTopic, menuFor, type BotContext } from "../src/lib/chat-bot";

const business = deriveBusiness(DEFAULT_PROFILE);
const ctx = (over: Partial<BotContext> = {}): BotContext => ({ business, hoursText: "Mon–Sat 9 AM–7 PM", officeOpen: true, mode: "BOT", ...over });

test("understands common questions in English, Spanish and French", () => {
  assert.equal(matchTopic("What time do you open?"), "hours");
  assert.equal(matchTopic("¿Cuánto cuesta?"), "prices");
  assert.equal(matchTopic("Je veux envoyer un colis au Niger"), "shipping");
  assert.equal(matchTopic("I need to book an appointment"), "book");
  assert.equal(matchTopic("Can I talk to a real person about shipping prices?"), "human");
  assert.equal(matchTopic("Parler à un conseiller"), "human");
  assert.equal(matchTopic("blue elephants"), null);
});

test("answers use the saved business details", () => {
  const hours = botReply({ text: "where are you located" }, ctx());
  assert.ok(hours?.body.includes(business.fullAddress));
  const shipping = botReply({ option: "shipping" }, ctx());
  assert.match(shipping?.body ?? "", /\$8\.00 per lb, minimum \$40\.00/);
  const prices = botReply({ option: "prices" }, ctx());
  assert.match(prices?.body ?? "", /W-2 Filing: from \$/);
});

test("asking for a person hands off once; the assistant keeps helping while waiting", () => {
  const first = botReply({ option: "human" }, ctx());
  assert.equal(first?.requestHandoff, true);
  assert.ok(!first?.options.includes("human"));
  const again = botReply({ text: "talk to a person please" }, ctx({ mode: "WAITING" }));
  assert.equal(again?.requestHandoff, false);
  assert.match(again?.body ?? "", /already knows/);
  const meanwhile = botReply({ option: "hours" }, ctx({ mode: "WAITING" }));
  assert.ok(meanwhile?.body.includes("Hours"));
  const closed = botReply({ option: "human" }, ctx({ officeOpen: false }));
  assert.match(closed?.body ?? "", /closed right now/);
});

test("the assistant goes quiet once a staff member joins", () => {
  assert.equal(botReply({ text: "hello?" }, ctx({ mode: "STAFF" })), null);
});

test("unknown questions get the menu and an offer of a person", () => {
  const reply = botReply({ text: "blue elephants" }, ctx());
  assert.equal(reply?.understood, false);
  assert.ok(reply?.options.includes("human"));
});

test("switched-off services are not offered or answered", () => {
  const noShipping = ctx({ business: { ...business, services: { ...business.services, shipping: false } } });
  assert.ok(!menuFor(noShipping).includes("shipping"));
  assert.equal(botReply({ text: "send a package to niger" }, noShipping)?.understood, false);
  assert.ok(botGreeting(noShipping).options.includes("hours"));
});

test("tracking numbers typed in the chat are looked up", () => {
  assert.equal(findTrackingNumber("where is dn7k4m-9qx2?"), "DN7K4M9QX2");
  assert.equal(findTrackingNumber("my number is 1Z999AA10123456784"), null);
  const found = botReply({ text: "status of DN7K4M9QX2" }, ctx({ shipment: { trackingNumber: "DN7K4M9QX2", statusLabel: "In transit", location: "On the way to Niger", destCity: "Niamey" } }));
  assert.match(found?.body ?? "", /In transit, On the way to Niger/);
  const missing = botReply({ text: "DN7K4M9QX2" }, ctx({ shipment: null }));
  assert.match(missing?.body ?? "", /couldn't find/);
});

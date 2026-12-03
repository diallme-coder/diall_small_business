// Escaping for HTML email bodies: every character that could close a tag or an attribute is replaced,
// and nothing else is touched, so a saved name or address still reads normally in the email.
import { test } from "node:test";
import assert from "node:assert/strict";
import { escapeHtml } from "../src/lib/escape-html";

test("the five HTML-significant characters become entities", () => {
  assert.equal(escapeHtml(`<&>"'`), "&lt;&amp;&gt;&quot;&#39;");
});

test("an escape already in the text is escaped again, never decoded", () => {
  // Otherwise a customer typing "AT&T &amp; Sons" could smuggle a tag in by writing it as &lt;.
  assert.equal(escapeHtml("&lt;script&gt;"), "&amp;lt;script&amp;gt;");
  assert.equal(escapeHtml("AT&T &amp; Sons"), "AT&amp;T &amp;amp; Sons");
});

test("ordinary text, accents, punctuation and line breaks are left alone", () => {
  const text = "Zoë Osei — 123 E 149th St, Bronx ✅\nSecond line";
  assert.equal(escapeHtml(text), text);
});

test("an empty string stays empty", () => {
  assert.equal(escapeHtml(""), "");
});

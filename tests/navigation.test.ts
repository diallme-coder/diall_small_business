// The header and footer show a link only while the service behind it is switched on, so a visitor never
// lands on a page for a service the site has turned off.
import { test } from "node:test";
import assert from "node:assert/strict";
import { FOOTER_LINKS, NAV_ITEMS, visibleLinks, visibleNav } from "../src/components/site/nav-items";
import { type ServiceSwitches } from "../src/lib/business-profile";
import { allSwitches } from "./service-switches";

const ALL_ON = allSwitches(true);
const ALL_OFF = allSwitches(false);

const labels = (services: ServiceSwitches) => visibleNav(NAV_ITEMS, services).map((item) => item.label);
const children = (services: ServiceSwitches, label: string) =>
  visibleNav(NAV_ITEMS, services)
    .find((item) => item.label === label)
    ?.children?.map((child) => child.href);
const hrefs = (services: ServiceSwitches) => visibleNav(NAV_ITEMS, services).flatMap((item) => [item.href, ...(item.children ?? []).map((child) => child.href)]);
const footerHrefs = (services: ServiceSwitches) => Object.values(FOOTER_LINKS).flatMap((links) => visibleLinks(links, services).map((link) => link.href));

test("with every service on, the header and footer show every link", () => {
  assert.deepEqual(labels(ALL_ON), ["Services", "Shipping", "Pricing", "FAQ", "Contact"]);
  assert.deepEqual(children(ALL_ON, "Services"), [
    "/services#tax",
    "/services#bookkeeping",
    "/services#itin",
    "/refund-estimator",
    "/services#notary",
    "/services#money-transfer",
    "/services#print-copy-scan",
    "/book",
  ]);
  assert.deepEqual(children(ALL_ON, "Shipping"), ["/quote", "/track", "/services#shipping"]);
  assert.deepEqual(footerHrefs(ALL_ON), ["/book", "/refund-estimator", "/quote", "/track", "/services", "/pricing", "/faq", "/contact", "/privacy", "/terms"]);
});

test("switching the tax and bookkeeping services off removes the tax links only", () => {
  const services: ServiceSwitches = { ...ALL_ON, individualTax: false, businessTax: false, itin: false, bookkeeping: false };

  assert.deepEqual(children(services, "Services"), ["/services#notary", "/services#money-transfer", "/services#print-copy-scan"]);
  assert.ok(!footerHrefs(services).includes("/book"));
  assert.ok(!footerHrefs(services).includes("/refund-estimator"));
  // Every other group and page is untouched.
  assert.deepEqual(labels(services), ["Services", "Shipping", "Pricing", "FAQ", "Contact"]);
});

test("switching shipping off removes the whole group, header and footer", () => {
  const services: ServiceSwitches = { ...ALL_ON, shipping: false };

  assert.deepEqual(labels(services), ["Services", "Pricing", "FAQ", "Contact"]);
  // The Services group is still a group with its own page.
  assert.equal(visibleNav(NAV_ITEMS, services)[0]?.href, "/services");
  assert.ok(!footerHrefs(services).includes("/quote"));
  assert.ok(!footerHrefs(services).includes("/track"));
});

test("with every service off the menu is the un-gated pages, and a group with no children becomes a plain link", () => {
  const nav = visibleNav(NAV_ITEMS, ALL_OFF);

  assert.deepEqual(labels(ALL_OFF), ["Services", "Pricing", "FAQ", "Contact"]);
  assert.deepEqual(hrefs(ALL_OFF), ["/services", "/pricing", "/faq", "/contact"], "no gated link anywhere in the header");
  assert.deepEqual(footerHrefs(ALL_OFF), ["/services", "/pricing", "/faq", "/contact", "/privacy", "/terms"], "no gated link in the footer");
  // Rendering an empty menu button would be a dead control.
  assert.deepEqual(nav[0] && Object.keys(nav[0]).sort(), ["href", "label"]);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { can, roleChangeProblem } from "../src/lib/permissions";
import { matchesImageSignature, parseTags, titleFromFileName } from "../src/lib/image-rules";

test("only admins manage the image library, users and settings; everyone signed in can browse and select", () => {
  for (const role of ["CUSTOMER", "STAFF", "ADMIN"] as const) {
    assert.ok(can(role, "images.browse"), role);
    assert.ok(can(role, "images.select"), role);
  }
  assert.ok(!can("CUSTOMER", "images.manage"));
  assert.ok(!can("STAFF", "images.manage"));
  assert.ok(can("ADMIN", "images.manage"));
  assert.ok(!can("STAFF", "users.manageRoles"));
  assert.ok(!can("STAFF", "settings.manage"));
  assert.ok(can("STAFF", "staff.area"));
  assert.ok(!can("CUSTOMER", "staff.area"));
  assert.ok(!can(null, "images.browse"));
});

test("role changes cannot lock the business out", () => {
  const base = { actorId: "a", targetId: "b", currentRole: "CUSTOMER", newRole: "STAFF", adminCount: 1, targetIsListedAdmin: false } as const;
  assert.equal(roleChangeProblem(base), null);
  assert.match(roleChangeProblem({ ...base, targetId: "a" }) ?? "", /your own role/);
  assert.match(roleChangeProblem({ ...base, currentRole: "ADMIN", newRole: "CUSTOMER", adminCount: 1 }) ?? "", /only admin/);
  assert.equal(roleChangeProblem({ ...base, currentRole: "ADMIN", newRole: "CUSTOMER", adminCount: 2 }), null);
  assert.match(roleChangeProblem({ ...base, currentRole: "ADMIN", newRole: "STAFF", adminCount: 3, targetIsListedAdmin: true }) ?? "", /ADMIN_EMAILS/);
  assert.match(roleChangeProblem({ ...base, newRole: "CUSTOMER" }) ?? "", /already/);
});

test("image files must really be the type they claim", () => {
  const bytes = (...b: number[]) => Uint8Array.from([...b, ...new Array(12).fill(0)]);
  assert.ok(matchesImageSignature("image/jpeg", bytes(0xff, 0xd8, 0xff, 0xe0)));
  assert.ok(matchesImageSignature("image/png", bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)));
  const webp = Uint8Array.from([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50]);
  assert.ok(matchesImageSignature("image/webp", webp));
  assert.ok(!matchesImageSignature("image/png", bytes(0xff, 0xd8, 0xff)));
  assert.ok(!matchesImageSignature("image/webp", Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x41, 0x56, 0x49, 0x20]))); // a RIFF video
  assert.ok(!matchesImageSignature("image/jpeg", Uint8Array.from([0xff, 0xd8])));
  assert.ok(!matchesImageSignature("image/jpeg", new TextEncoder().encode("<svg onload=alert(1)>")));
});

test("tags are tidied for search and titles come from file names", () => {
  assert.deepEqual(parseTags(" Office, Tax  season,office ,, "), ["office", "tax season"]);
  assert.equal(parseTags(Array.from({ length: 30 }, (_, i) => `t${i}`).join(",")).length, 15);
  assert.equal(titleFromFileName("front_desk-2026.jpg"), "Front desk 2026");
  assert.equal(titleFromFileName(".png"), "Untitled image");
});

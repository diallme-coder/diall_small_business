// The self-guarded list only means something if the handlers really do guard themselves. This reads each
// listed route file with the TypeScript parser, not by matching text, and requires every exported HTTP
// handler to call the guard its entry names. A stripped or renamed guard fails here; so does a guard that
// survives only in a comment or an unused import.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { SELF_GUARDED_ROUTES } from "../src/lib/route-access";

const HTTP_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);

function parse(file: string, text = readFileSync(file, "utf8")): ts.SourceFile {
  return ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
}

function isExported(node: ts.Node): boolean {
  const modifiers = (node as { modifiers?: readonly { kind: ts.SyntaxKind }[] }).modifiers;
  return Boolean(modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword));
}

/** Every `export async function GET(...)` and `export const POST = ...` in the file. */
function handlers(source: ts.SourceFile): Array<{ method: string; body: ts.Node }> {
  const found: Array<{ method: string; body: ts.Node }> = [];
  for (const statement of source.statements) {
    if (ts.isFunctionDeclaration(statement) && statement.name && statement.body && isExported(statement) && HTTP_METHODS.has(statement.name.text)) {
      found.push({ method: statement.name.text, body: statement.body });
    } else if (ts.isVariableStatement(statement) && isExported(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (!ts.isIdentifier(declaration.name) || !HTTP_METHODS.has(declaration.name.text) || !declaration.initializer) continue;
        found.push({ method: declaration.name.text, body: declaration.initializer });
      }
    }
  }
  return found;
}

/** The name a call goes by: `requireStaff()`, `auth.protect()`, `stripe().webhooks.constructEvent()`. */
function calledName(expression: ts.Expression): string | null {
  if (ts.isIdentifier(expression)) return expression.text;
  if (ts.isPropertyAccessExpression(expression)) return expression.name.text;
  if (ts.isParenthesizedExpression(expression)) return calledName(expression.expression);
  return null;
}

/** True when the handler body calls `name` somewhere it would actually run. */
function calls(body: ts.Node, name: string): boolean {
  let found = false;
  const visit = (node: ts.Node) => {
    if (found) return;
    if (ts.isCallExpression(node) && calledName(node.expression) === name) {
      found = true;
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(body);
  return found;
}

test("every handler under a self-guarded route calls the guard its entry names", () => {
  for (const entry of SELF_GUARDED_ROUTES) {
    const file = join(process.cwd(), "src", "app", ...entry.path.split("/").filter(Boolean), "route.ts");
    const found = handlers(parse(file));
    assert.ok(found.length > 0, `${entry.path} exports no HTTP handler this test can read`);
    for (const handler of found) {
      assert.ok(calls(handler.body, entry.guard), `${entry.path} ${handler.method} does not call ${entry.guard}()`);
    }
  }
});

test("the self-guarded list names one API route each, with no duplicates", () => {
  const paths = SELF_GUARDED_ROUTES.map((entry) => entry.path);
  assert.deepEqual(paths, [...new Set(paths)], "a route is listed twice");
  for (const entry of SELF_GUARDED_ROUTES) {
    assert.match(entry.path, /^\/api\/[\w\-/[\]]+$/, entry.path);
    assert.match(entry.guard, /^[A-Za-z][A-Za-z0-9]*$/, `${entry.path} names a guard that is not a plain function`);
  }
  assert.ok(SELF_GUARDED_ROUTES.length >= 20, `expected the public API routes, found ${SELF_GUARDED_ROUTES.length}`);
});

test("the guard check notices a handler without its guard", () => {
  // Guards against the checker itself: a handler that only mentions the name in prose, or not at all,
  // must not pass. Both fixtures are parsed exactly like the real route files.
  const stripped = handlers(parse("fixture.ts", 'export async function POST(request: Request) {\n  return Response.json({ ok: true });\n}\n'));
  assert.equal(stripped.length, 1);
  assert.equal(calls(stripped[0]!.body, "isTrackedName"), false);

  const mentioned = handlers(parse("fixture.ts", 'export async function POST() {\n  // isTrackedName is checked elsewhere\n  return 1;\n}\n'));
  assert.equal(calls(mentioned[0]!.body, "isTrackedName"), false);

  const arrow = handlers(parse("fixture.ts", 'export const GET = async () => {\n  if (!isTrackedName("page.checkout")) return;\n  return 1;\n};\n'));
  assert.equal(arrow.length, 1);
  assert.equal(calls(arrow[0]!.body, "isTrackedName"), true);
});

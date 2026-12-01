import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sourceFiles(path) : /\.(tsx?|jsx?)$/.test(name) ? [path] : [];
  });
}

// React treats whatever an effect returns as its cleanup function. An arrow without braces returns its
// expression, and browser APIs change: Chrome 156 made scrollIntoView return a Promise, which crashed the
// chat for every visitor. Effects must use a braced body (and return a function only on purpose).
test("effects never return a value by accident", () => {
  const offenders = sourceFiles("src").flatMap((file) =>
    readFileSync(file, "utf8")
      .split("\n")
      .map((line, i) => ({ line, i }))
      .filter(({ line }) => /use(Layout)?Effect\(\s*\(\)\s*=>\s*[^{\s]/.test(line))
      .map(({ i }) => `${file}:${i + 1}`),
  );
  assert.deepEqual(offenders, []);
});

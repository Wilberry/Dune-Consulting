import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const original = readFileSync("public/images/logo2.svg", "utf8");
const animated = readFileSync("components/layout/footer-mark.tsx", "utf8");
const paths = (source: string) =>
  [...source.matchAll(/<path\b[^>]*\bd="([^"]+)"[^>]*>/g)].map((match) =>
    match[1].replace(/\s+/g, " ").trim(),
  );

test("footer animation preserves all original Dune brand path geometry", () => {
  assert.equal(paths(original).length, 3);
  assert.deepEqual(paths(animated), paths(original));
  assert.equal((animated.match(/pathLength="1"/g) ?? []).length, 3);
  assert.equal((animated.match(/stroke="#FFFFFF"/g) ?? []).length, 2);
  assert.equal((animated.match(/stroke="#F9B800"/g) ?? []).length, 1);
});

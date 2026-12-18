import assert from "node:assert/strict";
import { test } from "node:test";
import { pickCatalogJobs } from "./wizard-classify";

test("a catalog job is kept as picked", () => {
  assert.deepEqual(
    pickCatalogJobs({ category: "meistras", problems: ["tv-montavimas"] }),
    { category: "meistras", problems: ["tv-montavimas"], matched: true },
  );
});

test("ids from another category or made up are dropped", () => {
  assert.deepEqual(
    pickCatalogJobs({
      category: "santechnikas",
      problems: ["tv-montavimas", "teka-ciaupas", "teka-ciaupas", "isgalvotas"],
    }),
    { category: "santechnikas", problems: ["teka-ciaupas"], matched: true },
  );
});

test("a clear category with no listed job becomes the catch-all", () => {
  assert.deepEqual(pickCatalogJobs({ category: "elektrikas", problems: [] }), {
    category: "elektrikas",
    problems: ["kiti"],
    matched: true,
  });
  assert.deepEqual(
    pickCatalogJobs({ category: "elektrikas", problems: ["kiti", "sviestuvas"] }),
    { category: "elektrikas", problems: ["sviestuvas"], matched: true },
  );
});

test("anything unusable means the customer explains it", () => {
  const unknown = { category: "nezinau", problems: ["nezinau"], matched: false };
  assert.deepEqual(pickCatalogJobs({ category: "stogdengys", problems: [] }), unknown);
  assert.deepEqual(pickCatalogJobs({ category: "nezinau", problems: ["nezinau"] }), unknown);
  assert.deepEqual(pickCatalogJobs({}), unknown);
});

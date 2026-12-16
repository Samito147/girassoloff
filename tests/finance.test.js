import test from "node:test";
import assert from "node:assert/strict";
import { line, calculate, parse, sum, percent } from "../src/finance.js";
import { project, product, service } from "./db.js";
for (const [name, items, expected] of [
  ["Projeto", project.items, [440000, 290000, 150000, "34,09%"]],
  ["Serviço", [service(600, 1200)], [120000, 60000, 60000, "50,00%"]],
  ["Produto", [product("A", 2, 3, "2")], [600, 400, 200, "33,33%"]],
  [
    "Múltiplos",
    [product("A", 2, 3, "2"), product("B", 1, 2)],
    [800, 500, 300, "37,50%"],
  ],
  ["Prejuízo", [service(2, 1)], [100, 200, -100, "-100,00%"]],
  ["Equilíbrio", [service(1, 1)], [100, 100, 0, "0,00%"]],
  ["Receita zero", [service(1, 0)], [0, 100, -100, "—"]],
  ["Custo zero", [service(0, 1)], [100, 0, 100, "100,00%"]],
])
  test(name, () => {
    const t = calculate(items);
    assert.deepEqual(
      [t.revenue, t.cost, t.profit, percent(t.margin)],
      expected,
    );
  });
test("Precisão e arredondamento", () => {
  assert.deepEqual(line("0,5", "0,01", "0.03"), { cost: 1, revenue: 2 });
  assert.equal(parse("R$ 2.300,00"), 230000);
  assert.equal(line("3", "0.10", "0.20").cost, 30);
});
test("Inválidos", () => {
  for (const x of [
    "",
    null,
    undefined,
    NaN,
    Infinity,
    -1,
    "1.003",
    "1.2.3",
    "abc",
  ])
    assert.throws(() => parse(x));
  for (const x of ["0", "0.0001", -1, ""]) assert.throws(() => line(x, 1, 1));
});
test("Consolidação ponderada", () => {
  const t = sum([
    calculate([service(500, 1000)]),
    calculate([service(7200, 9000)]),
  ]);
  assert.deepEqual(
    [t.revenue, t.cost, t.profit, t.margin, t.ticket],
    [1000000, 770000, 230000, 23, 500000],
  );
});
import { interval, selected } from "../src/dashboard.js";
import { periods } from "../src/finance.js";
test("Virada do ano, ano bissexto e limites exclusivos", () => {
  assert.deepEqual(interval("2026-01-03", periods[2]), [
    "2025-12-28",
    "2026-01-04",
  ]);
  assert.deepEqual(interval("2026-01-03", periods[1]), [
    "2025-12-01",
    "2026-01-01",
  ]);
  const rows = ["2024-02-01", "2024-02-29", "2024-03-01"].map((day) => ({
    day,
  }));
  assert.deepEqual(
    selected({ today: "2024-03-06", rows }, periods[1]),
    rows.slice(0, 2),
  );
});

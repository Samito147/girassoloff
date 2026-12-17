import test from "node:test";
import assert from "node:assert/strict";
import { database, rpc, project, uid, other, blocked, fixtures } from "./db.js";
import { sum, calculate } from "../src/finance.js";
test("Transação, auditoria e políticas", async (t) => {
  const db = await database();
  const save = (data = project, token_id = crypto.randomUUID()) =>
    rpc(db, { data, token_id });
  const key = crypto.randomUUID();
  const [s, replay] = await Promise.all([
    save(project, key),
    save(project, key),
  ]);
  assert.deepEqual(s, replay);
  assert.equal((await rpc(db)).rows.length, 1);
  assert.equal(s.author, uid);
  assert.equal(s.profit, 150000);
  assert.equal(s.revenue, calculate(project.items).revenue);
  await assert.rejects(save({ ...project, client: "Outro" }, key));
  for (const patch of [
    { author: other },
    { profit: 99 },
    { category: "Produto" },
    { items: [] },
    { items: [project.items[0], { ...project.items[1], price: "-1" }] },
  ])
    await assert.rejects(save({ ...project, ...patch }));
  assert.equal((await db.query("select * from sale_items")).rows.length, 2);
  for (const sql of [
    "delete from sale_history",
    "update sales set products=0",
    "update profiles set admin=true",
    "delete from sale_items",
  ])
    await assert.rejects(db.exec(sql));
  const edit = { ...project, id: s.id, version: 1, client: "Editado" };
  await db.exec("set app.actor='" + blocked + "'");
  assert.equal((await rpc(db)).rows.length, 0);
  await assert.rejects(save());
  await db.exec("set app.actor='" + other + "'");
  assert.equal((await rpc(db)).rows.length, 1);
  await assert.rejects(save(edit));
  await db.exec(
    "reset role;update profiles set admin=true where id='" +
      other +
      "';set role authenticated",
  );
  assert.equal((await save(edit)).author, uid);
  await assert.rejects(save(edit));
  const log = (
    await db.query("select * from sale_history where operation='edit'")
  ).rows[0];
  assert.equal(log.actor, other);
  assert.equal(log.prior.client, project.client);
  assert.equal(log.result.client, edit.client);
  await db.exec("reset role;set role anon");
  await assert.rejects(rpc(db));
  await assert.rejects(save());
  await db.close();
});
test("Referência Titanium", async () => {
  const db = await database(undefined, true);
  await fixtures(db);
  const rows = (await rpc(db)).rows;
  assert.equal(new Set(rows.map((r) => r.code)).size, 32);
  const { revenue, materials, labor, profit } = sum(rows);
  assert.deepEqual(
    [revenue, materials, labor, profit],
    [8650000, 4230000, 1270000, 3150000],
  );
  await db.close();
});
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
test("Instalação limpa preserva o único usuário e começa sem vendas", async () => {
  const db = new PGlite();
  await db.exec(`create role anon;create role authenticated;create schema auth;
 create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb,raw_app_meta_data jsonb);
 insert into auth.users values ('${uid}','ana.silva@example.invalid','{}','{}');
 create function auth.uid() returns uuid language sql as $$select '${uid}'::uuid$$;`);
  await db.exec(await readFile("supabase/INSTALAR.sql", "utf8"));
  await db.exec("set role authenticated");
  await assert.rejects(db.exec("select complete_name('ana@example.invalid')"));
  await db.exec("select complete_name('Ana Silva')");
  await assert.rejects(db.exec("select complete_name('Outro Nome')"));
  assert.deepEqual(
    (await db.query("select name,admin,active from profiles")).rows,
    [{ name: "Ana Silva", admin: false, active: true }],
  );
  assert.equal((await rpc(db)).rows.length, 0);
  const sale = await rpc(db, { token_id: crypto.randomUUID(), data: project });
  assert.equal(sale.project, null);
  assert.equal(sale.responsible, "Ana Silva");
  assert.equal(sale.code, 1);
  await db.exec(`reset role;
  insert into auth.users values('${other}','outro@example.invalid','{"full_name":"Bruno Costa","admin":true}','{"girassol_member":true}');
  insert into auth.users values('${blocked}','terceiro@example.invalid','{"full_name":"Teste Bloqueado","girassol_member":true}','{}');`);
  assert.deepEqual(
    (
      await db.query("select name,admin,active from profiles where id=$1", [
        other,
      ])
    ).rows,
    [{ name: "Bruno Costa", admin: false, active: true }],
  );
  assert.equal(
    (await db.query("select * from profiles where id=$1", [blocked])).rows
      .length,
    0,
  );
  await db.exec(
    `update auth.users set raw_app_meta_data='{"girassol_member":true}' where id='${blocked}'`,
  );
  assert.equal(
    (await db.query("select count(*)::int as n from profiles")).rows[0].n,
    3,
  );
  assert.equal((await rpc(db)).rows[0].responsible, "Ana Silva");
  await db.close();
});

test("Despesas exclusivas de projetos e paridade financeira", async () => {
  const db = await database();
  const save = (data) => rpc(db, { token_id: crypto.randomUUID(), data });
  const extra = {
    kind: "E",
    name: "Gasolina",
    qty: "1",
    cost: "120.50",
    price: "0",
  };
  const items = [
    ...project.items,
    extra,
    { ...extra, name: "Hospedagem", cost: "79.50" },
  ];
  const r = await save({ ...project, items }),
    totals = calculate(items);
  for (const key of [
    "cost",
    "other_costs",
    "revenue",
    "profit",
    "materials",
    "labor",
  ])
    assert.equal(r[key], totals[key]);
  assert.equal(r.profit, 130000);
  assert.ok(Math.abs(r.margin - totals.margin) < 1e-9);
  const labor = {
    ...project,
    category: "Mão de obra",
    items: [project.items[1]],
  };
  for (const invalid of [
    labor,
    { ...labor, id: r.id, version: r.version },
    { ...project, category: "Produto", items: [project.items[0], extra] },
    { ...project, items: [project.items[1], extra] },
    ...[{ price: "1" }, { qty: "2" }, { cost: "-1" }, { name: " " }].map(
      (p) => ({ ...project, items: [...project.items, { ...extra, ...p }] }),
    ),
  ])
    await assert.rejects(save(invalid));
  assert.equal(
    (await save({ ...project, id: r.id, version: r.version })).other_costs,
    0,
  );
  await db.close();
});

test("Data comercial independente do cadastro, validada e corrigível", async () => {
  const db = await database();
  const save = (patch) =>
    rpc(db, { token_id: crypto.randomUUID(), data: { ...project, ...patch } });
  for (const day of [
    "2023-02-29",
    "2999-01-01",
    "",
    null,
    "2024-01-02T00:00:00Z",
  ])
    await assert.rejects(save({ day }));
  const first = await save({ day: "2024-02-29" });
  const next = await save({
    id: first.id,
    version: first.version,
    day: "2023-12-31",
  });
  assert.equal(first.created_at, next.created_at);
  assert.equal(next.day, "2023-12-31");
  await save({ id: next.id, version: next.version });
  const current = await save({});
  const { rows, today } = await rpc(db);
  assert.equal(current.day, today);
  assert.deepEqual(
    rows.map((r) => r.day),
    [today, "2023-12-31"],
  );
  await db.close();
});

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
  const db = await database();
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

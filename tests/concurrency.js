import assert from "node:assert/strict";
import { database, rpc, project, uid } from "./db.js";
import { createRequire } from "node:module";
import { userInfo } from "node:os";
// Somente cluster descartável em socket privado, criado para este teste.
const host = "/tmp/com-pg";
const { Client } = createRequire(host + "/package.json")("pg");
const clients = Array.from(
  { length: 10 },
  () => new Client({ host, database: "postgres", user: userInfo().username }),
);
try {
  await Promise.all(clients.map((c) => c.connect()));
  const admin = clients[0];
  admin.exec = (sql) => admin.query(sql);
  await database(admin);
  await Promise.all(
    clients
      .slice(1)
      .map((c) =>
        c.query("set role authenticated;set app.actor='" + uid + "'"),
      ),
  );
  const token_id = crypto.randomUUID();
  const same = await Promise.all(
    clients.map((c) => rpc(c, { token_id, data: project })),
  );
  assert.equal(new Set(same.map((s) => s.id)).size, 1);
  const separate = await Promise.all(
    clients.map((c) =>
      rpc(c, { token_id: crypto.randomUUID(), data: project }),
    ),
  );
  assert.equal(new Set(separate.map((s) => s.code)).size, 10);
  const edits = await Promise.allSettled(
    clients.map((c) =>
      rpc(c, {
        token_id: crypto.randomUUID(),
        data: { ...project, id: same[0].id, version: 1 },
      }),
    ),
  );
  assert.equal(edits.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal((await rpc(admin)).rows.length, 11);
  console.log(
    "10 conexões · 1 venda por chave · 10 códigos distintos · 1 edição aceita",
  );
} finally {
  await Promise.all(clients.map((c) => c.end()));
}

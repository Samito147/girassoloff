import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
export const uid = "11111111-1111-4111-8111-111111111111",
  other = uid.replace("1", "2"),
  blocked = uid.replace("1", "3");
export async function database(db = new PGlite(), legacy = false) {
  await db.exec(`create role authenticated;create role anon;create schema auth;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql as $$select current_setting('app.actor')::uuid$$;
 grant usage on schema auth to authenticated;
 insert into auth.users values ('${uid}'),('${other}'),('${blocked}');`);
  await db.exec(
    await readFile("supabase/migrations/20260601000000_com.sql", "utf8"),
  );
  await db.exec(
    await readFile(
      "supabase/migrations/20260602000000_optional_project.sql",
      "utf8",
    ),
  );
  await db.exec(`insert into profiles(id,name,active) values('${uid}','Samuel Martins',true),('${other}','Ana',true),('${blocked}','Inativo',false);
 set role authenticated;set app.actor='${uid}'`);
  if (!legacy) await upgrade(db);
  return db;
}
export async function rpc(db, { token_id, data, lookup_only = false } = {}) {
  const result = token_id
    ? await db.query("select save_sale($1,$2,$3) as value", [
        token_id,
        JSON.stringify(data),
        lookup_only,
      ])
    : await db.query("select snapshot() as value");
  return result.rows[0].value;
}
export const product = (name, cost, price, qty = "1") => ({
  kind: "P",
  name,
  cost: String(cost),
  price: String(price),
  qty,
});
export const service = (c, p) => ({
  ...product("Marcos Silva", c, p),
  kind: "S",
});
export const project = {
  client: "João Almeida",
  category: "Projeto",

  items: [product("Inversor 6 kW", 2300, 3200), service(600, 1200)],
};
export async function fixtures(db) {
  for (let i = 1; i <= 32; i++) {
    let items = [
      product("Painel " + i, 1200, i === 29 ? 1800 : 2400),
      service(i === 29 ? 200 : 300, 0),
    ];
    if (i === 30) items = [service(900, 1800)];
    if (i === 31) items = [product("Inversor 6 kW", 2300, 3200)];
    if (i === 32)
      items = [product("Módulos", 5200, 10000), service(3200, 2500)];
    const data = {
      client: "Cliente " + i,
      category: i === 31 ? "Produto" : i === 30 ? "Mão de obra" : "Projeto",
      items,
    };
    await rpc(db, { token_id: crypto.randomUUID(), data });
  }
  await db.exec(
    `reset role;update sales set created_at=created_at-(floor((32-code)*((now() at time zone 'America/Bahia')::date-date_trunc('month',now() at time zone 'America/Bahia')::date)/31.0)*interval '1 day') where code<=29;set role authenticated`,
  );
  await upgrade(db);
}

async function upgrade(db) {
  await db.exec("reset role");
  await db.exec(
    await readFile(
      "supabase/migrations/20260604000000_other_costs.sql",
      "utf8",
    ),
  );
  await db.exec(
    await readFile("supabase/migrations/20260605000000_sale_date.sql", "utf8"),
  );
  await db.exec("set role authenticated");
}

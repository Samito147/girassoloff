import { readFileSync, writeFileSync, readdirSync } from "node:fs";
const dir = "supabase/migrations/";
const sql = readdirSync(dir)
  .filter((n) => n.endsWith(".sql"))
  .sort()
  .map((n) =>
    readFileSync(dir + n, "utf8")
      .replace(/^begin;\s*/i, "")
      .replace(/commit;\s*$/i, ""),
  )
  .join("\n");
writeFileSync(
  "supabase/INSTALAR.sql",
  "-- Gerado por npm run sql para um banco novo. Executar uma vez no SQL Editor.\nbegin;\n" +
    sql +
    readFileSync("supabase/initial-profile.sql", "utf8") +
    "\ncommit;\n",
);

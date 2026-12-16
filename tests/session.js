import { chromium } from "playwright";
import { createServer } from "vite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
const dir = await mkdtemp(join(tmpdir(), "girassol-session-"));
const server = await createServer({
  mode: "test",
  server: { port: 5191, strictPort: true },
  define: {
    "import.meta.env.VITE_SUPABASE_URL": JSON.stringify("https://com.invalid"),
    "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(
      "sb_publishable_test",
    ),
  },
});
let context,
  logins = 0,
  needsName = true;
const user = { id: crypto.randomUUID(), email: "usuario@example.invalid" };
async function restart() {
  await context?.close();
  context = await chromium.launchPersistentContext(dir, {
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    headless: true,
  });
  const page = context.pages()[0];
  page.setDefaultTimeout(12000);
  await page.route("https://com.invalid/**", async (r) => {
    const req = r.request();
    const headers = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    };
    if (req.method() === "OPTIONS") return r.fulfill({ status: 204, headers });
    const endpoint = new URL(req.url()).pathname.split("/").pop();
    const reply = (json) => r.fulfill({ headers, json });
    if (endpoint === "token") {
      logins++;
      return reply({
        user,
        expires_in: 3600,
        access_token: crypto.randomUUID(),
        refresh_token: crypto.randomUUID(),
        token_type: "bearer",
      });
    }
    if (endpoint === "profiles")
      return reply({
        id: user.id,
        name: needsName ? "Usuario" : "Nome Completo",
        needs_name: needsName,
      });
    if (endpoint === "complete_name") {
      assert.equal(req.postDataJSON().full_name, "Nome Completo");
      needsName = false;
      return reply(null);
    }
    if (endpoint === "snapshot")
      return reply({ rows: [], today: "2026-01-01" });
    if (endpoint === "logout") return reply({});
    return r.abort();
  });
  await page.goto("http://localhost:5191");
  return page;
}
try {
  await server.listen();
  let page = await restart();
  await page.fill("[name=email]", user.email);
  await page.fill("[name=password]", crypto.randomUUID());
  await page.click(".primary");
  await page.fill("[name=fullName]", "Nome Completo");
  await page.click(".primary");
  await page.waitForSelector("#period");
  page = await restart();
  await page.waitForSelector("#period");
  assert.equal(logins, 1);
  await page.click("#avatar");
  await page.getByText("Nome Completo", { exact: true }).waitFor();
  await page.click("dialog .primary");
  await page.waitForSelector("[name=email]");
  page = await restart();
  await page.waitForSelector("[name=email]");
  assert.equal(await page.locator("#period").count(), 0);
  console.log("Sessão restaurada após reinício e encerrada após Sair.");
} finally {
  await context?.close();
  await server.close();
  await rm(dir, { recursive: true, force: true });
}

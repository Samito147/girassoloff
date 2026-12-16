import { X509Certificate } from "node:crypto";
// Teste de integração no Linux com confiança TLS isolada do navegador pessoal.
import { chromium } from "playwright";
import { request } from "node:https";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir, networkInterfaces } from "node:os";
import { once } from "node:events";
import assert from "node:assert/strict";
import { certificates } from "../server/certificates.js";
import { port, privateHost } from "../server/addresses.js";
import { lanServer } from "../server/network.js";
import { database, rpc, uid } from "./db.js";
import { build } from "vite";
const ip = Object.values(networkInterfaces())
  .flat()
  .find((i) => privateHost(i.address))?.address;
assert(ip);
const dir = mkdtempSync(join(tmpdir(), "girassol-https-"));
const db = await database();
let server, browser;
try {
  const dist = join(dir, "dist");
  await build({
    configFile: false,
    logLevel: "error",
    build: { outDir: dist },
    define: {
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(
        "https://teste.supabase.co",
      ),
      "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(
        "sb_publishable_test",
      ),
    },
  });
  const { tls, caPath, fingerprint } = certificates(ip, dir);
  assert.equal(certificates(ip, dir).fingerprint, fingerprint);
  assert.equal(certificates("192.168.0.100", dir).tls.cert.length > 0, true);
  let registered = false;
  const mock = () => ({
    auth: {
      admin: {
        createUser: async (data) => {
          registered =
            data.user_metadata.full_name === "Teste Empresa" &&
            data.email_confirm === true;
          return { data: { user: { id: uid } } };
        },
      },
    },
  });
  server = lanServer(
    {
      ip,
      tls,
      dist,
      env: { SUPABASE_SECRET_KEY: "sb_secret_" + crypto.randomUUID() },
    },
    mock,
  );
  server.listen(port, ip);
  await once(server, "listening");
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  const page = await browser.newPage();
  page.setDefaultTimeout(10000);
  await page.route("https://teste.supabase.co/**", async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname.split("/").pop();
    const headers = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    };
    if (req.method() === "OPTIONS")
      return route.fulfill({ headers, status: 204 });
    const reply = (json) => route.fulfill({ headers, json });
    if (path === "token")
      return reply({
        user: { id: uid },
        token_type: "bearer",
        expires_in: 3600,
        refresh_token: crypto.randomUUID(),
        access_token: crypto.randomUUID(),
      });
    if (path === "profiles") return reply({ id: uid, name: "Teste Empresa" });
    if (path === "snapshot") return reply(await rpc(db));
    if (path === "save_sale") return reply(await rpc(db, req.postDataJSON()));
    return route.abort();
  });
  const base = "https://" + ip + ":" + port;
  // O proxy do Chromium na nuvem não roteia IPs locais. Só para esta origem
  // de teste, Node transporta as requisições e valida TLS com a CA temporária.
  const ca = new X509Certificate(readFileSync(caPath)).toString();
  await page.route(base + "/**", async (route) => {
    const r = route.request();
    const response = await new Promise((resolve, reject) => {
      const req = request(
        r.url(),
        {
          method: r.method(),
          headers: r.headers(),
          ca,
          rejectUnauthorized: true,
          agent: false,
        },
        (res) => {
          assert(res.socket.authorized);
          const parts = [];
          res.on("data", (chunk) => parts.push(chunk));
          res.on("end", () =>
            resolve({
              status: res.statusCode,
              headers: res.headers,
              body: Buffer.concat(parts),
            }),
          );
        },
      );
      req.on("error", reject);
      req.end(r.postDataBuffer());
    });
    await route.fulfill(response);
  });
  await page.goto(base);
  assert(
    await page.evaluate(
      () => window.isSecureContext && !!crypto.subtle && !!crypto.randomUUID,
    ),
  );
  for (const path of ["/.env.local", "/server/register.js", "/server.key"])
    assert.equal(
      await page.evaluate(async (path) => (await fetch(path)).status, path),
      404,
    );
  await page.click(".auth-switch");
  await page.fill("[name=fullName]", "Teste Empresa");
  await page.fill("[name=email]", "teste@example.invalid");
  const password = crypto.randomUUID();
  await page.fill("[name=password]", password);
  await page.fill("[name=repeat]", password);
  await page.click("#login .primary");
  await page.waitForSelector("[autocomplete=current-password]");
  assert(registered);
  await page.fill("[name=password]", password);
  await page.click("#login .primary");
  await page.click("#new");
  await page.click("[data-category=Produto]");
  await page.fill("[name=client]", "Teste local");
  for (const [i, v] of ["Produto A", "2", "100", "200"].entries())
    await page.locator("#items input").nth(i).fill(v);
  await page.click("#sale .primary");
  await page.waitForSelector(".record");
  await page.reload();
  await page.waitForSelector(".record");
  assert.equal((await rpc(db)).rows[0].revenue, 40000);
  console.log(
    "HTTPS validado com certificado confiável, cadastro, login, venda e sessão em IP privado.",
  );
} finally {
  await browser?.close();
  server?.close();
  await db.close();
  rmSync(dir, { recursive: true, force: true });
}

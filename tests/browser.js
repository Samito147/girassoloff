import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { database, fixtures, rpc, uid } from "./db.js";
const db = await database(undefined, true);
const dir = "docs/evidencias/";
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
});
const page = await browser.newPage({ acceptDownloads: true });
const errors = [];
page.on("pageerror", (e) => {
  errors.push(e.message);
  console.error(e.message);
});
page.on("console", (m) => {
  if (m.type() === "error") console.log(m.text().slice(0, 160));
});
page.setDefaultTimeout(10000);
const size = (width) => page.setViewportSize({ width, height: 900 });
const click = (s) => page.locator(s).first().click();
async function capture(name) {
  await page.evaluate(() => document.fonts.ready);
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    name,
  );
  await page.screenshot({ path: dir + name + ".png", fullPage: true });
}
let server;
async function open(mode) {
  await server?.close();
  server = await createServer({
    mode,
    server: { port: 5188, strictPort: true },
    define:
      mode === "test"
        ? {
            "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(
              "https://com.invalid",
            ),
            "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(
              "sb_publishable_test",
            ),
          }
        : undefined,
  });
  await server.listen();
  await page.goto("http://localhost:5188/");
  await page.waitForSelector("#login");
}
try {
  await open("test");
  await size(1440);
  await capture("login-desktop");
  await size(390);
  await capture("login-mobile");
  await click(".auth-switch");
  await capture("cadastro-mobile");
  await size(1440);
  await capture("cadastro-desktop");
  await page.fill("[name=fullName]", "Maria Silva");
  await page.fill("[name=email]", "teste@example.invalid");
  const password = crypto.randomUUID();
  await page.fill("[name=password]", password);
  await page.fill("[name=repeat]", crypto.randomUUID());
  await click("#login .primary");
  await page
    .locator("output")
    .filter({ hasText: "As senhas não coincidem" })
    .waitFor();
  await page.route("**/api/register", async (r) => {
    const data = r.request().postDataJSON();
    assert.equal(data.name, "Maria Silva");
    assert.equal(data.repeat, undefined);
    return r.fulfill({ status: 201, json: { message: "ok" } });
  });
  await page.fill("[name=repeat]", password);
  await click("#login .primary");
  await page.getByText("Entrar", { exact: true }).waitFor();
  assert.equal(await page.inputValue("[name=email]"), "teste@example.invalid");
  assert.equal(await page.inputValue("[name=password]"), "");
  // Exercita o SDK real com transporte fictício, sem contas nem destinos externos.
  const id = uid;
  let failures = 0;
  let accepted = false;
  await page.route("https://com.invalid/**", async (route) => {
    const url = new URL(route.request().url());
    const headers = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    };
    if (route.request().method() === "OPTIONS")
      return route.fulfill({ headers, status: 204 });
    const reply = (json, status = 200) =>
      route.fulfill({ json, headers, status });
    if (url.pathname.endsWith("/token")) {
      if (!accepted)
        return reply(
          {
            error_code: "invalid_credentials",
            message: "Invalid login credentials",
          },
          400,
        );
      return reply({
        access_token: crypto.randomUUID(),
        refresh_token: crypto.randomUUID(),
        expires_in: 3600,
        token_type: "bearer",
        user: { id, email: "teste@example.invalid" },
      });
    }
    if (url.pathname.endsWith("/profiles"))
      return reply({ id, name: "Samuel Martins", admin: false });
    if (url.pathname.endsWith("/snapshot")) return reply(await rpc(db));
    if (url.pathname.endsWith("/save_sale")) {
      if (failures > 0) {
        failures--;
        return reply({ message: "Offline" }, 400);
      }
      return reply(await rpc(db, route.request().postDataJSON()));
    }
    if (url.pathname.endsWith("/logout")) return reply({});
    return reply({}, 404);
  });
  await page.fill("input[type=email]", "teste@example.invalid");
  await page.fill("input[type=password]", crypto.randomUUID());
  await click(".password-box button");
  assert.equal(
    await page.locator("[name=password]").getAttribute("type"),
    "text",
  );
  await click(".password-box button");
  assert.equal(
    await page.locator("[name=password]").getAttribute("type"),
    "password",
  );
  await click("#login .primary");
  await page
    .locator("#login [role=alert]")
    .filter({ hasText: /E-mail ou senha incorretos/ })
    .waitFor();
  accepted = true;
  await click("#login .primary");
  await page.waitForSelector("#period");
  await page.getByText("Nenhuma venda neste período.").waitFor();
  await page.locator("output").filter({ hasText: "Login realizado" }).waitFor();
  await page.reload();
  await page.waitForSelector("#period");
  await size(1440);
  await page.waitForSelector("output:empty", { state: "attached" });
  await capture("painel-zerado");
  await click("#avatar");
  await click("dialog .primary");
  await page.getByText(/Sessão encerrada/).waitFor();
  // Sessão expirada e renovação recusada pelo transporte isolado.
  await page.fill("input[type=email]", "teste@example.invalid");
  await page.fill("input[type=password]", crypto.randomUUID());
  await click("#login .primary");
  await page.waitForSelector("#period");
  await page.evaluate(() => {
    const k = Object.keys(localStorage).find((k) => k.endsWith("auth-token"));
    const session = JSON.parse(localStorage[k]);
    session.expires_at = 1;
    localStorage[k] = JSON.stringify(session);
  });
  accepted = false;
  await page.reload();
  await page.waitForSelector("#login");
  assert.equal(await page.locator("#period").count(), 0);
  await fixtures(db);
  accepted = true;
  await page.fill("input[type=email]", "teste@example.invalid");
  await page.fill("input[type=password]", crypto.randomUUID());
  await click("#login .primary");
  await page.waitForSelector(".record");
  assert.equal(await page.locator(".record").count(), 32);
  await page.waitForSelector("output:empty", { state: "attached" });
  assert.match(
    await page.locator(".author").first().innerText(),
    /Samuel Martins/,
  );
  for (const width of [360, 390, 768, 1024, 1440, 1920]) {
    await size(width);
    await capture("dashboard-" + width);
    await click("[data-tab]:last-child");
    await page.waitForSelector(".loading .petals");
    if (width === 1440) {
      const animations = await page
        .locator(".loading")
        .evaluate((el) =>
          el.getAnimations({ subtree: true }).map((a) => a.animationName),
        );
      assert(animations.includes("orbit") && animations.includes("breathe"));
      await capture("loading");
    }
    await page.waitForSelector("#sale");
    assert.equal(await page.locator("[name=project]").count(), 0);
    await capture("projeto-" + width);
    await click("[data-tab]");
    await page.waitForSelector(".record");
  }
  await size(390);
  await click(".record");
  await capture("consulta");
  await click(".close");
  for (const type of ["Executivo", "Analítico", "Vazio", "Filtrado"]) {
    await click("#report");
    if (type === "Analítico") await page.selectOption("#type", type);
    if (type === "Filtrado") {
      await page.selectOption("#category", "Produto");
      await page.selectOption("#person", "Samuel Martins");
    }
    if (type === "Vazio") await page.selectOption("#range", "Mês anterior");
    const download = page.waitForEvent("download");
    await click("dialog .primary");
    const path = dir + type;
    await (await download).saveAs(path + ".pdf");
    await page.locator("output").filter({ hasText: "PDF gerado" }).waitFor();
    const text = execFileSync("pdftotext", [
      "-layout",
      path + ".pdf",
      "-",
    ]).toString();
    assert(text.includes("Samuel Martins"));
    if (type === "Vazio") assert(text.includes("Nenhuma venda"));
    else if (type === "Filtrado")
      assert(text.includes("3.200,00") && !text.includes("86.500,00"));
    else assert(text.includes("86.500,00") && text.includes("36,42%"));
    if (type === "Analítico") {
      assert(
        text.includes("#0001") &&
          text.includes("#0032") &&
          text.includes("Mão de obra"),
      );
      assert(text.split("\f").length > 3);
    }
    execFileSync("pdftoppm", [
      "-singlefile",
      "-scale-to",
      "1000",
      "-png",
      path + ".pdf",
      path,
    ]);
  }
  await page.waitForSelector("output:empty", { state: "attached" });
  await page.selectOption("#period", "Mês anterior");
  await page.getByText("Nenhuma venda neste período.").waitFor();
  await page.selectOption("#period", "Últimos 7 dias");
  await click("#new");
  await click("#sale .primary");
  assert.equal(
    await page.locator("#sale").evaluate((f) => f.checkValidity()),
    false,
  );
  const fill = (s, v) => page.locator(s).first().fill(v);
  assert.equal(await page.inputValue("[name=day]"), (await rpc(db)).today);
  await fill("[name=client]", "João Almeida");

  for (const [j, v] of [
    "Inversor 6 kW",
    "1",
    "2300",
    "3200",
    "Marcos Silva",
    "600",
    "1200",
  ].entries())
    await page.locator("section input").nth(j).fill(v);
  await page.getByText("34,09%").waitFor();
  assert.equal(await page.locator("[data-category]").count(), 2);
  for (const [name, cost] of [
    ["Gasolina", "120,50"],
    ["Hospedagem", "79,50"],
  ]) {
    await click("#add-cost");
    await page.locator("#expenses [name=name]").last().fill(name);
    await page.locator("#expenses [name=cost]").last().fill(cost);
  }
  await click("#add-cost");
  await page.locator("#expenses .remove").last().click();
  await page.getByText("29,55%").waitFor();
  await capture("projeto");
  await click("#add");
  await click("#items .remove");
  for (const [category, name, value] of [
    ["Produto", "produto", "3.200,00"],

    ["Projeto", "completo", "4.400,00"],
  ]) {
    await click('[data-category="' + category + '"]');
    assert((await page.locator(".summary").innerText()).includes(value));
    assert.equal(
      await page.locator("#extras").isVisible(),
      category === "Projeto",
    );
    assert.equal(
      (await page.locator(".summary").innerText()).includes("29,55%"),
      category === "Projeto",
    );
    await capture(name);
  }
  await fill("[name=client]", "<img src=x onerror=alert(1)>");
  failures = 2;
  await click("#sale .primary");
  await page.getByText(/Gravação não confirmada/).waitFor();
  await page.waitForSelector("output[data-kind=error]:not(:empty)");
  assert.equal(
    await page.inputValue("[name=client]"),
    "<img src=x onerror=alert(1)>",
  );
  await page.locator("#sale").evaluate((f) => {
    f.requestSubmit();
    f.requestSubmit();
  });
  await page.waitForSelector(".record");
  assert.equal(await page.locator(".record").count(), 33);
  await page.waitForSelector("output[data-kind=success]:not(:empty)");
  await click(".record");
  assert.equal(await page.locator("dialog img").count(), 0);
  assert.match(await page.locator("dialog").innerText(), /Gasolina/);
  await click("#edit");
  await page.waitForSelector("#expenses section");
  assert.equal(await page.locator("#expenses section").count(), 2);
  await fill("[name=client]", "Correção");
  await click("#sale .primary");
  await page.locator(".record").first().waitFor();
  assert.match(await page.locator(".record").first().innerText(), /Correção/);
  assert.match(
    await page.locator(".grid article").nth(3).innerText(),
    /200,00/,
  );
  await click("#report");
  await page.selectOption("#type", "Analítico");
  const file = page.waitForEvent("download");
  await click("dialog .primary");
  const pdfText = execFileSync("pdftotext", [
    await (await file).path(),
    "-",
  ]).toString();
  for (const word of ["Gasolina", "Hospedagem", "Outros custos", "29,55%"])
    assert(pdfText.includes(word), word);
  await click(".record");
  await click("#edit");
  await fill("[name=day]", "2020-02-29");
  await click("#sale .primary");
  await page.waitForSelector(".record");
  assert.equal(await page.inputValue("#period"), "02/2020");
  assert.equal(await page.locator(".record").count(), 1);
  assert.match(await page.locator(".record").innerText(), /29\/02\/2020/);
  await click("#report");
  assert.equal(await page.inputValue("#range"), "02/2020");
  await page.selectOption("#type", "Analítico");
  const retro = page.waitForEvent("download");
  await click("dialog .primary");
  const report = execFileSync("pdftotext", [
    await (await retro).path(),
    "-",
  ]).toString();
  assert(
    report.includes("29/02/2020") &&
      report.includes("4.400,00") &&
      !report.includes("#0032"),
  );
  await page.selectOption("#period", "Este mês");
  assert.equal(await page.locator(".record").count(), 32);
  await click("#avatar");
  await click("dialog .primary");
  await page.waitForSelector("#login");
  assert.deepEqual(errors, []);
  console.log("Navegação, vendas, correção, larguras e PDFs OK");
} finally {
  await db.close();
  await browser.close();
  await server?.close();
}

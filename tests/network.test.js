import test from "node:test";
import assert from "node:assert/strict";
import { sameNetwork, privateHost } from "../server/addresses.js";
import { loginError } from "../src/identity.js";
import { registrationHandler } from "../server/register.js";
test("A rede privada usa o IP real da conexão, HTTPS e a porta da empresa", async () => {
  const lan = "192.168.0.100";
  assert(privateHost(lan));
  assert(!privateHost("172.32.1.1"));
  assert(!sameNetwork(lan, "192.168.1.2"));
  assert(sameNetwork(lan, "192.168.0.12"));
  const host = lan + ":5175",
    origin = "https://" + host;
  const send = async (ip, from = origin, encrypted = true, list = "") => {
    let code;
    const handler = registrationHandler({ lan, GIRASSOL_CADASTRO_IPS: list });
    await handler(
      {
        method: "POST",
        headers: {
          host,
          origin: from,
          "content-type": "application/json",
          "x-forwarded-for": "192.168.0.12",
        },
        socket: { remoteAddress: ip, encrypted },
      },
      {
        writeHead(status) {
          code = status;
        },
        end() {},
      },
    );
    return code;
  };
  assert.equal(await send("192.168.1.2"), 403);
  assert.equal(await send("192.168.0.12", origin, false), 403);
  assert.equal(await send("192.168.0.12", "https://externo.invalid"), 403);
  assert.equal(await send("192.168.0.12", origin, true, "192.168.0.13"), 403);
  assert.equal(await send("192.168.0.12"), 503); // Sem chave administrativa
});
test("Login diferencia credenciais, internet, limite e indisponibilidade", () => {
  assert.match(
    loginError({ code: "invalid_credentials", status: 400 }),
    /senha incorretos/,
  );
  assert.match(loginError({ network: true }), /internet/);
  assert.match(loginError({ status: 429 }), /tentativas/);
  assert.match(loginError({ status: 503 }), /temporariamente/);
});

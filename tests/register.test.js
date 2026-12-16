import test from "node:test";
import assert from "node:assert/strict";
import { registrationHandler } from "../server/register.js";
test("Somente o servidor local cadastra, sem aceitar privilégios do cliente", async () => {
  const body = {
    name: " Ana   Souza ",
    password: crypto.randomUUID(),
    email: "ana@example.invalid",
    admin: true,
  };
  let created;
  const handler = registrationHandler(
    { local: true, SUPABASE_SECRET_KEY: "sb_secret_" + crypto.randomUUID() },
    () => ({
      auth: {
        admin: {
          createUser: async (data) => {
            created = data;
            return { data: { user: { id: crypto.randomUUID() } } };
          },
        },
      },
    }),
  );
  async function request(origin, payload) {
    let code;
    await handler(
      {
        method: "POST",
        socket: { remoteAddress: "127.0.0.1" },
        headers: {
          origin,
          host: "localhost:5173",
          "content-type": "application/json",
        },
        body: payload,
      },
      {
        writeHead(status) {
          code = status;
        },
        end(output) {
          assert(!output.includes(body.password));
        },
      },
    );
    return code;
  }
  const local = "http://localhost:5173";
  assert.equal(await request("https://externo.invalid", body), 403);
  assert.equal(
    await request(local, { ...body, name: "login@example.invalid" }),
    400,
  );
  assert.equal(created, undefined);
  assert.equal(await request(local, body), 201);
  assert.deepEqual(created.app_metadata, { girassol_member: true });
  assert.deepEqual(created.user_metadata, { full_name: "Ana Souza" });
  assert.equal(created.email_confirm, true);
  assert.equal(created.admin, undefined);
});

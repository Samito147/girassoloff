import { sameNetwork, port } from "./addresses.js";
import { createClient } from "@supabase/supabase-js";
import { normalizeName, validateRegistration } from "../src/identity.js";

// O servidor só aceita cadastros locais ou do endereço privado configurado.
// No ambiente hospedado, a proteção de acesso deve cobrir também /api/register.
export function registrationHandler(config, create = createClient) {
  const { SUPABASE_SECRET_KEY: key, GIRASSOL_PRIVATE_ORIGIN: origin } = config;
  const url =
    config.VITE_SUPABASE_URL || "https://ljrmaujdwgzxwmkoaeoj.supabase.co";
  return async (req, res) => {
    const reply = (status, message) => {
      res.writeHead(status, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify({ message }));
    };
    if (req.method !== "POST") return reply(405, "Método inválido.");
    const host = req.headers.host;
    const local =
      config.local &&
      ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(
        req.socket.remoteAddress,
      ) &&
      /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
    const privateSite =
      origin && origin === "https://" + host && !config.local && !config.lan;
    const allowed = config.GIRASSOL_CADASTRO_IPS?.split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const lan =
      config.lan &&
      req.socket.encrypted &&
      host === config.lan + ":" + port &&
      req.headers.origin === "https://" + host &&
      sameNetwork(config.lan, req.socket.remoteAddress) &&
      (!allowed?.length ||
        allowed.includes(req.socket.remoteAddress) ||
        req.socket.remoteAddress === config.lan);
    if (!(
      lan ||
      (local && req.headers.origin === "http://" + host) ||
      (privateSite && req.headers.origin === origin)
    ))
      return reply(403, "Use o endereço privado da empresa para cadastrar.");
    if (!/^application\/json(;|$)/i.test(req.headers["content-type"] || ""))
      return reply(415, "Formato inválido.");
    if (!key?.startsWith("sb_secret_"))
      return reply(
        503,
        "Cadastro indisponível. Configure a chave interna no servidor.",
      );
    let input;
    try {
      if (req.body !== undefined) input = req.body;
      else {
        let raw = "";
        req.setEncoding("utf8");
        for await (const chunk of req) {
          raw += chunk;
          if (raw.length > 4096) throw Error();
        }
        input = JSON.parse(raw);
      }
      if (
        !input ||
        typeof input !== "object" ||
        JSON.stringify(input).length > 4096
      )
        throw Error();
    } catch {
      return reply(400, "Dados inválidos.");
    }
    const issue = validateRegistration(input);
    if (issue) return reply(400, issue);
    try {
      const admin = create(url, key, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      });
      const { data, error } = await admin.auth.admin.createUser({
        email: input.email.trim(),
        password: input.password,
        email_confirm: true,
        user_metadata: { full_name: normalizeName(input.name) },
        app_metadata: { girassol_member: true },
      });
      if (error || !data?.user?.id)
        return reply(
          422,
          "Não foi possível cadastrar. Confira o e-mail e a senha ou tente entrar.",
        );
      return reply(201, "Cadastro concluído.");
    } catch {
      return reply(502, "Serviço de cadastro indisponível.");
    }
  };
}

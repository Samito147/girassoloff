import { sameNetwork, port } from "./addresses.js";
import { createServer } from "node:https";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { registrationHandler } from "./register.js";

export function lanServer({ ip, tls, dist, env }, create) {
  const host = ip + ":" + port;
  const register = registrationHandler({ ...env, lan: ip }, create);
  const files = new Map([
    ["/", [readFileSync(join(dist, "index.html")), "text/html; charset=utf-8"]],
  ]);
  const types = {
    js: "text/javascript; charset=utf-8",
    css: "text/css; charset=utf-8",
    woff2: "font/woff2",
    svg: "image/svg+xml",
  };
  for (const file of readdirSync(join(dist, "assets"))) {
    const type = types[file.split(".").pop()];
    if (type)
      files.set("/assets/" + file, [
        readFileSync(join(dist, "assets", file)),
        type,
      ]);
  }
  const attempts = new Map();
  return createServer({ ...tls, minVersion: "TLSv1.2" }, (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; connect-src 'self' https://*.supabase.co; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
    );
    const peer = req.socket.remoteAddress;
    if (req.headers.host !== host || !sameNetwork(ip, peer))
      return res.writeHead(403).end();
    const path = req.url.split("?")[0];
    if (path === "/api/register") {
      if (req.method === "POST" && req.headers.origin === "https://" + host) {
        const now = Date.now();
        let rate = attempts.get(peer);
        if (!rate || rate.until <= now) {
          rate = { until: now + 60000, count: 0 };
          attempts.set(peer, rate);
        }
        if (++rate.count > 5)
          return res.writeHead(429, { "Content-Type": "application/json" }).end(
            JSON.stringify({
              message: "Aguarde um minuto para cadastrar novamente.",
            }),
          );
      }
      return register(req, res);
    }
    if (!["GET", "HEAD"].includes(req.method)) return res.writeHead(405).end();
    const resource = files.get(path);
    if (!resource) return res.writeHead(404).end();
    res.writeHead(200, { "Content-Type": resource[1] }).end(resource[0]);
  });
}

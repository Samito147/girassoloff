import { defineConfig } from "vite";
export default defineConfig(({ mode, command }) => ({
  plugins:
    mode === "demo" && command === "serve"
      ? [
          {
            name: "isolated-demo",
            async configureServer(server) {
              const { database, rpc, fixtures } = await import("./tests/db.js");
              const db = await database();
              await fixtures(db);
              server.httpServer?.on("close", () => db.close());
              server.middlewares.use("/__demo", async (req, res) => {
                try {
                  if (
                    req.method !== "POST" ||
                    req.headers["content-type"] !== "application/json"
                  )
                    throw Error();
                  let body = "";
                  for await (const chunk of req) {
                    body += chunk;
                    if (body.length > 200000) throw Error();
                  }
                  res.end(JSON.stringify(await rpc(db, JSON.parse(body))));
                } catch {
                  res.statusCode = 400;
                  res.end("{}");
                }
              });
            },
          },
        ]
      : [],
}));

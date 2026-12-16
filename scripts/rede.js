import { loadEnv } from "vite";
import { join } from "node:path";
import { homedir } from "node:os";
import { checkInterface, port } from "../server/addresses.js";
import { certificates } from "../server/certificates.js";
import { lanServer } from "../server/network.js";
const env = loadEnv("production", process.cwd(), [
  "SUPABASE_SECRET_KEY",
  "VITE_SUPABASE_URL",
  "GIRASSOL_IP",
  "GIRASSOL_CADASTRO_IPS",
]);
const ip = env.GIRASSOL_IP || "192.168.0.100";
checkInterface(ip);
const { tls, caPath, expires, fingerprint } = certificates(
  ip,
  join(homedir(), ".girassol-tls"),
);
const server = lanServer({ ip, tls, dist: "dist", env });
server.on("error", (err) => {
  console.error(
    err.code === "EADDRINUSE"
      ? "Porta 5175 em uso. Encerre o servidor anterior."
      : err.message,
  );
  process.exitCode = 1;
});
server.listen(port, ip, () => {
  console.log("Girassol Energia Solar · https://" + ip + ":" + port);
  console.log("Instale somente este certificado público em cada PC:", caPath);
  console.log(
    "Impressão digital SHA-256:",
    fingerprint,
    "\nValidade do servidor:",
    expires,
  );
  if (!env.SUPABASE_SECRET_KEY?.startsWith("sb_secret_"))
    console.warn(
      "Cadastro desativado. Configure SUPABASE_SECRET_KEY no servidor.",
    );
  else if (!env.GIRASSOL_CADASTRO_IPS)
    console.warn(
      "Cadastro liberado na sub-rede /24. Restrinja com GIRASSOL_CADASTRO_IPS se a rede for compartilhada.",
    );
});

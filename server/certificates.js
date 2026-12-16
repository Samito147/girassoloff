import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  existsSync,
  mkdtempSync,
  renameSync,
  rmSync,
  unlinkSync,
} from "node:fs";
import { join } from "node:path";
import { X509Certificate } from "node:crypto";
import { privateHost } from "./addresses.js";

// O Git para Windows inclui OpenSSL. As chaves ficam fora do checkout e do OneDrive.
export function certificates(ip, base) {
  if (!privateHost(ip)) throw Error("Informe um IPv4 privado válido.");
  mkdirSync(base, { recursive: true, mode: 0o700 });
  const dir = join(base, ip);
  if (!existsSync(dir)) {
    const tmp = mkdtempSync(join(base, "emitir-"));
    try {
      const gitSsl = join(
        process.env.ProgramFiles || "C:\\Program Files",
        "Git",
        "usr",
        "bin",
        "openssl.exe",
      );
      const bin =
        process.platform === "win32" && existsSync(gitSsl) ? gitSsl : "openssl";
      writeFileSync(
        join(tmp, "openssl.cnf"),
        "[req]\ndistinguished_name=dn\n[dn]\n",
      );
      const ssl = (...args) =>
        execFileSync(bin, args, { cwd: tmp, stdio: "pipe", windowsHide: true });
      ssl(
        "req",
        "-config",
        "openssl.cnf",
        "-new",
        "-x509",
        "-newkey",
        "rsa:3072",
        "-nodes",
        "-sha256",
        "-days",
        "365",
        "-subj",
        "/CN=Girassol LAN " + ip,
        "-keyout",
        "issuer.key",
        "-out",
        "Girassol.crt",
        "-addext",
        "basicConstraints=critical,CA:TRUE,pathlen:0",
        "-addext",
        "keyUsage=critical,keyCertSign,cRLSign",
      );
      ssl(
        "req",
        "-config",
        "openssl.cnf",
        "-new",
        "-newkey",
        "rsa:2048",
        "-nodes",
        "-subj",
        "/CN=" + ip,
        "-keyout",
        "server.key",
        "-out",
        "server.csr",
      );
      writeFileSync(
        join(tmp, "extensions"),
        "basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\nsubjectAltName=IP:" +
          ip +
          "\n",
      );
      ssl(
        "x509",
        "-req",
        "-in",
        "server.csr",
        "-CA",
        "Girassol.crt",
        "-CAkey",
        "issuer.key",
        "-CAcreateserial",
        "-sha256",
        "-days",
        "364",
        "-extfile",
        "extensions",
        "-out",
        "server.crt",
      );
      const root = join(tmp, "Girassol.crt");
      writeFileSync(root, new X509Certificate(readFileSync(root)).raw);
      for (const file of [
        "openssl.cnf",
        "issuer.key",
        "extensions",
        "server.csr",
        "Girassol.srl",
      ])
        if (existsSync(join(tmp, file))) unlinkSync(join(tmp, file));
      renameSync(tmp, dir);
    } finally {
      if (existsSync(tmp)) rmSync(tmp, { recursive: true, force: true });
    }
  }
  const caPath = join(dir, "Girassol.crt");
  const ca = new X509Certificate(readFileSync(caPath));
  const cert = readFileSync(join(dir, "server.crt"));
  const leaf = new X509Certificate(cert);
  if (
    !leaf.checkIP(ip) ||
    !leaf.verify(ca.publicKey) ||
    Date.parse(leaf.validTo) <= Date.now()
  )
    throw Error("Certificado inválido ou vencido. Consulte docs/REDE.md.");
  return {
    tls: { cert, key: readFileSync(join(dir, "server.key")) },
    caPath,
    expires: leaf.validTo,
    fingerprint: ca.fingerprint256,
  };
}

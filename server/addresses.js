import { isIPv4 } from "node:net";
import { networkInterfaces } from "node:os";
export const port = 5175;
export function privateHost(ip) {
  return isIPv4(ip) && /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
}
export function checkInterface(ip) {
  if (
    !privateHost(ip) ||
    !Object.values(networkInterfaces())
      .flat()
      .some((i) => i.address === ip)
  )
    throw Error(
      "O computador não tem o endereço privado " +
        ip +
        ". Confira ipconfig e GIRASSOL_IP.",
    );
}
// Limite conservador de /24, sem aceitar endereços encaminhados por proxy.
export function sameNetwork(ip, peer) {
  return (
    privateHost(ip) &&
    isIPv4(peer) &&
    ip.slice(0, ip.lastIndexOf(".")) === peer.slice(0, peer.lastIndexOf("."))
  );
}

import { createClient } from "@supabase/supabase-js";
export const demo = import.meta.env.DEV && import.meta.env.MODE === "demo";
const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } =
  import.meta.env;
const client =
  !demo && url?.startsWith("https://") && key?.startsWith("sb_publishable_")
    ? createClient(url, key)
    : null;
export const configured = demo || !!client;
export function watch(onChange) {
  if (client)
    client.auth.onAuthStateChange((event, session) => {
      if (event !== "TOKEN_REFRESHED")
        setTimeout(() => onChange(session?.user.id), 0);
    });
  else onChange();
}
function unwrap({ error, data }) {
  if (error) {
    console.warn("API", error.code || error.status);
    throw Error("API");
  }
  return data;
}
export async function login(email, password) {
  unwrap(await client.auth.signInWithPassword({ email, password }));
}
export async function logout() {
  if (demo) location.reload();
  else unwrap(await client.auth.signOut({ scope: "local" }));
}
export async function profile(id) {
  if (demo) return { name: "Samuel Martins", id: "demo", admin: true };
  return unwrap(
    await client
      .from("profiles")
      .select("id,name,admin")
      .eq("id", id)
      .eq("active", true)
      .single(),
  );
}
async function call(args) {
  if (!demo)
    return unwrap(await client.rpc(args ? "save_sale" : "snapshot", args));
  const r = await fetch("/__demo", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(args || {}),
  });
  if (!r.ok) throw Error();
  return r.json();
}
export const snapshot = () => call();
// Guarda só o hash e a chave por usuário para reconciliar tentativas após recarga.
export async function save(user, data) {
  const digest = Array.from(
    new Uint8Array(
      await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(JSON.stringify(data)),
      ),
    ),
  ).join("-");
  const slot = "com:" + user.id + ":" + digest;
  const pending = localStorage.getItem(slot);
  const args = { data, token_id: pending || crypto.randomUUID() };
  localStorage.setItem(slot, args.token_id);
  const lookup = () => call({ ...args, lookup_only: true });
  let result = pending ? await lookup() : null;
  if (!result) {
    try {
      result = await call(args);
    } catch {
      result = await lookup();
    }
  }
  if (!result?.id) throw Error();
  localStorage.removeItem(slot);
  return result;
}

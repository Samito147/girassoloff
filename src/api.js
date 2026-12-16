import { createClient } from "@supabase/supabase-js";
// Configuração pública do cliente. Nunca use tokens administrativos aqui.
const url =
  import.meta.env.VITE_SUPABASE_URL ||
  "https://ljrmaujdwgzxwmkoaeoj.supabase.co";
const key =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  "sb_publishable__FWpoUJzNmyEFyUit6PpWA_u2jvV_y0";
const client =
  window.isSecureContext &&
  url?.startsWith("https://") &&
  key?.startsWith("sb_publishable_")
    ? createClient(url, key, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          storage: window.localStorage,
          detectSessionInUrl: false,
        },
      })
    : null;
export const configured = !!client;
export function watch(onChange) {
  if (client)
    client.auth.onAuthStateChange((event, session) => {
      if (event !== "TOKEN_REFRESHED")
        setTimeout(() => onChange(session?.user.id, event), 0);
    });
  else onChange();
}
function unwrap({ error, data }) {
  if (error) {
    console.warn("API", error.code || error.status);
    throw Object.assign(Error("API"), {
      code: error.code,
      status: error.status,
      network: error.name === "AuthRetryableFetchError" || error.status === 0,
    });
  }
  return data;
}
export async function login(email, password) {
  unwrap(await client.auth.signInWithPassword({ email, password }));
}
export async function logout() {
  unwrap(await client.auth.signOut({ scope: "local" }));
}
export async function profile(id) {
  return unwrap(
    await client
      .from("profiles")
      .select("*")
      .eq("id", id)
      .eq("active", true)
      .single(),
  );
}
async function call(args) {
  return unwrap(await client.rpc(args ? "save_sale" : "snapshot", args));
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

export async function register(name, email, password) {
  const response = await fetch("/api/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password }),
  });
  const result = await response.json();
  if (response.status !== 201)
    return result.message || "Cadastro indisponível.";
}
export async function completeName(full_name) {
  unwrap(await client.rpc("complete_name", { full_name }));
}

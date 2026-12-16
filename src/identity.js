export function normalizeName(value) {
  return typeof value === "string" ? value.trim().replace(/\s+/gu, " ") : "";
}
export function validName(value) {
  const name = normalizeName(value);
  return (
    name.length <= 80 &&
    name.split(" ").length >= 2 &&
    name.split(" ").every((part) => /\p{L}/u.test(part)) &&
    /^[\p{L}\p{M} .’'-]+$/u.test(name)
  );
}
export function validateRegistration({ name, email, password }) {
  if (!validName(name)) return "Informe nome e sobrenome.";
  if (
    typeof email !== "string" ||
    email.length > 254 ||
    !/^\S+@[^@\s]+\.[^@\s]+$/.test(email)
  )
    return "Confira o e-mail.";
  if (
    typeof password !== "string" ||
    password.length < 8 ||
    new TextEncoder().encode(password).length > 72
  )
    return "Use pelo menos 8 caracteres e até 72 bytes na senha.";
}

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
export function loginError(error) {
  if (error.code === "invalid_credentials")
    return "E-mail ou senha incorretos. Confira o teclado e a senha salva.";
  if (error.code === "email_not_confirmed")
    return "E-mail ainda não confirmado. Fale com o responsável.";
  if (error.code === "user_banned")
    return "Conta bloqueada. Fale com o responsável.";
  if (error.status === 429)
    return "Muitas tentativas. Aguarde e tente novamente.";
  if (error.status >= 500)
    return "Serviço de login temporariamente indisponível.";
  if (error.network || error instanceof TypeError)
    return "Falha de conexão com o Supabase. Verifique a internet deste computador.";
  if (error.status === 401 || error.status === 403)
    return "Acesso ao serviço de login recusado. Verifique a configuração com o responsável.";
  return "Não foi possível entrar. Tente novamente.";
}

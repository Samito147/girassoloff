import { logo } from "./brand";
import { $, esc, toast, icon, icons } from "./ui";
import * as api from "./api";
import {
  normalizeName,
  validName,
  validateRegistration,
  loginError,
} from "./identity";

function passwordField(name, label, signup) {
  return `<label for="field-${name}">${label}</label><div class="password-box"><input name="${name}" id="field-${name}" type="password" autocomplete="${signup ? "new-password" : "current-password"}" ${signup ? 'minlength="8" placeholder="Mínimo de 8 caracteres"' : ""} required><button type="button" aria-label="Mostrar senha" aria-controls="field-${name}" aria-pressed="false">${icon("eye")}</button></div>`;
}
const nameInput =
  '<label>Nome completo<input name="fullName" autocomplete="name" maxlength="80" required></label>';
function failure(form, message) {
  form.querySelector("[role=alert]").textContent = message;
  toast(message, "error");
}
export function authForm(message = "", signup = false, email = "") {
  $("main").innerHTML =
    `<form id="login" class="${signup ? "signup" : ""}">${logo}
 <h1>${signup ? "Criar conta" : "Área comercial"}</h1>
 <p>${signup ? "Preencha seus dados para acessar a área comercial." : "Acesse sua conta para continuar."}</p>
 ${signup ? nameInput : ""}
 <label>E-mail<input name="email" type="email" autocomplete="username" value="${esc(email)}" required></label>
 ${passwordField("password", "Senha", signup)}
 ${signup ? passwordField("repeat", "Repetir senha", true) : ""}
 <small id="caps" hidden>Caps Lock está ativado.</small>
 <p role="alert">${esc(message)}</p>
 <button class="primary" ${api.configured ? "" : "disabled"}>${signup ? "Cadastrar" : "Entrar"}</button>
 <button type="button" class="auth-switch">${signup ? "Já tenho conta · Entrar" : "Criar conta"}</button></form>`;
  const form = $("#login"),
    fields = form.elements,
    submit = form.querySelector(".primary"),
    change = form.querySelector(".auth-switch");
  icons();
  for (const button of form.querySelectorAll(".password-box button")) {
    const input = button.previousElementSibling;
    const toggle = (show) => {
      input.type = show ? "text" : "password";
      button.setAttribute("aria-pressed", String(show));
      button.setAttribute(
        "aria-label",
        show ? "Ocultar senha" : "Mostrar senha",
      );
      button.innerHTML = icon(show ? "eye-off" : "eye");
      icons();
    };
    button.onclick = () => toggle(input.type === "password");
    input.onkeyup = input.onkeydown = (e) => {
      $("#caps").hidden = !e.getModifierState("CapsLock");
    };
    input.onblur = () => {
      $("#caps").hidden = true;
    };
  }
  change.onclick = () => authForm("", !signup, fields.email.value);
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    const email = fields.email.value.trim().toLowerCase(),
      password = fields.password.value;
    const label = submit.textContent;
    submit.disabled = change.disabled = true;
    submit.textContent = signup ? "Cadastrando…" : "Entrando…";
    try {
      if (signup) {
        const name = normalizeName(fields.fullName.value);
        const issue = validateRegistration({ email, password, name });
        if (issue) return failure(form, issue);
        if (password !== fields.repeat.value)
          return failure(form, "As senhas não coincidem.");
        const error = await api.register(name, email, password);
        if (error) return failure(form, error);
        authForm("", false, email);
        toast("Cadastro realizado. Entre com sua senha.");
        $("#login input[type=password]").focus();
      } else await api.login(email, password);
    } catch (error) {
      if (form.isConnected)
        failure(
          form,
          signup
            ? "Não foi possível confirmar o cadastro. Tente entrar ou verifique sua conexão."
            : loginError(error),
        );
    } finally {
      submit.disabled = change.disabled = false;
      submit.textContent = label;
    }
  };
}
export function completeProfile(done, logout) {
  $("main").innerHTML =
    `<form id="login">${logo}<h1>Complete seu perfil</h1><p>Este nome aparecerá nos registros e relatórios de vendas.</p>${nameInput}<p role="alert"></p><button class="primary">Salvar nome</button><button class="auth-switch" type="button">Sair</button></form>`;
  const form = $("#login");
  $(".auth-switch").onclick = logout;
  form.onsubmit = async (event) => {
    event.preventDefault();
    const name = normalizeName(form.elements.fullName.value);
    if (!validName(name)) return failure(form, "Informe nome e sobrenome.");
    const button = form.querySelector(".primary");
    button.disabled = true;
    try {
      await api.completeName(name);
      if (form.isConnected) {
        toast("Nome atualizado com sucesso");
        done();
      }
    } catch {
      failure(form, "Não foi possível salvar o nome.");
      button.disabled = false;
    }
  };
}

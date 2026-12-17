import { authForm, completeProfile } from "./auth-form";
import "@fontsource-variable/inter/index.css";
import "./style.css";
import * as api from "./api";
import { brand, periods } from "./finance";
import { dashboard, periodFor, availablePeriods } from "./dashboard";
import { form, details } from "./sales";
import { $, icon, icons, esc, modal, toast } from "./ui";
import { logo, loading } from "./brand";
const main = $("main");
const transition = () => new Promise((resolve) => setTimeout(resolve, 360));
main.innerHTML = loading;
let user,
  period = periods[0],
  revision = 0;
let signingOut = false;
async function signOut() {
  signingOut = true;
  try {
    await api.logout();
  } catch {
    signingOut = false;
    toast("Não foi possível sair. Tente novamente.", "error");
  }
}
function tab(i) {
  revision++;
  document
    .querySelectorAll("header button[data-tab]")
    .forEach((b, j) => b.setAttribute("aria-pressed", i === j));
  window.scrollTo(0, 0);
}
async function sale(s) {
  tab(1);
  const current = revision;
  $("#page").innerHTML = loading;
  await transition();
  if (current !== revision) return;
  form(user, (day) => home(day), s);
}
async function home(soldOn) {
  tab(0);
  const current = revision;
  $("#page").innerHTML = loading;
  try {
    const [snapshot] = await Promise.all([api.snapshot(), transition()]);
    if (current !== revision) return;
    if (typeof soldOn === "string") period = periodFor(snapshot.today, soldOn);
    if (!availablePeriods(snapshot).includes(period)) period = periods[0];
    function render() {
      $("#page").innerHTML = dashboard(snapshot, period);
      icons();
      $("#period").onchange = (e) => {
        period = e.target.value;
        render();
        $("#period").focus();
      };
      $("#new").onclick = () => sale();
      $("#report").onclick = async () => {
        try {
          const { report } = await import("./report");
          if (revision === current) report(snapshot, period, user);
        } catch {
          toast("Falha ao carregar o relatório.", "error");
        }
      };
      for (const b of document.querySelectorAll(".record"))
        b.onclick = () =>
          details(
            snapshot.rows.find((s) => s.id === b.dataset.id),
            user,
            sale,
          );
    }
    render();
  } catch {
    if (current !== revision) return;
    toast("Falha ao atualizar o painel", "error");
    $("#page").textContent =
      "Não foi possível atualizar. Clique em Dashboard para tentar novamente.";
  }
}
async function session(id, event) {
  if (id && id === user?.id) return;
  const expired = !!user;
  user = null;
  revision++;
  $("dialog").close();
  main.innerHTML = loading;
  if (!id) {
    if (expired || signingOut)
      toast(
        signingOut
          ? "Você saiu da conta."
          : "Sessão expirada. Entre novamente.",
        signingOut ? "success" : "error",
      );
    signingOut = false;
    return authForm(
      !api.configured
        ? window.isSecureContext
          ? "Supabase ainda não configurado."
          : "Use o endereço HTTPS da empresa com o certificado instalado."
        : expired
          ? "Sessão encerrada. Entre novamente."
          : "",
    );
  }
  const current = revision;
  try {
    const profile = await api.profile(id);
    if (current !== revision) return;
    if (profile.needs_name || profile.name.includes("@"))
      return completeProfile(() => session(id), signOut);
    user = profile;
    if (event === "SIGNED_IN") toast("Login realizado com sucesso");
  } catch (error) {
    if (current !== revision) return;
    const message =
      error.code === "PGRST116"
        ? "Conta autenticada, mas sem perfil comercial ativo. Fale com o responsável."
        : error.network
          ? "Falha de conexão ao consultar o perfil. Verifique a internet."
          : "Perfil indisponível. Verifique sua conexão e autorização.";
    toast(message, "error");
    authForm(message);
    main.insertAdjacentHTML("beforeend", '<button id="exit">Sair</button>');
    $("#exit").onclick = signOut;
    return;
  }
  const initials = user.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((x) => x[0])
    .join("")
    .toUpperCase();
  main.innerHTML = `<header><div class="row">${logo}<button id="avatar" aria-label="Conta">${esc(initials)}</button></div><nav><button data-tab>${icon("layout-dashboard")}Dashboard</button><button data-tab>${icon("receipt-text")}Vendas</button></nav></header><div id="page"></div><footer>${brand.toUpperCase()} © ${new Date().getFullYear()} · CONTROLE DE RESULTADOS</footer>`;
  $("header nav button").onclick = home;
  $("header nav button:last-child").onclick = () => sale();
  $("#avatar").onclick = () => {
    modal(
      `<h2>${esc(user.name)}</h2><p role="alert"></p><button class="primary">Sair</button>`,
    );
    $("dialog .primary").onclick = signOut;
  };
  icons();
  home();
}
api.watch(session);

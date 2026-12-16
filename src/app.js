import "@fontsource-variable/inter/index.css";
import "./style.css";
import * as api from "./api";
import { brand, periods } from "./finance";
import { dashboard } from "./dashboard";
import { form, details } from "./sales";
import { $, icon, icons, esc, modal, toast } from "./ui";
import { logo, loading } from "./brand";
const main = $("main");
const transition = () => new Promise((resolve) => setTimeout(resolve, 360));
main.innerHTML = loading;
let user,
  period = periods[0],
  revision = 0;
function login(message = "") {
  main.innerHTML = `<form id="login">${logo}<h1>Área comercial</h1><p>Acesse sua conta para continuar.</p><label>E-mail<input type="email" autocomplete="username" required></label><label>Senha<input type="password" autocomplete="current-password" required></label><p role="alert">${message}</p><button class="primary" ${api.configured ? "" : "disabled"}>Entrar</button></form>`;
  icons();
  $("#login").onsubmit = async (e) => {
    e.preventDefault();
    const [email, password, b] = e.target.elements;
    b.disabled = true;
    b.textContent = "Entrando…";
    try {
      await api.login(email.value, password.value);
    } catch {
      $("[role=alert]").textContent =
        "Não foi possível entrar. Confira os dados e a conexão.";
      toast("Falha no acesso", "error");
      b.disabled = false;
      b.textContent = "Entrar";
    }
  };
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
  form(
    user,
    () => {
      if (!s) period = periods[0];
      home();
    },
    s,
  );
}
async function home() {
  tab(0);
  const current = revision;
  $("#page").innerHTML = loading;
  try {
    const [snapshot] = await Promise.all([api.snapshot(), transition()]);
    if (current !== revision) return;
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
          modal("<p>Falha ao carregar o relatório.</p>");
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
async function session(id) {
  if (id && id === user?.id) return;
  const expired = !!user;
  user = null;
  revision++;
  $("dialog").close();
  main.innerHTML = loading;
  if (!id)
    return login(
      !api.configured
        ? "Supabase ainda não configurado."
        : expired
          ? "Sessão encerrada. Entre novamente."
          : "",
    );
  const current = revision;
  try {
    const profile = await api.profile(id);
    if (current !== revision) return;
    user = profile;
    toast("Acesso confirmado");
  } catch {
    if (current !== revision) return;
    toast("Não foi possível carregar seu perfil", "error");
    login("Perfil indisponível. Verifique sua conexão e autorização.");
    main.insertAdjacentHTML("beforeend", '<button id="exit">Sair</button>');
    $("#exit").onclick = () => api.logout();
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
    $("dialog .primary").onclick = async () => {
      try {
        await api.logout();
      } catch {
        $("dialog p").textContent = "Falha ao sair. Tente novamente.";
      }
    };
  };
  icons();
  home();
}
api.watch(session);

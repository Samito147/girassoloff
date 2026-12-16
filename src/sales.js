import { categories, parse, calculate, money, code, date } from "./finance";
import { icon, categoryIcon, summary, esc, icons, $, modal, toast } from "./ui";
import { demo, save } from "./api";
export function details(s, user, edit) {
  modal(`<h2>${code(s)} · ${s.category}</h2><p>${date(s.created_at)} · ${esc(s.responsible)}</p>
 <h3>Cliente</h3>${esc(s.client)}${s.project ? "<h3>Nome do projeto</h3>" + esc(s.project) : ""}
 ${s.items
   .map(
     (
       i,
     ) => `<section><b>${i.kind === "S" ? "Técnico" : "Produto"} · ${esc(i.name)}</b>
 <p>Quantidade ${Number(i.qty).toLocaleString("pt-BR")} · Custo unit. ${money(parse(i.cost))} · Venda unit. ${money(parse(i.price))}</p></section>`,
   )
   .join("")}
 <section class="summary">${summary([s])}</section>
 ${user.admin || user.id === s.author ? '<button class="primary" id="edit">Corrigir venda</button>' : ""}`);
  if ($("#edit"))
    $("#edit").onclick = () => {
      $("dialog").close();
      edit(s);
    };
}
function field(label, name, value = "", digits = 0) {
  return `<label>${label}<input name="${name}" value="${esc(digits ? String(value).replace(".", ",") : value)}" maxlength="${digits ? 18 : 120}" required ${digits ? 'inputmode="decimal" data-digits="' + digits + '"' : ""}></label>`;
}
function product(i = {}, extra = false) {
  return `<section data-kind="P">${extra ? '<button type="button" class="remove" aria-label="Remover produto">' + icon("x") + "</button>" : ""}
 ${field("Nome do produto", "name", i.name)}
 <div class="row">${field("Quantidade", "qty", i.qty ?? "1", 3)}${field("Custo unit.", "cost", i.cost, 2)}${field("Venda unit.", "price", i.price, 2)}</div></section>`;
}
export function form(user, done, s) {
  const cat = s?.category || categories[0],
    ps = s?.items.filter((i) => i.kind === "P"),
    service = s?.items.find((i) => i.kind === "S");
  $("#page").innerHTML =
    `<h1>${s ? "Corrigir venda " + code(s) : "Nova venda"}</h1><p>${s ? "Atualize os dados da operação." : "Registre uma nova operação comercial."}</p>
 <form id="sale"><fieldset><h3>Categoria da venda</h3><nav>${categories.map((c) => `<button type="button" data-category="${c}">${categoryIcon(c)}${c}</button>`).join("")}</nav>
 ${field("Cliente", "client", s?.client)}
 <fieldset id="project">${field("Nome do projeto", "project", s?.project)}</fieldset>
 <fieldset id="products"><h3>${icon("package")}Produtos</h3><div id="items">${ps?.length ? ps.map((p, j) => product(p, j > 0)).join("") : product()}</div><button type="button" id="add">${icon("plus")}Adicionar produto</button></fieldset>
 <fieldset id="service"><h3>${icon("wrench")}Mão de obra</h3><section data-kind="S">${field("Nome do técnico", "name", service?.name)}<div class="row">${field("Custo do serviço", "cost", service?.cost, 2)}${field("Valor cobrado", "price", service?.price, 2)}</div></section></fieldset>
 <section class="summary" aria-live="polite"></section><p role="alert"></p>
 <button class="primary">${icon("check")}${s ? "Salvar correção" : "Registrar venda"}</button></fieldset></form>`;
  const f = $("#sale"),
    fieldset = f.firstElementChild,
    alert = f.querySelector("[role=alert]");
  let category = cat;
  // Apenas campos visíveis e válidos compõem o payload.
  function read() {
    let valid = true;
    for (const input of f.querySelectorAll("input:enabled")) {
      input.setCustomValidity("");
      try {
        if (!input.value.trim()) throw Error();
        if (input.dataset.digits) parse(input.value, +input.dataset.digits);
      } catch {
        valid = false;
        input.setCustomValidity(
          !input.value.trim()
            ? "Preencha este campo."
            : "Confira o valor e as casas decimais.",
        );
      }
    }
    const decimal = (input) =>
      (
        parse(input.value, +input.dataset.digits) /
        10 ** input.dataset.digits
      ).toFixed(+input.dataset.digits);
    try {
      const items = [
        ...f.querySelectorAll(
          "fieldset:enabled > section[data-kind],fieldset:enabled > #items section",
        ),
      ]
        .filter((el) => !el.closest("[hidden]"))
        .map((el) => {
          const get = (name) => el.querySelector("[name=" + name + "]");
          return {
            kind: el.dataset.kind,
            name: get("name").value.trim(),
            qty: get("qty") ? decimal(get("qty")) : "1",
            cost: decimal(get("cost")),
            price: decimal(get("price")),
          };
        });
      $(".summary").innerHTML = summary([calculate(items)]);
      if (valid)
        return {
          category,
          client: f.elements.client.value.trim(),
          items,
          ...(category === "Projeto"
            ? { project: $("#project input").value.trim() }
            : {}),
          ...(s ? { id: s.id, version: s.version } : {}),
        };
    } catch {
      $(".summary").innerHTML = summary(null);
    }
  }
  function choose(c) {
    category = c;
    for (const b of f.querySelectorAll("[data-category]"))
      b.setAttribute("aria-pressed", b.dataset.category === c);
    for (const [id, hide] of [
      ["project", c !== "Projeto"],
      ["products", c === "Mão de obra"],
      ["service", c === "Produto"],
    ]) {
      const el = $("#" + id);
      el.disabled = el.hidden = hide;
    }
    read();
  }
  f.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.category) choose(b.dataset.category);
    if (b.id === "add") {
      if ($("#items").children.length >= 99)
        return toast("Limite de produtos atingido.");
      $("#items").insertAdjacentHTML("beforeend", product({}, true));
      icons();
      $("#items").lastElementChild.querySelector("input").focus();
      read();
    }
    if (b.matches(".remove")) {
      b.closest("section").remove();
      read();
    }
  };
  f.oninput = () => {
    alert.textContent = "";
    read();
  };
  f.onsubmit = async (e) => {
    e.preventDefault();
    if (fieldset.disabled) return;
    const data = read();
    if (!data) {
      f.reportValidity();
      return;
    }
    fieldset.disabled = true;
    alert.textContent = "Gravando…";
    try {
      await save(user, data);
      if (!f.isConnected) return;
      toast(
        (demo ? "Demonstração local · " : "") +
          (s ? "Correção concluída" : "Venda registrada"),
      );
      done();
    } catch {
      alert.textContent =
        "Gravação não confirmada. Confira a conexão e a versão da venda antes de tentar novamente.";
      fieldset.disabled = false;
    }
  };
  choose(cat);
  icons();
}

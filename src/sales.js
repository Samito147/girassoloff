import {
  categories,
  parse,
  calculate,
  money,
  code,
  date,
  saleDate,
  todayInBahia,
} from "./finance";
import { icon, categoryIcon, summary, esc, icons, $, modal, toast } from "./ui";
import { save } from "./api";
export function details(s, user, edit) {
  modal(`<h2>${code(s)} · ${s.category}</h2><p>Data da venda · ${saleDate(s.day)}</p><p>Registrada em ${date(s.created_at)} · ${esc(s.responsible)}</p>
 <h3>Cliente</h3>${esc(s.client)}
 ${s.items
   .map((i) =>
     i.kind === "E"
       ? `<section><b>Outro custo · ${esc(i.name)}</b><p>${money(parse(i.cost))}</p></section>`
       : `<section><b>${i.kind === "S" ? "Técnico" : "Produto"} · ${esc(i.name)}</b>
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
function expense(i = {}) {
  return `<section data-kind="E"><button type="button" class="remove" aria-label="Remover custo">${icon("x")}</button><div class="row">${field("Tipo de custo", "name", i.name)}${field("Valor do custo", "cost", i.cost, 2)}</div></section>`;
}
export function form(user, done, s) {
  const today = todayInBahia(),
    cat = s?.category || categories[0],
    available = cat === "Mão de obra" ? [cat] : categories.slice(0, 2),
    ps = s?.items.filter((i) => i.kind === "P"),
    service = s?.items.find((i) => i.kind === "S");
  $("#page").innerHTML =
    `<h1>${s ? "Corrigir venda " + code(s) : "Nova venda"}</h1><p>${s ? "Atualize os dados da operação." : "Registre uma nova operação comercial."}</p>
 <form id="sale"><fieldset><div class="sale-fields"><h3>Categoria da venda</h3><nav>${available.map((c) => `<button type="button" data-category="${c}">${categoryIcon(c)}${c}</button>`).join("")}</nav>
 ${field("Cliente", "client", s?.client)}
 <fieldset id="products"><h3>${icon("package")}Produtos</h3><div id="items">${ps?.length ? ps.map((p, j) => product(p, j > 0)).join("") : product()}</div><button type="button" id="add">${icon("plus")}Adicionar produto</button></fieldset>
 <fieldset id="service"><h3>${icon("wrench")}Mão de obra</h3><section data-kind="S">${field("Nome do técnico", "name", service?.name)}<div class="row">${field("Custo do serviço", "cost", service?.cost, 2)}${field("Valor cobrado", "price", service?.price, 2)}</div></section></fieldset>
 <fieldset id="extras"><h3>${icon("receipt-text")}Outros custos</h3><p>Gasolina, hospedagem e outras despesas do projeto.</p><div id="expenses">${
   s?.items
     .filter((i) => i.kind === "E")
     .map(expense)
     .join("") ?? ""
 }</div><button type="button" id="add-cost">${icon("plus")}Adicionar custo</button></fieldset>
 </div><div class="sale-totals"><div class="seller">Registrada por <b>${esc(s?.responsible || user.name)}</b></div><section class="summary" aria-live="polite"></section><label>Data da venda<input type="date" name="day" required min="0001-01-01" max="${today}" value="${s?.day ?? today}"></label><p role="alert"></p>
 <button class="primary">${icon("check")}${s ? "Salvar correção" : "Registrar venda"}</button></div></fieldset></form>`;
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
      const items = [...f.querySelectorAll("section[data-kind]")]
        .filter((el) => !el.closest("[hidden]"))
        .map((el) => {
          const get = (name) => el.querySelector("[name=" + name + "]");
          return {
            kind: el.dataset.kind,
            name: get("name").value.trim(),
            qty: get("qty") ? decimal(get("qty")) : "1",
            cost: decimal(get("cost")),
            price: el.dataset.kind === "E" ? "0.00" : decimal(get("price")),
          };
        });
      $(".summary").innerHTML = summary([calculate(items)]);
      if (valid)
        return {
          category,
          day: f.elements.day.value,
          client: f.elements.client.value.trim(),
          items,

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
      ["products", c === "Mão de obra"],
      ["service", c === "Produto"],
      ["extras", c !== "Projeto"],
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
    if (b.id === "add" || b.id === "add-cost") {
      if (f.querySelectorAll("section[data-kind]").length >= 100)
        return toast("Limite de itens atingido.", "error");
      const extra = b.id === "add-cost",
        list = $(extra ? "#expenses" : "#items");
      list.insertAdjacentHTML(
        "beforeend",
        extra ? expense() : product({}, true),
      );
      icons();
      list.lastElementChild.querySelector("input").focus();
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
      toast(s ? "Correção concluída" : "Venda registrada");
      done(data.day);
    } catch {
      alert.textContent =
        "Gravação não confirmada. Confira a conexão e a versão da venda antes de tentar novamente.";
      toast("Falha ao salvar a venda", "error");
      fieldset.disabled = false;
    }
  };
  choose(cat);
  icons();
}

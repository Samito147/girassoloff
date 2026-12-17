import { sum, money, percent, periods, code, saleDate } from "./finance.js";
import { icon, esc, categoryIcon, options } from "./ui.js";
// Datas civis já convertidas pelo banco. UTC serve apenas para a aritmética de calendário.
export function interval(today, period) {
  if (/^\d{2}\/\d{4}$/.test(period)) {
    const [month, year] = period.split("/");
    const start = year + "-" + month + "-01";
    const end = new Date(start);
    end.setUTCMonth(end.getUTCMonth() + 1);
    return [start, end.toISOString().slice(0, 10)];
  }
  const [y, m] = today.split("-").map(Number);
  const iso = (d) => d.toISOString().slice(0, 10);
  const dt = new Date(today);
  const offset = (n) => iso(new Date(+dt + n * 86400000));
  const month = (n) => iso(new Date(Date.UTC(y, m - 1 + n, 1)));
  return period === periods[2]
    ? [offset(-6), offset(1)]
    : period === periods[1]
      ? [month(-1), month(0)]
      : [month(0), month(1)];
}
export function periodFor(today, day) {
  if (day >= today.slice(0, 7) + "-01") return periods[0];
  if (day >= interval(today, periods[1])[0]) return periods[1];
  return day.slice(5, 7) + "/" + day.slice(0, 4);
}
export function availablePeriods({ today, rows }) {
  return [
    ...new Set([...periods, ...rows.map((r) => periodFor(today, r.day))]),
  ];
}
export function selected({ rows, today }, period) {
  const [a, b] = interval(today, period);
  return rows.filter((r) => a <= r.day && r.day < b);
}
function chart(rows, today, period) {
  const [a, b] = interval(today, period);
  const days = (new Date(b) - new Date(a)) / 86400000;
  const count = days === 7 ? 7 : 6;
  const buckets = Array.from({ length: count }, (_, i) => {
    const start = Math.floor((i * days) / count),
      end = Math.floor(((i + 1) * days) / count);
    const day = (n) => new Date(+new Date(a) + 86400000 * n).getUTCDate();
    const label = count === 7 ? day(start) : day(start) + "–" + day(end - 1);
    return {
      ...sum(
        rows.filter((r) => {
          const d = (new Date(r.day) - new Date(a)) / 86400000;
          return start <= d && d < end;
        }),
      ),
      label,
    };
  });
  const max = Math.max(1, ...buckets.flatMap((t) => [t.revenue, t.cost]));
  return `<svg class="bars" viewBox="0 0 480 204" role="img" aria-label="Vendas e custos por dia do período">
 ${[46, 91, 136, 181].map((y) => `<path d="M15 ${y} H465" stroke="var(--border)" stroke-dasharray="5 4"/>`).join("")}
 ${buckets
   .map((t, i) => {
     const x = 15 + (450 / count) * (i + 0.5);
     return `<g><title>${t.label} · ${money(t.revenue)} / ${money(t.cost)}</title>${[
       t.revenue,
       t.cost,
     ]
       .map((v, j) => {
         const h = (v / max) * 158;
         return `<rect x="${x + (j ? 3 : -27)}" y="${181 - h}" width="${j ? 18 : 25}" height="${h}" rx="4" fill="var(--${j ? "muted" : "blue"})" opacity="${j ? 0.35 : 1}"/>`;
       })
       .join(
         "",
       )}<text x="${x}" y="202" text-anchor="middle" font-size="14" fill="var(--muted)">${t.label}</text></g>`;
   })
   .join("")}</svg><small class="legend"><i></i>Vendas <i></i>Custos</small>`;
}
export function dashboard(snapshot, period) {
  const rows = selected(snapshot, period),
    t = sum(rows),
    loss = t.profit < 0 ? "loss" : "";
  const stats = [
    [
      "Total vendido",
      "trending-up",
      t.revenue,
      t.count + " vendas registradas",
    ],
    ["Materiais", "package", t.materials, "Custos de produtos"],
    ["Mão de obra", "wrench", t.labor, "Custos de serviços"],
    ["Outros custos", "receipt-text", t.other_costs, "Despesas de projetos"],
    ["Lucro bruto", "wallet", t.profit, percent(t.margin) + " de margem"],
  ];
  const label = percent(t.margin, 0);
  return `<h1>Visão geral</h1><p>Acompanhe seus resultados comerciais.</p>
 <div class="row tools"><select aria-label="Período" id="period">${options(availablePeriods(snapshot), period)}</select><button id="report">${icon("file-down")}Relatório PDF</button></div>
 <div class="grid">${stats.map(([title, image, value, hint], i) => `<article class="${i === stats.length - 1 ? "profit" : ""}"><div class="row">${title}<span class="badge">${icon(image)}</span></div><h2 class="${i === stats.length - 1 ? loss : ""}">${money(value)}</h2><small>${hint}</small></article>`).join("")}</div>
 <div class="charts"><article><div class="row"><div><h3>Resultado comercial</h3><p>Composição da receita</p></div>${icon("chart-pie")}</div>
 <div class="composition"><svg viewBox="0 0 110 110" role="img" aria-label="Margem ${label}">
 <circle cx="55" cy="55" r="43" stroke="var(--border)" stroke-width="12" fill="none"/>
 ${t.margin > 0 ? `<circle cx="55" cy="55" r="43" pathLength="100" stroke-dasharray="${t.margin} 100" transform="rotate(-90 55 55)" stroke-linecap="round" stroke="var(--blue)" stroke-width="12" fill="none"/>` : ""}
 <text x="55" y="54" text-anchor="middle" font-size="${Math.min(21, 100 / label.length)}" font-weight="500" fill="var(--${loss || "ink"})">${label}</text>
 <text x="55" y="68" text-anchor="middle" font-size="9" fill="var(--muted)">MARGEM</text></svg>
 <div>${["Receita", "Custos diretos", "Lucro bruto"].map((l, i) => `<div class="metric"><p>${l}</p><b class="${i === 2 ? loss : ""}">${money([t.revenue, t.cost, t.profit][i])}</b></div>`).join("")}</div></div></article>
 <article><div class="row"><h3>Evolução das vendas</h3>${icon("chart-column-increasing")}</div>${chart(rows, snapshot.today, period)}</article></div>
 <article><div class="row"><h3>Registros recentes</h3><button class="link" id="new">Nova venda +</button></div>
 ${rows.map((s) => `<button class="record" data-id="${s.id}"><span class="badge">${categoryIcon(s.category)}</span><span>${esc(s.category === "Produto" ? s.items[0].name : s.client)}<small>${code(s)} · ${s.category} · ${saleDate(s.day)}</small><small class="author">Registrada por ${esc(s.responsible)}</small></span><span>${money(s.revenue)}<small class="${s.profit < 0 ? "loss" : ""}">${percent(s.margin, 1)}</small></span></button>`).join("") || "<p>Nenhuma venda neste período.</p>"}</article>`;
}

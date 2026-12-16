import {
  createIcons,
  Eye,
  EyeOff,
  LayoutDashboard,
  ReceiptText,
  FileDown,
  TrendingUp,
  Package,
  Wrench,
  Wallet,
  ChartPie,
  ChartColumnIncreasing,
  ClipboardList,
  Plus,
  Check,
  X,
} from "lucide";
import { categories, money, percent, sum } from "./finance.js";
export const icons = () =>
  createIcons({
    icons: {
      Eye,
      EyeOff,
      LayoutDashboard,
      ReceiptText,
      FileDown,
      TrendingUp,
      Package,
      Wrench,
      Wallet,
      ChartPie,
      ChartColumnIncreasing,
      ClipboardList,
      Plus,
      Check,
      X,
    },
  });
export const $ = (s) => document.querySelector(s);
export const esc = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export const icon = (name) => '<i data-lucide="' + name + '"></i>';
export const categoryIcon = (c) =>
  icon(["clipboard-list", "package", "wrench"][categories.indexOf(c)]);
export const options = (labels, selected) =>
  labels
    .map(
      (l) =>
        "<option " +
        (l === selected ? "selected" : "") +
        ">" +
        esc(l) +
        "</option>",
    )
    .join("");
export function modal(html) {
  const d = $("dialog");
  d.innerHTML =
    '<button class="close" aria-label="Fechar">' +
    icon("x") +
    "</button>" +
    html;
  $(".close").onclick = () => d.close();
  icons();
  d.showModal();
}
let timer;
export function toast(message, kind = "success") {
  const notice = $("output");
  clearTimeout(timer);
  notice.dataset.kind = kind;
  notice.textContent = message;
  // Acima de modais nativos, sem mover o foco dos campos.
  if (notice.showPopover) {
    notice.popover = "manual";
    if (!notice.matches(":popover-open")) notice.showPopover();
  }
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
    notice.animate(
      [
        { opacity: 0, translate: "0 10px" },
        { opacity: 1, translate: "0 0" },
      ],
      { duration: 200, easing: "ease-out" },
    );
  timer = setTimeout(() => {
    notice.hidePopover?.();
    notice.textContent = "";
  }, 3800);
}
export function summary(items) {
  const t = items && sum(items);
  return `<strong>RESUMO FINANCEIRO</strong>
 <div class="row">Valor da venda <b>${t ? money(t.revenue) : "—"}</b></div>
 ${t?.other_costs ? `<div class="row">Outros custos <b>${money(t.other_costs)}</b></div>` : ""}
 <div class="row">Custos diretos <b>${t ? money(t.cost) : "—"}</b></div>
 <div class="row ${t?.profit < 0 ? "loss" : ""}"><div>Lucro bruto<h2>${t ? money(t.profit) : "—"}</h2></div><div>Margem bruta<h2>${percent(t?.margin)}</h2></div></div>`;
}

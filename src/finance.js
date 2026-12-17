export const brand = "Girassol Energia Solar",
  categories = ["Projeto", "Produto", "Mão de obra"],
  periods = ["Este mês", "Mês anterior", "Últimos 7 dias"];
export const money = (n) =>
  (n / 100)
    .toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
    .replaceAll("\u00a0", " ");
export const percent = (n, d = 2) =>
  n == null
    ? "—"
    : n.toLocaleString("pt-BR", {
        minimumFractionDigits: d,
        maximumFractionDigits: d,
      }) + "%";
export const saleDate = (day) => day.split("-").reverse().join("/");
export const todayInBahia = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Bahia" }).format(
    new Date(),
  );
export const date = (t) =>
  new Date(t).toLocaleString("pt-BR", {
    timeZone: "America/Bahia",
    dateStyle: "short",
    timeStyle: "short",
  });
export const code = (s) => "#" + String(s.code).padStart(4, "0");
// Quantidades em milésimos e valores em centavos. A API recebe strings decimais.
export function parse(raw, d = 2) {
  const v = String(raw)
    .trim()
    .replace(/^R\$\s*/, "");
  const [whole, part = ""] = (
    v.includes(",") ? v.replaceAll(".", "").replace(",", ".") : v
  ).split(".");
  if (
    !/^(?:\d+|\d{1,3}(?:\.\d{3})+)(,\d+)?$|^\d+\.\d+$/.test(v) ||
    part.length > d ||
    (!v.includes(",") && v.split(".").length > 2)
  )
    throw Error("Valor inválido");
  const n = Number(whole + part.padEnd(d, "0"));
  if (n > 999999999 || (d === 3 && !n)) throw Error("Fora do limite");
  return n;
}
export function line(q, cost, price) {
  const qty = parse(q, 3);
  const total = (v) => Number((BigInt(qty) * BigInt(parse(v)) + 500n) / 1000n);
  return { cost: total(cost), revenue: total(price) };
}
export function sum(rows) {
  let revenue = 0,
    materials = 0,
    labor = 0,
    other_costs = 0;
  for (const r of rows) {
    revenue += r.revenue;
    materials += r.materials;
    labor += r.labor;
    other_costs += r.other_costs ?? 0;
  }
  const cost = materials + labor + other_costs,
    profit = revenue - cost;
  if (![cost, revenue].every(Number.isSafeInteger))
    throw Error("Total fora do limite");
  return {
    revenue,
    materials,
    labor,
    other_costs,
    cost,
    profit,
    margin: revenue ? (profit / revenue) * 100 : null,
    count: rows.length,
    ticket: rows.length
      ? Number(
          (2n * BigInt(revenue) + BigInt(rows.length)) /
            (2n * BigInt(rows.length)),
        )
      : 0,
  };
}
export function calculate(items) {
  return sum(
    items.map((i) => {
      const { cost, revenue } = line(
        i.qty,
        i.cost,
        i.kind === "E" ? "0" : i.price,
      );
      return {
        revenue,
        materials: i.kind === "P" ? cost : 0,
        labor: i.kind === "S" ? cost : 0,
        other_costs: i.kind === "E" ? cost : 0,
      };
    }),
  );
}

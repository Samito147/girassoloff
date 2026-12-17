import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import {
  categories,
  saleDate,
  brand,
  sum,
  code,
  date,
  money,
  percent,
  parse,
  line,
} from "./finance";
import { selected, interval, availablePeriods } from "./dashboard";
import { $, options, modal, toast } from "./ui";
export function pdf(rows, type, filters, issuer) {
  const doc = new jsPDF({ format: "a4" }),
    t = sum(rows),
    blue = "#486D96",
    ink = "#293744";
  const table = (head, body, columnStyles = {}, highlight = false) => {
    autoTable(doc, {
      startY: doc.lastAutoTable ? doc.lastAutoTable.finalY + 6 : 29,
      margin: { top: 29, bottom: 18 },
      head: [head],
      body,
      styles: {
        fontSize: 9,
        cellPadding: 2.4,
        textColor: ink,
        lineColor: "#DCE2E9",
        lineWidth: 0.1,
      },
      headStyles: { fillColor: blue, textColor: "#FFFFFF" },
      columnStyles,
      rowPageBreak: "avoid",
      didParseCell: ({ section, row, cell }) => {
        if (section === "body" && highlight && row.index === body.length - 1) {
          cell.styles.fontStyle = "bold";
          cell.styles.fillColor = "#E6EDF6";
        }
      },
    });
  };
  const right = { halign: "right" };
  table(
    ["Emissão", date(new Date())],
    [
      ["Emissor", issuer],
      ["Filtros", filters],
    ],
    { 0: { cellWidth: 36 } },
  );
  table(
    ["Indicador", "Resultado"],
    [
      ["Total vendido", money(t.revenue)],
      ["Materiais", money(t.materials)],
      ["Mão de obra", money(t.labor)],
      ["Outros custos", money(t.other_costs)],
      ["Custos diretos", money(t.cost)],
      ["Vendas", String(t.count)],
      ["Ticket médio", money(t.ticket)],
      ["Margem bruta consolidada", percent(t.margin)],
      ["Lucro bruto", money(t.profit)],
    ],
    { 1: right },
    true,
  );
  table(
    ["Categoria", "Vendas", "Receita", "Custos", "Lucro bruto", "Margem"],
    categories.map((c) => {
      const a = sum(rows.filter((r) => r.category === c));
      return [
        c,
        a.count,
        money(a.revenue),
        money(a.cost),
        money(a.profit),
        percent(a.margin),
      ];
    }),
    { 1: right, 2: right, 3: right, 4: right, 5: right },
  );
  if (!rows.length)
    table(["Movimentações"], [["Nenhuma venda neste período."]]);
  if (type === "Analítico" && rows.length) {
    const body = [];
    for (const r of rows) {
      body.push([
        {
          content: [
            code(r),
            "Venda · " + saleDate(r.day),
            r.category,
            "Cliente · " + r.client,

            "Autor · " + r.responsible,
          ]
            .filter(Boolean)
            .join("  |  "),
          colSpan: 6,
          styles: { fillColor: "#E6EDF6", fontStyle: "bold" },
        },
      ]);
      for (const i of r.items) {
        if (i.kind === "E") {
          body.push([
            "Outro custo · " + i.name,
            "—",
            "—",
            "—",
            money(parse(i.cost)),
            "—",
          ]);
          continue;
        }
        const totals = line(i.qty, i.cost, i.price);
        body.push([
          (i.kind === "S" ? "Técnico · " : "Produto · ") + i.name,
          Number(i.qty).toLocaleString("pt-BR"),
          money(parse(i.cost)),
          money(parse(i.price)),
          money(totals.cost),
          money(totals.revenue),
        ]);
      }
      body.push([
        {
          content:
            "Lucro bruto " +
            money(r.profit) +
            "   |   Margem " +
            percent(r.margin),
          colSpan: 4,
          styles: { fontStyle: "bold" },
        },
        money(r.cost),
        money(r.revenue),
      ]);
    }
    table(
      ["Operação", "Qtd.", "Custo unit.", "Venda unit.", "Custos", "Receita"],
      body,
      {
        0: { cellWidth: 42 },
        1: right,
        2: right,
        3: right,
        4: right,
        5: right,
      },
    );
  }
  const n = doc.getNumberOfPages();
  for (let j = 1; j <= n; j++) {
    doc.setPage(j);
    doc.setFillColor(blue).rect(14, 11, 182, 13, "F");
    doc
      .setFont("helvetica", "bold")
      .setTextColor("#FFFFFF")
      .setFontSize(12)
      .text(brand, 18, 19)
      .setFontSize(10)
      .text("Relatório de resultado bruto · " + type, 192, 19, {
        align: "right",
      });
    doc
      .setFont("helvetica", "normal")
      .setTextColor(ink)
      .setFontSize(8)
      .text("Resultado bruto comercial simplificado", 14, 288)
      .text(j + " / " + n, 196, 288, { align: "right" });
  }
  return doc;
}
export function report(snapshot, period, user) {
  const people = new Map(snapshot.rows.map((r) => [r.author, r.responsible]));
  modal(
    `<h2>Relatório PDF</h2><label>Tipo de relatório<select id="type">${options(["Executivo", "Analítico"])}</select></label><label>Período<select id="range">${options(availablePeriods(snapshot), period)}</select></label><label>Categoria<select id="category">${options(["Todas", ...categories])}</select></label><label>Usuário responsável<select id="person">${options(["Todos", ...people.values()])}</select></label><p role="alert"></p><button class="primary">Gerar PDF</button>`,
  );
  $("dialog .primary").onclick = async (e) => {
    const b = e.target;
    b.disabled = true;
    b.textContent = "Gerando…";
    await new Promise((r) => setTimeout(r, 30));
    if (!b.isConnected || !$("dialog").open) return;
    try {
      const range = $("#range").value,
        type = $("#type").value,
        c = $("#category").value,
        id = [...people.keys()][$("#person").selectedIndex - 1];
      const rows = selected(snapshot, range).filter(
        (r) => (!id || r.author === id) && (c === "Todas" || c === r.category),
      );
      const [start, end] = interval(snapshot.today, range);
      pdf(
        rows,
        type,
        [
          range,
          start + " até " + end + " (exclusivo)",
          c,
          people.get(id) || "Todos",
        ].join(" · "),
        user.name,
      ).save("Girassol-" + type + ".pdf");
      $("dialog").close();
      toast("PDF gerado");
    } catch {
      toast("Falha ao gerar o PDF.", "error");
      $("dialog p").textContent = "Não foi possível gerar o PDF.";
      b.disabled = false;
      b.textContent = "Gerar PDF";
    }
  };
}

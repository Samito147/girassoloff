// As pétalas se deslocam nos eixos locais. O miolo fotovoltaico permanece fixo.
const petals = Array.from(
  { length: 16 },
  (_, i) =>
    `<g transform="rotate(${22.5 * i})"><path d="M-6 -34 Q-11 -43 -16 -46 Q-3 -50 3 -42 L6 -34 Q0 -35 -6 -34Z"/></g>`,
).join("");
const cells = [-24, -12, 0, 12, 24]
  .map((n) => {
    const h = Math.sqrt(30 ** 2 - n ** 2);
    return `<path d="M${n} ${-h}V${h} M${-h} ${n}H${h}"/>`;
  })
  .join("");
export const flower = `<svg class="flower" aria-hidden="true" viewBox="-52 -52 104 104"><g class="petals" fill="#ffa600">${petals}</g><circle r="31" fill="#155595"/><g fill="none" stroke="#92bce2" stroke-width="1.25" transform="rotate(-5)">${cells}</g></svg>`;
export const logo = `<div class="logo" role="img" aria-label="Girassol Energia Solar">${flower}<svg viewBox="0 0 206 44" aria-hidden="true"><g fill="none" stroke="#ffa600" stroke-width="3.4" stroke-linejoin="round"><path d="M16 5H10a8 8 0 1 0 0 16h7v-8h-7 M31 3v20 M45 21V5h10a4 4 0 0 1 0 8H45m7 0 8 8 M72 22l9-17 9 17 M116 5h-11a4 4 0 0 0 0 8h7a4 4 0 0 1 0 8h-11 M144 5h-11a4 4 0 0 0 0 8h7a4 4 0 0 1 0 8h-11 M190 3v18h14"/><circle cx="167" cy="13" r="8.2"/></g><text x="2" y="41" font-family="Inter Variable,sans-serif" font-size="12" font-weight="700" fill="currentColor" textLength="201" lengthAdjust="spacing">ENERGIA SOLAR</text></svg></div>`;
export const loading = `<div class="loading" role="status" aria-label="Carregando">${flower}</div>`;

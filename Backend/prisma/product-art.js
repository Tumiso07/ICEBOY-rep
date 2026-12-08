// Generates clean placeholder product mock-ups (SVG) for the sample catalogue.
// Replace them with real product photography via the admin dashboard.

const isDark = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b < 150;
};
const shade = (hex, amt) => {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, Math.round(v + amt)));
  return '#' + [c((n >> 16) & 255), c((n >> 8) & 255), c(n & 255)].map((v) => v.toString(16).padStart(2, '0')).join('');
};

function snowflake(cx, cy, r, color, sw) {
  let arms = '';
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 - Math.PI / 2;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    arms += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>`;
    for (const t of [0.45, 0.72]) {
      const bx = cx + Math.cos(a) * r * t, by = cy + Math.sin(a) * r * t;
      const len = r * (t === 0.45 ? 0.32 : 0.22);
      for (const s of [-1, 1]) {
        const ba = a + s * (Math.PI / 4);
        arms += `<line x1="${bx.toFixed(1)}" y1="${by.toFixed(1)}" x2="${(bx + Math.cos(ba) * len).toFixed(1)}" y2="${(by + Math.sin(ba) * len).toFixed(1)}"/>`;
      }
    }
  }
  return `<g stroke="${color}" stroke-width="${sw}" stroke-linecap="round" fill="none">${arms}</g>`;
}

const wordmark = (cx, cy, size, color, est = false) => `
  <g fill="${color}" font-family="'Helvetica Neue',Arial,sans-serif" font-weight="800" text-anchor="middle">
    <text x="${cx - size * 1.9}" y="${cy + size * 0.36}" font-size="${size}" letter-spacing="${size * 0.04}">ICE</text>
    <text x="${cx + size * 2.0}" y="${cy + size * 0.36}" font-size="${size}" letter-spacing="${size * 0.04}">BOY</text>
  </g>
  ${snowflake(cx, cy, size * 0.55, color, Math.max(2, size * 0.07))}
  ${est ? `<text x="${cx}" y="${cy + size * 1.25}" fill="${color}" font-family="Arial,sans-serif" font-size="${size * 0.28}" letter-spacing="${size * 0.12}" text-anchor="middle">EST. 2024</text>` : ''}`;

// Flat neutral background – matches the storefront's product tiles (Tailwind "stone").
const frame = (inner, bg = '#F1F1EF') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000" width="800" height="1000">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${bg}"/><stop offset="1" stop-color="${bg}"/></linearGradient>
    <linearGradient id="sheen" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".10"/><stop offset=".35" stop-color="#fff" stop-opacity=".06"/><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".12"/></linearGradient>
    <radialGradient id="shadow"><stop offset="0" stop-color="#000" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="800" height="1000" fill="url(#bg)"/>
  ${inner}
</svg>`;

export function teeSvg(color, print = 'chest') {
  const ink = isDark(color) ? '#FFFFFF' : '#244783';
  const body = 'M270,170 C320,212 480,212 530,170 L690,228 L772,420 L656,462 L632,380 L636,880 Q400,902 164,880 L168,380 L144,462 L28,420 L110,228 Z';
  const prints = {
    chest: `<g transform="translate(520,330) scale(.38)">${wordmark(0, 0, 60, ink)}</g>`,
    center: `<g transform="translate(400,470)">${wordmark(0, 0, 70, ink, true)}</g>`,
    flake: `${snowflake(400, 500, 150, ink, 14)}<text x="400" y="735" fill="${ink}" font-family="Arial,sans-serif" font-weight="800" font-size="34" letter-spacing="14" text-anchor="middle">STAY FRESH</text>`,
    est: `<text x="400" y="440" fill="${ink}" font-family="Arial,sans-serif" font-weight="800" font-size="88" letter-spacing="6" text-anchor="middle">ICE BOY</text><text x="400" y="510" fill="${ink}" font-family="Arial,sans-serif" font-size="32" letter-spacing="20" text-anchor="middle">EST. 2024</text>`,
  };
  return frame(`
    <ellipse cx="400" cy="905" rx="300" ry="26" fill="url(#shadow)"/>
    <path d="${body}" fill="${color}"/>
    <path d="${body}" fill="url(#sheen)"/>
    <path d="M270,170 C320,212 480,212 530,170" stroke="${shade(color, isDark(color) ? 25 : -25)}" stroke-width="16" fill="none" stroke-linecap="round"/>
    <path d="M168,380 L172,860 M632,380 L628,860" stroke="#000" stroke-opacity=".06" stroke-width="3"/>
    ${prints[print] || prints.chest}`);
}

export function capSvg(color, style = 'dad') {
  const ink = isDark(color) ? '#FFFFFF' : '#244783';
  const dark = shade(color, -28);
  const brim =
    style === 'snapback'
      ? `<path d="M150,600 L650,600 L690,650 L110,650 Z" fill="${dark}"/><path d="M110,650 L690,650" stroke="${shade(color, -45)}" stroke-width="6"/>`
      : `<path d="M150,585 Q400,545 650,585 Q720,690 400,712 Q80,690 150,585 Z" fill="${dark}"/>
         <path d="M175,610 Q400,575 625,610" stroke="${shade(color, 20)}" stroke-opacity=".35" stroke-width="3" stroke-dasharray="8 8" fill="none"/>`;
  const mesh =
    style === 'trucker'
      ? `<defs><pattern id="mesh" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="7" cy="7" r="3.2" fill="#000" fill-opacity=".18"/></pattern></defs>
         <path d="M160,590 C160,470 190,400 245,355 L245,590 Z M640,590 C640,470 610,400 555,355 L555,590 Z" fill="#FFFFFF"/>
         <path d="M160,590 C160,470 190,400 245,355 L245,590 Z M640,590 C640,470 610,400 555,355 L555,590 Z" fill="url(#mesh)"/>`
      : '';
  const badge = style === 'est'
    ? `<text x="400" y="470" fill="${ink}" font-family="Arial,sans-serif" font-weight="800" font-size="46" letter-spacing="4" text-anchor="middle">ICE BOY</text><text x="400" y="510" fill="${ink}" font-family="Arial,sans-serif" font-size="20" letter-spacing="10" text-anchor="middle">EST. 2024</text>`
    : style === 'snapback'
      ? snowflake(400, 465, 70, ink, 9)
      : `<g transform="translate(400,470) scale(.62)">${wordmark(0, 0, 56, ink)}</g>`;
  return frame(`
    <ellipse cx="400" cy="745" rx="300" ry="24" fill="url(#shadow)"/>
    <path d="M160,595 C150,380 270,300 400,300 C530,300 650,380 640,595 Z" fill="${color}"/>
    ${mesh}
    <path d="M160,595 C150,380 270,300 400,300 C530,300 650,380 640,595 Z" fill="url(#sheen)"/>
    <path d="M400,300 L400,595 M400,300 C330,330 290,420 285,595 M400,300 C470,330 510,420 515,595" stroke="${shade(color, -30)}" stroke-opacity=".5" stroke-width="3" fill="none"/>
    <circle cx="400" cy="302" r="13" fill="${shade(color, -20)}"/>
    ${badge}
    ${brim}`);
}

export function hatSvg(color, style = 'bucket') {
  const ink = isDark(color) ? '#FFFFFF' : '#244783';
  if (style === 'beanie') {
    return frame(`
      <ellipse cx="400" cy="760" rx="260" ry="22" fill="url(#shadow)"/>
      <path d="M215,560 C210,300 300,250 400,250 C500,250 590,300 585,560 Z" fill="${color}"/>
      <path d="M215,560 C210,300 300,250 400,250 C500,250 590,300 585,560 Z" fill="url(#sheen)"/>
      ${Array.from({ length: 15 }, (_, i) => `<line x1="${240 + i * 23}" y1="300" x2="${240 + i * 23}" y2="560" stroke="#000" stroke-opacity=".07" stroke-width="4"/>`).join('')}
      <rect x="200" y="545" width="400" height="190" rx="22" fill="${shade(color, -12)}"/>
      ${Array.from({ length: 19 }, (_, i) => `<line x1="${215 + i * 20.5}" y1="555" x2="${215 + i * 20.5}" y2="725" stroke="#000" stroke-opacity=".12" stroke-width="5"/>`).join('')}
      <rect x="330" y="605" width="140" height="70" rx="6" fill="${isDark(color) ? '#FFFFFF' : '#244783'}"/>
      ${snowflake(400, 640, 24, isDark(color) ? '#244783' : '#FFFFFF', 4)}`);
  }
  return frame(`
    <ellipse cx="400" cy="735" rx="320" ry="24" fill="url(#shadow)"/>
    <path d="M265,385 Q400,340 535,385 L568,585 L232,585 Z" fill="${color}"/>
    <path d="M265,385 Q400,340 535,385 L568,585 L232,585 Z" fill="url(#sheen)"/>
    <path d="M232,585 L568,585 L690,680 Q400,735 110,680 Z" fill="${shade(color, -18)}"/>
    <path d="M150,672 Q400,718 650,672" stroke="${shade(color, 30)}" stroke-opacity=".4" stroke-width="3" stroke-dasharray="9 8" fill="none"/>
    <path d="M240,560 L560,560" stroke="${shade(color, -35)}" stroke-width="8"/>
    <g transform="translate(400,470) scale(.55)">${wordmark(0, 0, 56, ink)}</g>`);
}

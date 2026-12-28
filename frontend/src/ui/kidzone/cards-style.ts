// The style of the printed student cards (frontend/apps/crates/components/src/kidzone/cards.css). It goes into the
// cards' own document as text, so it is no stylesheet of the page.
// Consumers: cards. Cases: cards.test.ts.
export const CARDS_STYLE = `/* Every size is in units of 1/1190 of the page width, on paper and in the preview */
:root { --u: calc(100cqw / 1190); }
@media screen { body { container-type: inline-size; } }
@media print { :root { --u: calc(210mm / 1190); } }
@page { size: A4 portrait; margin: 0; }
* { box-sizing: border-box; margin: 0; padding: 0; }
body { background: #dfe6ee; color: #25272c; font-family: Poppins, Arial, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
section { position: relative; width: calc(var(--u) * 1190); height: calc(var(--u) * 1683); overflow: hidden; background: #fff; break-after: page; }
section:last-child { break-after: auto; }
@media screen { section + section { margin-top: 16px; } }
article { position: relative; height: calc(var(--u) * 334); font-size: calc(var(--u) * 27); line-height: 1.25; }
article:not(:nth-child(5))::after { content: ""; position: absolute; inset: auto calc(var(--u) * 16) 0; border-bottom: calc(var(--u) * 2) dashed #9aa7b0; }
.character { position: absolute; left: calc(var(--u) * 22); top: calc(var(--u) * 38); width: calc(var(--u) * 140); }
.who { position: absolute; left: calc(var(--u) * 176); top: calc(var(--u) * 38); width: calc(var(--u) * 436); height: calc(var(--u) * 160); overflow: hidden; }
.who h2, .who p { overflow-wrap: anywhere; font-size: calc(var(--u) * var(--s)); text-align: start; }
.who h2 { font-weight: 800; }
.who [dir="auto"]:dir(rtl) { text-align: right; }
.class { margin-top: calc(var(--u) * 6); }
dl { position: absolute; left: calc(var(--u) * 176); top: calc(var(--u) * 206); width: calc(var(--u) * 290); }
dl div { display: flex; align-items: center; height: calc(var(--u) * 52); }
dl div + div { border-top: calc(var(--u) * 2) solid #d3dde8; }
dt { width: calc(var(--u) * 168); }
dd { font-weight: 800; }
.qr { position: absolute; left: calc(var(--u) * 480); top: calc(var(--u) * 186); width: calc(var(--u) * 132); height: calc(var(--u) * 132); }
.qr svg { display: block; width: 100%; height: 100%; }
.how { position: absolute; left: calc(var(--u) * 627); top: calc(var(--u) * 44); width: calc(var(--u) * 545); height: calc(var(--u) * 268); padding-left: calc(var(--u) * 28); border-left: calc(var(--u) * 2) solid #a8b4bc; font-size: calc(var(--u) * 23); }
ol { list-style: none; counter-reset: step; }
li { display: flex; align-items: center; gap: calc(var(--u) * 14); height: calc(var(--u) * 46); counter-increment: step; white-space: nowrap; }
li::before { content: counter(step); flex: none; width: calc(var(--u) * 30); height: calc(var(--u) * 30); border-radius: 50%; background: #5b6e78; color: #fff; font-weight: 700; font-size: calc(var(--u) * 19); display: grid; place-items: center; }
.or { width: calc(var(--u) * 170); margin: calc(var(--u) * 8) 0; border-radius: 99px; background: #e6ecf1; text-align: center; font-weight: 500; }
.logo { position: absolute; right: 0; bottom: 0; width: calc(var(--u) * 187); }
button { position: absolute; right: 0; top: calc(var(--u) * 142); padding: 0 calc(var(--u) * 28); height: max(24px, calc(var(--u) * 62)); border: max(1px, calc(var(--u) * 2)) solid #2a66dd; border-radius: 99px; background: #fff; color: #2a66dd; font: 600 max(11px, calc(var(--u) * 22))/1 Poppins, Arial, sans-serif; cursor: pointer; }
button:hover { background: #f3f8fe; }
button:focus-visible { outline: 3px solid #0d4fd6; outline-offset: 2px; }
@media print { button { display: none; } }
`;

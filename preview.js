import {writeFileSync} from 'node:fs';
import {drawing} from './drawing.js';
import {presets,analyze} from './core.js';

const model = presets['Near miss'];
const {worst,fix} = analyze(model);
const fixed = analyze({...model,b:fix}).worst;
const mechanism = drawing(model,52,1,'Nominal').replace('<svg ', '<svg x="463" y="0" width="737" height="400" ');
const banner = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 400" width="1200" height="400">
<title>Pivot Margin · Four-bar tolerance lab</title>
<rect width="1200" height="400" fill="#101d29"/>
${mechanism}
<g font-family="monospace" fill="#eaf7ff">
<text x="38" y="56" font-size="17" letter-spacing="2" fill="#44dfc3">FOUR-BAR TOLERANCE LAB</text>
<text x="36" y="128" font-family="sans-serif" font-weight="700" font-size="61">Pivot Margin</text>
<text x="40" y="177" font-size="21">Will it make a full turn?</text>
<text x="40" y="237" font-size="17" fill="#b8cbd6">WORST CASE     /     REDESIGN</text>
<text x="38" y="290" font-size="39" fill="#ff9567">${worst.margin} mm</text>
<text x="177" y="290" font-size="32">→</text>
<text x="224" y="290" font-size="39" fill="#44dfc3">+${fixed.margin} mm</text>
<text x="40" y="357" font-size="20" fill="#44dfc3">Open interactive lab ↗</text>
</g></svg>\n`;
writeFileSync('preview.svg',banner);

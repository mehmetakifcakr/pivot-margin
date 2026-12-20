import {keys, presets, analyze, tolerancePlan, extremes, sweep, EPS} from './core.js';
import {drawing, chart, mm} from './drawing.js';

const el = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
let p = {...presets['Near miss']};
let mode = params.get('view') === 'worst' ? 'worst' : 'nominal';
let branch = params.get('branch') === '-1' ? -1 : 1;
let result, rows, plan, timer;
const historyStack = [];
const names = ['Ground','Crank','Coupler','Rocker'];
if (params.has('angle')) el('angle').value = params.get('angle');
for (const [i,k] of keys.entries()) {
  const label = document.createElement('label');
  label.htmlFor = k;
  label.textContent = names[i];
  el('inputs').append(label);
  for (const key of [k,'t'+k]) {
    const input = document.createElement('input');
    input.id = key;
    input.type = 'number';
    input.step = 'any';
    input.min = key === k ? '1' : '0';
    input.setAttribute('aria-label', names[i] + (key===k?' length':' tolerance')+' in millimetres');
    el('inputs').append(input);
    if (params.has(key)) p[key] = Number(params.get(key));
    input.oninput = () => {
      historyStack.length = 0;
      p[key] = input.valueAsNumber;
      update();
    };
  }
}

function stop() {
  clearInterval(timer);
  timer = null;
  el('play').textContent = '▶';
  el('play').setAttribute('aria-label','Play sweep');
}

function frame() {
  const angle = Number(el('angle').value);
  const worst = extremes(p,angle).worst;
  const active = mode === 'worst';
  el('nominal').setAttribute('aria-pressed',String(!active));
  el('worst').setAttribute('aria-pressed',String(active));
  el('degrees').textContent = angle+'°';
  el('mechanism').innerHTML = drawing(active ? worst : p, angle, branch, active?'Worst at angle':'Nominal');
  el('chart').innerHTML = chart(rows,angle);
  el('readout').textContent = angle+'°  ·  Nominal '+mm(rows[angle][1])+' mm  /  Worst '+mm(worst.margin)+' mm  ·  '+worst.kind+' limit';
}

function update() {
  stop();
  el('notice').textContent = '';
  el('example').value = Object.keys(presets).find(name =>
    Object.keys(p).every(k=>p[k]===presets[name][k])) || 'Custom';
  try {
    result = analyze(p);
    el('error').textContent = '';
  } catch (error) {
    el('error').textContent = error.message;
  }
  const invalid = Boolean(el('error').textContent);
  el('report').hidden = el('viewer').hidden = invalid;
  el('share').disabled = el('csv').disabled = invalid;
  if (invalid) return;
  rows = sweep(p);
  const {nominal,worst,low,high,fix} = result;
  el('nom').textContent = mm(nominal)+' mm';
  el('min').textContent = mm(worst.margin)+' mm';
  el('verdict').className = worst.margin <= EPS ? 'warn' : '';
  el('verdict').textContent = worst.margin > EPS ? 'Full turn possible for every allowed set of lengths.' :
    (worst.margin < -EPS ? 'A gap of '+mm(-worst.margin)+' mm is possible' : 'A singular position is possible') +
    ' at '+worst.angle+'° ('+worst.kind+' limit).';
  el('inspect').textContent = 'Inspect worst case at '+worst.angle+'°';
  el('interval').textContent = low+EPS < high ?
    'For a full turn, keep the nominal coupler strictly between '+mm(low)+' and '+mm(high)+' mm.' :
    'Changing the coupler alone cannot provide a positive margin. Try a shorter crank or tighter tolerances.';
  el('apply').hidden = fix===null || Math.abs(fix-p.b)<EPS;
  el('apply').textContent = 'Try '+fix+' mm coupler';
  el('budget').hidden = worst.margin > EPS;
  plan = tolerancePlan(p);
  el('tighten').hidden = !plan;
  if (plan) {
    el('budgetNote').textContent = 'Cap tolerances at ±'+plan.cap+
      ' mm for a worst margin of +'+mm(plan.margin)+' mm. Tighter values stay unchanged.';
    el('tighten').textContent = 'Try ±'+plan.cap+' mm cap';
  } else {
    el('budgetNote').textContent = nominal <= EPS ?
      'Even the nominal design has no positive margin. Change the link lengths first.' :
      'No positive cap works in 0.01 mm steps. Try finer tolerances or change the link lengths.';
  }
  el('undo').hidden = historyStack.length === 0;
  frame();
}

function loadDesign(model) {
  p = {...model};
  for (const key of Object.keys(p)) el(key).value = p[key];
  update();
}
el('example').onchange = e => {
  historyStack.length = 0;
  mode = 'nominal';
  el('angle').value = 52;
  loadDesign(presets[e.target.value]);
};
el('inspect').onclick = () => {
  stop();
  mode='worst';
  el('angle').value=result.worst.angle;
  frame();
  el('viewer').scrollIntoView({block:'nearest'});
};
function tryDesign(model) {
  historyStack.push({...p});
  loadDesign(model);
}
el('apply').onclick = () => tryDesign({...p,b:result.fix});
el('tighten').onclick = () => tryDesign(plan.model);
el('undo').onclick = () => loadDesign(historyStack.pop());
for (const id of ['nominal','worst']) el(id).onclick = () => { mode=id; frame(); };
el('flip').onclick = () => { branch *= -1; frame(); };
el('angle').oninput = () => { stop(); frame(); };
el('chart').onclick = event => {
  stop();
  const rect = el('chart').getBoundingClientRect();
  el('angle').value = Math.round(((event.clientX-rect.left)*760/rect.width-54)/1.88);
  frame();
};
el('play').onclick = () => {
  if (timer) return stop();
  el('play').textContent = 'Ⅱ';
  el('play').setAttribute('aria-label','Pause sweep');
  timer = setInterval(()=>{
    el('angle').value = (Number(el('angle').value)+2)%360;
    frame();
  },45);
};
el('share').onclick = async () => {
  const url = new URL(location.href);
  url.search = new URLSearchParams({...p,angle:el('angle').value,branch,view:mode});
  try {
    await navigator.clipboard.writeText(url.href);
    el('notice').textContent = 'Design link copied.';
  } catch {
    el('notice').textContent = url.href;
  }
};
el('csv').onclick = () => {
  const header = ['angle_deg','nominal_mm','worst_mm','fold_mm','reach_mm',...Object.keys(p),'witness_g','witness_a','witness_b','witness_c'];
  const lines = rows.map(row=>{
    const {worst} = extremes(p,row[0]);
    return [...row,...Object.values(p),...keys.map(k=>worst[k])].join(',');
  });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([[header.join(','),...lines].join('\n')],{type:'text/csv'}));
  link.download = 'pivot-margin.csv';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
};
loadDesign(p);

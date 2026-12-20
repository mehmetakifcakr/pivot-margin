// Lengths are pin-centre distances in mm, angles are in degrees.
// Keys: g = fixed span, a = crank, b = coupler, c = rocker.
export const keys = ['g', 'a', 'b', 'c'];
export const EPS = 1e-8;
export const presets = {
  'Near miss': {g: 120, a: 35, b: 95, c: 61, tg: 0.5, ta: 0.5, tb: 0.5, tc: 0.5},
  'Folding limit': {g: 100, a: 45, b: 130, c: 76, tg: 1, ta: 0.5, tb: 1, tc: 0.5},
  'Wide margin': {g: 110, a: 28, b: 98, c: 70, tg: 0.2, ta: 0.3, tb: 0.2, tc: 0.3}
};

export function validate(p) {
  for (const k of keys) {
    const length = p[k], tol = p['t' + k];
    if (!Number.isFinite(length) || length < 1 || length > 1000 ||
        !Number.isFinite(tol) || tol < 0 || tol >= length) {
      throw new RangeError('Use lengths from 1 to 1000 mm and nonnegative tolerances smaller than each length.');
    }
  }
}

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const radians = angle => angle * Math.PI / 180;
const limits = (p, k) => [p[k] - p['t' + k], p[k] + p['t' + k]];

// Exact extrema of the diagonal over the ground/crank rectangle.
// The squared distance is convex. A minimum occurs on an edge
// (at 0 degrees the line g=a can intersect a whole interval).
export function extremes(p, angle) {
  const cos = Math.cos(radians(angle)), sin = Math.sin(radians(angle));
  const [gl, gh] = limits(p, 'g'), [al, ah] = limits(p, 'a');
  const [bl, bh] = limits(p, 'b'), [cl, ch] = limits(p, 'c');
  const pairs = [];
  for (const g of [gl, gh]) {
    pairs.push([g, al], [g, ah], [g, clamp(g*cos, al, ah)]);
  }
  for (const a of [al, ah]) pairs.push([clamp(a*cos, gl, gh), a]);
  const distances = pairs.map(([g, a]) => ({g, a, d: Math.hypot(g-a*cos, a*sin)}));
  const near = distances.reduce((x,y) => x.d <= y.d ? x : y);
  const far = distances.reduce((x,y) => x.d >= y.d ? x : y);
  const [b,c] = bh-cl >= ch-bl ? [bh,cl] : [bl,ch];
  const fold = {kind:'fold', margin:near.d-Math.abs(b-c), g:near.g, a:near.a, b,c};
  const reach = {kind:'reach', margin:bl+cl-far.d, g:far.g, a:far.a, b:bl, c:cl};
  return {fold, reach, worst:fold.margin < reach.margin ? fold : reach};
}

export function analyze(p) {
  validate(p);
  const fold = {...extremes(p,0).fold, angle:0};
  const reach = {...extremes(p,180).reach, angle:180};
  const nominal = Math.min(Math.abs(p.g-p.a)-Math.abs(p.b-p.c), p.b+p.c-p.g-p.a);
  const worst = fold.margin <= reach.margin ? fold : reach;
  // Solve the strict triangle inequalities for the nominal coupler length.
  const nearest = Math.max(0, Math.abs(p.g-p.a)-p.tg-p.ta);
  const farthest = p.g+p.a+p.tg+p.ta;
  const low = Math.max(farthest-p.c, p.c-nearest) + p.tb+p.tc;
  const high = p.c+nearest-p.tb-p.tc;
  const candidate = Math.round(clamp((low+high)/2, 1, 1000)*100)/100;
  const fix = candidate > low+EPS && candidate < high-EPS ? candidate : null;
  return {nominal, worst, reach, fold, low, high, fix};
}

// Largest common cap on the 0.01 mm grid. A smaller cap can only
// remove possible assemblies, so feasibility is monotone.
export function tolerancePlan(p) {
  const {nominal, worst} = analyze(p);
  if (nominal <= EPS || worst.margin > EPS) return null;

  function capped(cap) {
    const model = {...p};
    for (const k of keys) model['t'+k] = Math.min(p['t'+k], cap);
    return model;
  }

  let pass = 0;
  let fail = Math.ceil(100 * Math.max(...keys.map(k => p['t'+k])));
  while (fail - pass > 1) {
    const step = Math.floor((pass + fail) / 2);
    if (analyze(capped(step / 100)).worst.margin > EPS) pass = step;
    else fail = step;
  }
  if (pass === 0) return null;
  const cap = pass / 100;
  const model = capped(cap);
  return {cap, model, margin:analyze(model).worst.margin};
}

export function pose({g,a,b,c}, angle, branch=1) {
  const x = a*Math.cos(radians(angle)), y = a*Math.sin(radians(angle));
  const d = Math.hypot(g-x,y);
  const base = {A:[0,0], B:[x,y], D:[g,0]};
  const margin = Math.min(d-Math.abs(b-c), b+c-d);
  if (d < EPS) return {...base, margin, coincident:true};
  const u = (g-x)/d, v = -y/d;
  const along = (s,h=0) => [x+s*u-h*v,y+s*v+h*u];
  if (margin < -EPS) {
    const inner = d < Math.abs(b-c);
    const tipB = along(inner && c>b ? -b : b);
    const tipD = along(d+(inner && b>c ? c : -c));
    return {...base, margin, tipB, tipD};
  }
  const foot = (d*d+b*b-c*c)/(2*d);
  return {...base, margin, C:along(foot, branch*Math.sqrt(Math.max(0,b*b-foot*foot)))};
}

export function sweep(p) {
  validate(p);
  return Array.from({length:361}, (_,angle) => {
    const {fold,reach,worst} = extremes(p,angle);
    return [angle, pose(p,angle).margin, worst.margin, fold.margin, reach.margin];
  });
}

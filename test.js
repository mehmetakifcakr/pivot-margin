import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analyze, tolerancePlan, EPS, extremes, pose, sweep, presets, keys} from './core.js';
import {drawing, chart} from './drawing.js';

const demo = presets['Near miss'];
const close = (x,y) => assert.ok(Math.abs(x-y)<1e-7, x+' vs '+y);
const distance = (p,q) => Math.hypot(p[0]-q[0], p[1]-q[1]);

test('a nominally rotating crank can fail at extension', () => {
  const r = analyze(demo);
  assert.deepEqual([r.nominal,r.worst.angle,r.worst.margin,r.low,r.high,r.fix],[1,180,-1,96,144,120]);
  const q = pose(r.worst,180);
  close(distance(q.tipB,q.tipD),1);
  close(analyze({...demo,b:r.fix}).worst.margin,24);
});

test('cap keeps the original geometry and avoids a singular endpoint', () => {
  const p = Object.freeze({...demo});
  const {cap,model,margin} = tolerancePlan(p);
  assert.equal(cap,0.24);
  close(margin,0.04);
  assert.deepEqual(model,{...demo,tg:0.24,ta:0.24,tb:0.24,tc:0.24});
  close(analyze({...demo,tg:0.25,ta:0.25,tb:0.25,tc:0.25}).worst.margin,0);
  assert.equal(tolerancePlan(model),null);
});

test('a common cap never loosens tight or exact dimensions', () => {
  const p = {...presets['Folding limit'], tg:0, ta:0.1};
  const {cap,model,margin} = tolerancePlan(p);
  assert.equal(cap,0.44);
  assert.deepEqual(model,{...p,tb:0.44,tc:0.44});
  close(margin,0.02);
});

test('skip already passing, nominally impossible and sub-grid cases', () => {
  for (const p of [presets['Wide margin'],{...demo,b:93},{...demo,b:94},
                   {...demo,b:94.04},{...demo,g:35,b:61}]) {
    assert.equal(tolerancePlan(p),null);
  }
});

test('threshold matches an exhaustive search across unequal tolerance budgets', () => {
  for (const base of [demo, presets['Folding limit']]) {
    for (let i=0;i<21;i++) {
      const p = {...base,tg:i/20,ta:0.7,tb:0.35,tc:0.2};
      let best = null;
      for (let s=1;s<=100;s++) {
        const candidate = {...p};
        for (const k of keys) candidate['t'+k] = Math.min(s/100,p['t'+k]);
        if (analyze(candidate).worst.margin > EPS) best = s/100;
      }
      assert.equal(tolerancePlan(p).cap,best);
    }
  }
});

test('folding failure has a reproducible witness', () => {
  const w = analyze(presets['Folding limit']).worst;
  assert.equal(w.angle,0);
  close(w.margin,-2);
  const q = pose(w,0);
  close(distance(q.tipB,q.tipD),2);
});

test('both interval endpoints are singular', () => {
  for (const b of [96,144]) close(analyze({...demo,b}).worst.margin,0);
});

test('coincident centres and overlapping intervals', () => {
  const p = {...demo,g:35.3,b:61};
  assert.equal(analyze(p).fix,null);
  const s = extremes(p,0).fold;
  close(s.g,s.a);
  assert.ok(pose(s,0).coincident);
});

test('minimum diagonal can occur inside an edge', () => {
  const p = {...demo,g:100,tg:0,a:84,ta:7};
  const w = extremes(p,30).fold;
  close(w.a,100*Math.cos(Math.PI/6));
  close(w.margin,50-Math.abs(w.b-w.c));
});

test('both branches preserve link lengths for a full cycle', () => {
  const p = presets['Wide margin'];
  for (const branch of [-1,1]) {
    for(let i=0;i<=360;i++) {
      const {A,B,C,D} = pose(p,i,branch);
      close(distance(A,B),p.a);
      close(distance(B,C),p.b);
      close(distance(C,D),p.c);
    }
  }
});

test('zero tolerances make both curves coincide', () => {
  const rows=sweep({...demo,tg:0,ta:0,tb:0,tc:0});
  assert.equal(rows.length,361);
  for(const [,nom,worst] of rows) close(nom,worst);
});

test('independent random assemblies respect the analytical bound', () => {
  let seed = 372;
  function random() {
    seed = (Math.imul(1664525,seed)+1013904223)>>>0;
    return seed/4294967296;
  }
  for (let i=0;i<400;i++) {
    const p = {};
    for (const k of keys) {
      p[k]=10+random()*190;
      p['t'+k]=random()*9;
    }
    const r=analyze(p);
    if (r.fix !== null) assert.ok(analyze({...p,b:r.fix}).worst.margin>0);
    for (let j=0;j<25;j++) {
      const angle=random()*360;
      const [g,a,b,c]=keys.map(k=>p[k]+(2*random()-1)*p['t'+k]);
      const diagonal=Math.sqrt(g*g+a*a-2*g*a*Math.cos(angle*Math.PI/180));
      const observed=Math.min(diagonal+b-c,diagonal+c-b,b+c-diagonal);
      const w=extremes(p,angle).worst;
      assert.ok(observed+1e-7>=w.margin);
      assert.ok(w.margin+1e-7>=r.worst.margin);
      close(pose(w,angle).margin,w.margin);
    }
  }
});

test('reject invalid dimensions', () => {
  for (const patch of [{a:0},{tg:-1},{tc:61},{b:NaN},{g:Infinity}]) {
    assert.throws(()=>analyze({...demo,...patch}),RangeError);
  }
});

test('drawings remain finite at singular and separated positions', () => {
  for (const p of [demo,{...demo,g:35},{...demo,b:1},analyze(demo).worst]) {
    for (const angle of [0,180,360]) {
      assert.doesNotMatch(drawing(p,angle,1,'Test'),/NaN|Infinity/);
    }
  }
  assert.doesNotMatch(chart(sweep(demo),52),/NaN|Infinity/);
});

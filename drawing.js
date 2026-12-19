import {pose, EPS, keys} from './core.js';

export const mm = n => (Math.abs(n) < EPS ? '0' : Number(n.toPrecision(8)).toString());
const colors = ['#8799a7','#ff8552','#44dfc3','#b6a0ff'];
const line = (a,b,stroke,width,dash='') =>
  `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-dasharray="${dash || 'none'}"/>`;
const circle = ([x,y],r,fill,stroke='none',w=1) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
const label = (x,y,s,color='#dce9ee',size=13,anchor='middle') =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="monospace" font-size="${size}" fill="${color}">${s}</text>`;

export function drawing(model, angle, branch, mode) {
  const q = pose(model,angle,branch);
  const span = Math.max(model.g+model.a,model.c,model.b);
  const scale = Math.min(600/(model.g+model.a), 220/span);
  // Fit the actual geometry, keeping the same frame throughout a revolution.
  const cloud = [[-model.a,0],[model.a,0],[0,model.a],[0,-model.a],q.D];
  let trace = '';
  const samples = [];
  for (let i=0;i<=360;i+=2) {
    const point = pose(model,i,branch);
    cloud.push(...[point.C,point.tipB,point.tipD].filter(Boolean));
    samples.push(point.C);
  }
  cloud.push(...[q.C,q.tipB,q.tipD].filter(Boolean));
  const xs = cloud.map(p=>p[0]), ys = cloud.map(p=>p[1]);
  const left=Math.min(...xs), right=Math.max(...xs), top=Math.max(...ys), bottom=Math.min(...ys);
  const k = Math.min(632/(right-left), 282/(top-bottom), scale*4);
  const map = ([x,y]) => [380+(x-(left+right)/2)*k, 205-(y-(top+bottom)/2)*k];
  const A=map(q.A), B=map(q.B), D=map(q.D);
  let pen = 'M';
  for (const sample of samples) {
    if (!sample) { pen='M'; continue; }
    trace += pen + map(sample).map(x=>x.toFixed(2)).join(' ');
    pen='L';
  }
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 410" role="img" aria-label="Four-bar linkage at ${angle} degrees, ${mode}">
  <defs><pattern id="dots" width="19" height="19" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#304251"/></pattern></defs>
  <rect width="760" height="410" fill="#101d29"/><rect width="760" height="410" fill="url(#dots)"/>
  <path d="${trace}" stroke="#b6a0ff" stroke-width="1.5" opacity=".65" fill="none" stroke-dasharray="4 5"/>`;
  svg += circle(A,model.a*k,'none','#8e624e',1.4);
  svg += line(A,D,colors[0],2,'6 7');
  for (const [x,y] of [A,D]) {
    svg += `<path d="M${x} ${y-7}l-20 29h40Z" fill="#445969" stroke="#8fa6b4"/>`;
    svg += line([x-23,y+23],[x+23,y+23],'#9bafbb',2);
  }
  const bar = (a,b,i) => line(a,b,'#07121a',25)+line(a,b,colors[i],20)+line(a,b,'#101d29',5);
  svg += bar(A,B,1);
  if (!q.coincident) {
    const end = map(q.C || q.tipB), start = map(q.C || q.tipD);
    svg += bar(D,start,3)+bar(B,end,2);
    if (!q.C) {
      svg += line(end,start,'#ff6673',4,'4 4');
      for (const pt of [end,start]) svg += circle(pt,7,'#101d29','#ff6673',3);
    }
  }
  const joints = [A,B,q.C && map(q.C),D];
  joints.forEach((point,i) => {
    if (!point) return;
    svg += circle(point,11,'#d9e5eb','#07121a',3)+circle(point,5,'#182a36');
    svg += label(point[0]+(i<2?-18:18),point[1]-15,'ABCD'[i],'#ffffff',15);
  });
  if (q.margin < -EPS && !q.coincident) {
    const left = (q.tipB[1] + q.tipD[1]) / 2 > 0 ? 308 : 62;
    svg += `<g transform="translate(380 ${left})">
      <rect x="-117" y="-23" width="234" height="46" rx="9" fill="#07121a" stroke="#8f5153"/>
      ${line([-98,0],[-76,0],colors[2],9)}
      ${line([76,0],[98,0],colors[3],9)}
      ${label(0,5,mm(-q.margin)+' mm gap','#ff997d',14)}
    </g>`;
  }
  const status = q.coincident?'Coincident centres':q.margin < -EPS ? 'Cannot close':
    q.margin <= EPS ? 'Toggle position':'Closed';
  svg += label(25,31,mode.toUpperCase()+'   /   '+mm(angle)+'°','#b8cbd6',14,'start');
  svg += label(735,31,status,q.margin<=EPS?'#ff997d':'#44dfc3',15,'end');
  ['Ground','Crank','Coupler','Rocker'].forEach((name,i) => {
    const x=26+i*183;
    svg += line([x,382],[x+13,382],colors[i],5)+label(x+23,387,name+' '+Number(model[keys[i]].toFixed(3))+' mm',colors[i],13,'start');
  });
  return svg+'</svg>';
}

export function chart(rows,angle) {
  const values = rows.flatMap(r=>r.slice(1,3));
  const low=Math.min(-1,...values), high=Math.max(1,...values);
  const X = a=>54+a*1.88, Y=m=>116-98*(m-low)/(high-low);
  let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 150" role="img" aria-label="Closure margins by crank angle in millimetres">';
  svg += `<rect x="54" y="${Y(0)}" width="676.8" height="${116-Y(0)}" fill="#ffe5dc"/>`;
  for (const m of [high,0,low]) {
    svg += line([54,Y(m)],[X(360),Y(m)],m===0?'#ba735f':'#dbe2e2',1);
    if (m===0 || Math.abs(Y(m)-Y(0))>14) svg+=label(47,Y(m)+4,Number(m.toFixed(1)),'#536572',12,'end');
  }
  for(let a=0;a<=360;a+=60) svg+=label(X(a),139,a+'°','#536572',13);
  for(const [i,color] of [[1,'#9c8ddc'],[2,'#007c70']]){
    const points=rows.map(r=>X(r[0]).toFixed(2)+','+Y(r[i]).toFixed(2)).join(' ');
    svg+=`<polyline fill="none" stroke="${color}" stroke-width="2.5" points="${points}"/>`;
  }
  svg+=line([X(angle),12],[X(angle),117],'#213947',1.5,'3 3');
  svg+=circle([X(angle),Y(rows[angle][2])],5,'#007c70','#fff',2);
  return svg+'</svg>';
}

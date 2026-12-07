/* CT Measurement Studio · Offline statistical charts · v1.0 */
(function (global) {
  'use strict';
  const C = {
    blue: 'var(--chart-blue,#007bc0)', teal: 'var(--chart-teal,#18837e)',
    purple: 'var(--chart-purple,#9166be)', amber: 'var(--chart-amber,#bd862f)',
    muted: 'var(--muted,#71808e)', line: 'var(--line,#e4e9ed)',
    ink: 'var(--ink,#20303f)', surface: 'var(--surface,#ffffff)',
    red: 'var(--red,#c74b52)'
  };
  const palette = [C.blue, C.teal, C.purple, C.amber, '#66849d', '#bd6991', '#5f9a79', '#99896b'];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
  const positive = v => typeof v === 'number' && Number.isFinite(v) && v > 0;
  const num = (v, digits = 2) => Number.isFinite(v) ? v.toLocaleString('en-US', {minimumFractionDigits:digits, maximumFractionDigits:digits}) : '—';
  const short = v => Math.abs(v) >= 1000 ? num(v,0) : Math.abs(v) >= 10 ? num(v,1) : num(v,2);
  const recordsArray = records => Array.isArray(records) ? records : [];
  const validRecords = records => recordsArray(records).filter(r => r && !r.excluded && positive(r.ct));
  function quantile(sorted, p) {
    if (!sorted.length) return null;
    const i = (sorted.length - 1) * p, lower = Math.floor(i), upper = Math.ceil(i);
    return sorted[lower] + (sorted[upper] - sorted[lower]) * (i - lower);
  }
  function stats(records, config = {}) {
    const all = recordsArray(records), rows = validRecords(all), values = rows.map(r => r.ct), sorted = values.slice().sort((a,b) => a-b);
    const n = rows.length, mean = n ? values.reduce((sum,v) => sum+v,0)/n : null;
    const sd = n > 1 ? Math.sqrt(values.reduce((sum,v) => sum+(v-mean)*(v-mean),0)/(n-1)) : null;
    const q1 = quantile(sorted,.25), q3 = quantile(sorted,.75), iqr = n ? q3-q1 : null;
    const passCount = positive(config.target) ? values.filter(v => v <= config.target).length : null;
    return {
      n, total: all.length, excluded: all.filter(r => r && r.excluded).length,
      invalid: all.filter(r => !r || !positive(r.ct)).length,
      mean, min:n?sorted[0]:null, max:n?sorted[n-1]:null,
      median:quantile(sorted,.5), sd, q1, q3, iqr,
      cv:n>1&&mean>0 ? 100*sd/mean : null,
      passCount, passRate:n&&passCount!==null ? 100*passCount/n : null,
      capacity:n&&mean>0 ? 3600/mean : null,
      targetCapacity:positive(config.target) ? 3600/config.target : null,
      improvement:n&&positive(config.baseline) ? 100*(config.baseline-mean)/config.baseline : null,
      sum:n?values.reduce((sum,v)=>sum+v,0):0
    };
  }
  const descriptions = {
    trend:'按测量顺序展示每次 CT。实线为有效记录，× 为已剔除记录；平均线仅使用有效记录。目标 CT 由测量设置给定。',
    histogram:'展示有效 CT 在各时间区间内的频数。区间左闭右开，最后一区间包含右端点；柱高表示测量次数。',
    steps:'仅使用未剔除、步骤名称和顺序与当前设置完全一致且步骤时间之和与 CT 一致的完整循环；各柱表示该步骤的平均耗时。未逐步测量时不推算步骤时间。',
    box:'四分位数采用排序样本的线性插值（位置为 (n−1)×p）。箱体为 Q1 至 Q3，中线为中位数；须延伸至 1.5×IQR 范围内最远的样本，范围外样本单独标出。单个样本不能用于判断波动。',
    comparison:'参考基准由用户手动填写，并非自动生成的改善前实测数据。CT 变化率 =（参考基准 − 当前平均 CT）÷参考基准；正值表示 CT 缩短。',
    capacity:'理论产能 = 3600÷平均 CT，目标理论产能 = 3600÷目标 CT。按每循环 1 件计算；不含停机、换型、良率和人员配置损失，因此不等同于实际产能。'
  };
  function svg(label, body, W, H) {
    return `<svg xmlns="http://www.w3.org/2000/svg" class="ct-chart" viewBox="0 0 ${W} ${H}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${esc(label)}" style="display:block;font-family:inherit;overflow:visible"><title>${esc(label)}</title>${body}</svg>`;
  }
  function text(x,y,value,{fill=C.muted,size=12,weight=400,anchor='start',extra=''}={}) {
    return `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" ${extra}>${esc(value)}</text>`;
  }
  function line(x1,y1,x2,y2,color=C.line,width=1,dash='') {
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${width}"${dash?` stroke-dasharray="${dash}"`:''}/>`;
  }
  function hit(tip,content,extra='') {
    return `<g class="chart-hit" tabindex="0" role="img" aria-label="${esc(tip.replace(/\n/g,'，'))}" data-tip="${esc(tip).replace(/\n/g,'&#10;')}" ${extra}><title>${esc(tip)}</title>${content}</g>`;
  }
  function empty(title, hint, W=600, H=230) {
    const compact=H<180,cx=W/2,cy=compact?H*.26:H/2-28,k=compact?.7:1;
    const titleY=compact?H*.59:cy+46,hintY=compact?H*.81:cy+70;
    const titleSize=Math.min(compact?13:15,(W-24)/Math.max(1,title.length)),hintSize=Math.min(compact?10.5:12,(W-24)/Math.max(1,hint.length));
    return svg(title,`<g stroke="${C.line}" stroke-width="3" stroke-linecap="round" transform="translate(${cx},${cy}) scale(${k})"><line x1="-24" y1="12" x2="-24" y2="1"/><line x1="-8" y1="12" x2="-8" y2="-12"/><line x1="8" y1="12" x2="8" y2="-4"/><line x1="24" y1="12" x2="24" y2="-22"/></g>${text(cx,titleY,title,{fill:C.ink,size:titleSize,weight:600,anchor:'middle'})}${text(cx,hintY,hint,{size:hintSize,anchor:'middle'})}`,W,H);
  }
  function niceStep(v) {
    if (!(v>0)) return 1;
    const exp = Math.pow(10,Math.floor(Math.log10(v))), fraction=v/exp;
    return (fraction<=1?1:fraction<=2?2:fraction<=2.5?2.5:fraction<=5?5:10)*exp;
  }
  function domain(values, zero=false, count=4) {
    const vals=values.filter(Number.isFinite);
    let lo=vals.length?Math.min(...vals):0, hi=vals.length?Math.max(...vals):1;
    if(zero) lo=0;
    let range=hi-lo;
    if(range<1e-9) { const pad=Math.max(Math.abs(hi)*.08,.1); lo=zero?0:Math.max(0,lo-pad); hi+=pad; range=hi-lo; }
    if(!zero) {const pad=range*.12;lo=Math.max(0,lo-pad);hi+=pad;}
    else hi=hi>0?hi*1.12:1;
    const step=niceStep((hi-lo)/count);lo=Math.floor(lo/step)*step;hi=Math.ceil(hi/step)*step;
    if(hi<=lo)hi=lo+step;
    const ticks=[];for(let v=lo;v<=hi+step*.001&&ticks.length<12;v+=step)ticks.push(Number(v.toPrecision(12)));
    return {lo,hi,ticks};
  }
  function trend(records,config,o) {
    const rows=recordsArray(records).filter(r=>r&&positive(r.ct)), s=stats(records,config), W=o.width||600,H=o.height||230;
    if(!rows.length)return empty('开始记录第一组 CT','每次计次，趋势图都会自动更新',W,H);
    const compact=H<180,pad={l:W<350?39:48,r:18,t:28,b:compact?25:35}, pw=W-pad.l-pad.r,ph=H-pad.t-pad.b;
    const d=domain([...rows.map(r=>r.ct),s.mean,positive(config.target)?config.target:null],false,compact?3:4);
    const x=i=>pad.l+(rows.length===1?pw/2:i*pw/(rows.length-1)), y=v=>pad.t+(d.hi-v)*ph/(d.hi-d.lo);
    let b=text(pad.l,14,'CT / s',{size:11});
    const legend=[{label:'CT',color:C.blue,dash:''},...(s.n?[{label:'平均',color:C.purple,dash:'2 3'}]:[]),...(positive(config.target)?[{label:'目标',color:C.teal,dash:'4 3'}]:[])];
    const legendW=W<350?49:61,legendStart=W-pad.r-legend.length*legendW;
    legend.forEach((v,i)=>{const lx=legendStart+i*legendW;b+=line(lx,10,lx+15,10,v.color,1.8,v.dash)+text(lx+20,14,v.label,{size:10});});
    d.ticks.forEach(v=>{b+=line(pad.l,y(v),W-pad.r,y(v))+text(pad.l-10,y(v)+4,short(v),{size:11,anchor:'end'});});
    const indices=[...new Set(Array.from({length:Math.min(6,rows.length)},(_,i)=>Math.round(i*(rows.length-1)/Math.max(1,Math.min(6,rows.length)-1))))];
    indices.forEach(i=>b+=text(x(i),H-12,`#${rows[i].seq??i+1}`,{size:11,anchor:'middle'}));
    if(positive(config.target))b+=hit(`目标 CT\n${num(config.target)} s`,line(pad.l,y(config.target),W-pad.r,y(config.target),C.teal,1.3,'5 5'));
    if(s.n)b+=hit(`有效样本平均 CT\n${num(s.mean)} s · ${s.n} 次`,line(pad.l,y(s.mean),W-pad.r,y(s.mean),C.purple,1.3,'2 4'));
    const pts=rows.map((r,i)=>({r,i})).filter(v=>!v.r.excluded);
    if(pts.length>1){
      const path=pts.map(({r,i},idx)=>`${idx?'L':'M'}${x(i)},${y(r.ct)}`).join(' ');
      b+=`<path d="${path} L${x(pts[pts.length-1].i)},${pad.t+ph} L${x(pts[0].i)},${pad.t+ph} Z" fill="${C.blue}" opacity=".055"/>`;
      b+=`<path d="${path}" fill="none" stroke="${C.blue}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    rows.forEach((r,i)=>{
      const px=x(i),py=y(r.ct), delta=positive(config.target)?r.ct-config.target:null;
      let tip=`第 ${r.seq??i+1} 次\nCT ${num(r.ct)} s`;
      if(delta!==null)tip+=`\n${delta<=0?'目标内':'超出目标'} ${num(Math.abs(delta))} s`;
      if(r.excluded)tip+='\n已剔除 · 不参与统计';
      if(r.note)tip+=`\n${r.note}`;
      let mark=`<circle cx="${px}" cy="${py}" r="10" fill="transparent"/>`;
      if(r.excluded)mark+=line(px-4,py-4,px+4,py+4,C.muted,2)+line(px-4,py+4,px+4,py-4,C.muted,2);
      else mark+=`<circle cx="${px}" cy="${py}" r="${rows.length>100?2:3.6}" fill="${positive(config.target)&&r.ct>config.target?C.amber:C.blue}" stroke="${C.surface}" stroke-width="1.5"/>`;
      b+=hit(tip,mark);
    });
    return svg('CT 波动趋势',b,W,H);
  }
  function histogram(records,config,o) {
    const rows=validRecords(records),s=stats(records,config),W=o.width||600,H=o.height||230;
    if(!s.n)return empty('等待有效测量数据','记录 CT 后查看时间分布',W,H);
    const count=s.min===s.max?1:Math.max(3,Math.min(10,Math.ceil(Math.sqrt(s.n))));
    let start=s.min,end=s.max;
    if(start===end){const padding=Math.max(.05,start*.015);start=Math.max(0,start-padding);end+=padding;}
    const binWidth=(end-start)/count,bins=Array.from({length:count},(_,i)=>({lo:start+i*binWidth,hi:start+(i+1)*binWidth,n:0}));
    rows.forEach(r=>bins[Math.min(count-1,Math.floor((r.ct-start)/binWidth))].n++);
    const compact=H<180,pad={l:W<320?33:43,r:14,t:compact?30:29,b:compact?25:36},pw=W-pad.l-pad.r,ph=H-pad.t-pad.b,maxN=Math.max(...bins.map(v=>v.n));
    const step=Math.max(1,Math.ceil(maxN/(compact?3:4))),ymax=Math.ceil(maxN/step)*step,y=n=>pad.t+ph-n/ymax*ph;
    let b=text(pad.l,14,'频数 / 次',{size:11});
    for(let n=0;n<=ymax;n+=step)b+=line(pad.l,y(n),W-pad.r,y(n))+text(pad.l-10,y(n)+4,String(n),{anchor:'end',size:11});
    bins.forEach((bin,i)=>{
      const gap=count>6?5:8,bw=pw/count-gap,bx=pad.l+i*pw/count+gap/2,by=y(bin.n),bh=pad.t+ph-by;
      b+=hit(`CT 分布\n[${num(bin.lo)}, ${num(bin.hi)}${i===count-1?']':')'} s\n${bin.n} 次 · ${num(100*bin.n/s.n,1)}%`,
        `<rect x="${bx}" y="${by}" width="${bw}" height="${Math.max(bh,1)}" rx="4" fill="${C.blue}" opacity="${.48+.42*bin.n/Math.max(1,maxN)}"/>`+
        (bin.n?text(bx+bw/2,by-6,String(bin.n),{fill:C.ink,size:11,weight:600,anchor:'middle'}):''));
    });
    const labelCount=Math.min(4,count);
    for(let i=0;i<=labelCount;i++){const ratio=i/labelCount;b+=text(pad.l+pw*ratio,H-13,num(start+(end-start)*ratio,1),{size:11,anchor:i===0?'start':i===labelCount?'end':'middle'});}
    b+=text(W-14,14,'s',{anchor:'end',size:11});
    return svg('CT 分布直方图',b,W,H);
  }
  function steps(records,config,o) {
    const W=o.width||600,H=o.height||230,names=Array.isArray(config.steps)?config.steps:[];
    const rows=validRecords(records).filter(r=>Array.isArray(r.steps)&&r.steps.length===names.length&&names.length>0&&r.steps.every((v,i)=>v&&v.name===names[i]&&positive(v.seconds))&&Math.abs(r.steps.reduce((sum,v)=>sum+v.seconds,0)-r.ct)<=Math.max(.02,r.ct*.0001));
    if(!rows.length)return empty('尚无分步骤记录','切换「分步骤」并完成一个完整循环',W,H);
    const values=names.map((name,i)=>({name,seconds:rows.reduce((sum,r)=>sum+r.steps[i].seconds,0)/rows.length}));
    const sum=values.reduce((s,v)=>s+v.seconds,0),max=Math.max(...values.map(v=>v.seconds));
    const compact=H<180,pad={l:Math.min(108,W*.25),r:compact?64:88,t:compact?19:23,b:compact?18:24},pw=W-pad.l-pad.r,ph=H-pad.t-pad.b,rowH=ph/values.length,bh=Math.min(24,rowH*.58),fs=Math.min(compact?10.5:12,Math.max(8,rowH*.75));
    let b=text(W-8,11,`${rows.length} 个完整循环`,{size:compact?10:11,anchor:'end'});
    values.forEach((v,i)=>{
      const yy=pad.t+(i+.5)*rowH,bw=Math.max(1,v.seconds/max*pw),maxChars=Math.max(3,Math.floor((pad.l-10)/fs)),label=v.name.length>maxChars?v.name.slice(0,maxChars-1)+'…':v.name;
      b+=hit(`${v.name}\n平均 ${num(v.seconds)} s\n占完整循环 ${num(v.seconds/sum*100,1)}%\n样本 ${rows.length} 次`,
        text(pad.l-8,yy+fs*.35,label,{fill:C.ink,size:fs,anchor:'end'})+
        `<rect x="${pad.l}" y="${yy-bh/2}" width="${pw}" height="${bh}" rx="${Math.min(6,bh/2)}" fill="${C.line}" opacity=".55"/>`+
        `<rect x="${pad.l}" y="${yy-bh/2}" width="${bw}" height="${bh}" rx="${Math.min(6,bh/2)}" fill="${palette[i%palette.length]}"/>`+
        text(W-4,yy+fs*.35,`${num(v.seconds)} s`,{fill:C.ink,size:fs,weight:600,anchor:'end'}));
    });
    b+=text(pad.l,H-3,`完整循环均值 ${num(sum)} s`,{size:compact?10:11});
    return svg('工序步骤时间构成',b,W,H);
  }
  function box(records,config,o) {
    const rows=validRecords(records),s=stats(records,config),W=o.width||600,H=o.height||230;
    if(!s.n)return empty('等待有效测量数据','箱线图展示集中程度与离群样本',W,H);
    const values=rows.map(r=>r.ct).sort((a,b)=>a-b),fenceLo=s.q1-1.5*s.iqr,fenceHi=s.q3+1.5*s.iqr,inliers=values.filter(v=>v>=fenceLo&&v<=fenceHi),low=inliers[0],high=inliers[inliers.length-1];
    const compact=H<180,pad={l:W<320?25:35,r:W<320?22:30,t:34,b:compact?36:43},d=domain(values,false,W<320?3:4),pw=W-pad.l-pad.r,x=v=>pad.l+(v-d.lo)/(d.hi-d.lo)*pw,cy=H*.43,bh=Math.min(48,H*.24);
    let b=text(pad.l,15,`${s.n} 个有效样本`,{size:11})+text(W-pad.r,15,'CT / s',{size:11,anchor:'end'});
    d.ticks.forEach(v=>b+=line(x(v),cy-bh,x(v),H-pad.b,C.line,1,'3 5')+text(x(v),H-pad.b+20,short(v),{size:11,anchor:'middle'}));
    b+=line(x(low),cy,x(high),cy,C.blue,2)+line(x(low),cy-13,x(low),cy+13,C.blue,2)+line(x(high),cy-13,x(high),cy+13,C.blue,2);
    b+=hit(`四分位区间\nQ1 ${num(s.q1)} s\n中位数 ${num(s.median)} s\nQ3 ${num(s.q3)} s\nIQR ${num(s.iqr)} s`,
      `<rect x="${x(s.q1)}" y="${cy-bh/2}" width="${Math.max(2,x(s.q3)-x(s.q1))}" height="${bh}" rx="6" fill="${C.blue}" fill-opacity=".15" stroke="${C.blue}" stroke-width="1.8"/>`+
      line(x(s.median),cy-bh/2,x(s.median),cy+bh/2,C.blue,3));
    b+=hit(`最短有效 CT\n${num(s.min)} s\n下须 ${num(low)} s`,`<circle cx="${x(low)}" cy="${cy}" r="10" fill="transparent"/>`);
    b+=hit(`最长有效 CT\n${num(s.max)} s\n上须 ${num(high)} s`,`<circle cx="${x(high)}" cy="${cy}" r="10" fill="transparent"/>`);
    rows.filter(r=>r.ct<fenceLo||r.ct>fenceHi).forEach(r=>b+=hit(`统计离群样本 · 第 ${r.seq} 次\n${num(r.ct)} s\n仍参与统计，未自动剔除`, `<circle cx="${x(r.ct)}" cy="${cy}" r="5" fill="${C.surface}" stroke="${C.amber}" stroke-width="2"/>`));
    b+=hit(`平均 CT\n${num(s.mean)} s`,`<path d="M${x(s.mean)},${cy-6} l6,6 l-6,6 l-6,-6 Z" fill="${C.teal}"/>`);
    b+=text(pad.l,H-5,s.n===1?'仅 1 个样本 · 暂不判断波动':`中位 ${num(s.median)} s · 标准差 ${num(s.sd)} s`,{size:compact?10:11});
    return svg('CT 箱线分布',b,W,H);
  }
  function comparison(records,config,o) {
    const s=stats(records,config),W=o.width||600,H=o.height||230;
    if(!s.n)return empty('等待当前测量数据','可在设置中填写参考基准 CT',W,H);
    if(!positive(config.baseline))return empty('填写参考基准 CT','设置参考值后，与当前实测均值比较',W,H);
    const compact=H<180,max=Math.max(config.baseline,s.mean),pad={l:W<400?66:106,r:W<400?65:91,t:H*.13,b:compact?43:62},pw=W-pad.l-pad.r,bh=Math.max(12,Math.min(28,H*.13)),gap=H*.28,fs=compact?10.5:12;
    const data=[{name:'参考基准',value:config.baseline,color:C.muted,yy:pad.t,tip:'用户填写的参考基准'},{name:'当前均值',value:s.mean,color:C.blue,yy:pad.t+gap,tip:`当前有效测量均值 · ${s.n} 次`}];
    let b='';
    data.forEach(v=>b+=hit(`${v.tip}\n${num(v.value)} s`,text(pad.l-10,v.yy+bh/2+fs*.35,v.name,{fill:C.ink,size:fs,anchor:'end'})+`<rect x="${pad.l}" y="${v.yy}" width="${pw}" height="${bh}" rx="5" fill="${C.line}" opacity=".55"/><rect x="${pad.l}" y="${v.yy}" width="${Math.max(1,v.value/max*pw)}" height="${bh}" rx="5" fill="${v.color}" opacity="${v.name==='参考基准'?.55:1}"/>`+text(W-5,v.yy+bh/2+fs*.35,`${num(v.value)} s`,{fill:C.ink,size:fs,weight:600,anchor:'end'})));
    const percent=s.improvement,color=percent>=0?C.teal:C.amber,label=percent>0?'CT 缩短':percent<0?'CT 增加':'与参考值一致';
    const footX=W<400?10:pad.l,percentageY=H-(compact?27:38),labelWidth=label.length*(compact?10:11);
    b+=text(footX,percentageY,label,{size:compact?10:11})+text(footX+labelWidth+12,percentageY+1,`${num(Math.abs(percent),1)}%`,{fill:color,size:compact?18:22,weight:650});
    b+=text(footX,H-(compact?6:11),'参考值为手动输入，非历史实测',{size:compact?10:11});
    return svg('参考基准与当前平均 CT 对比',b,W,H);
  }
  function capacity(records,config,o) {
    const s=stats(records,config),W=o.width||600,H=o.height||230;
    if(!s.n)return empty('等待有效测量数据','按每循环 1 件计算理论小时产能',W,H);
    const data=[{name:'当前理论',value:s.capacity,color:C.blue,tip:`当前平均 CT ${num(s.mean)} s`},...(s.targetCapacity?[{name:'目标理论',value:s.targetCapacity,color:C.teal,tip:`目标 CT ${num(config.target)} s`}]:[])];
    const compact=H<180,pad={l:W<320?37:51,r:14,t:compact?29:29,b:compact?40:53},pw=W-pad.l-pad.r,ph=H-pad.t-pad.b,max=Math.max(...data.map(v=>v.value))*1.3,bw=Math.min(82,pw*.22),y=v=>pad.t+ph-v/max*ph;
    let b=text(pad.l,14,'件 / 小时',{size:11});
    [0,.5,1].forEach(r=>{const v=max*r;b+=line(pad.l,y(v),W-pad.r,y(v))+text(pad.l-10,y(v)+4,num(v,0),{anchor:'end',size:11});});
    data.forEach((v,i)=>{
      const cx=pad.l+pw*(i+1)/(data.length+1),by=y(v.value);
      b+=hit(`${v.name}产能\n${num(v.value,1)} 件 / 小时\n${v.tip}\n3600 ÷ CT · 每循环 1 件`,
        `<rect x="${cx-bw/2}" y="${by}" width="${bw}" height="${pad.t+ph-by}" rx="7" fill="${v.color}" opacity=".86"/>`+
        text(cx,by-6,num(v.value,1),{fill:C.ink,size:compact?12:16,weight:650,anchor:'middle'})+text(cx,H-pad.b+(compact?16:22),v.name,{fill:C.ink,size:compact?10.5:12,anchor:'middle'}));
    });
    b+=text(W<320?10:pad.l,H-5,'不含停机、换型与质量损失',{size:compact?10:11});
    return svg('理论小时产能',b,W,H);
  }
  const renderers={trend,histogram,steps,box,comparison,capacity};
  function render(type,records,config={},options={}) {
    if(!renderers[type])return empty('暂无此报表','请选择其他报表',options.width||600,options.height||230);
    return renderers[type](recordsArray(records),config||{},options||{});
  }
  global.CTCharts=Object.freeze({stats,render,descriptions:Object.freeze(descriptions)});
})(typeof window!=='undefined'?window:globalThis);

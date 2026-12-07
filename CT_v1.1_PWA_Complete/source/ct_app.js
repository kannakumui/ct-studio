/* CT Studio 1.0 · offline manual cycle measurement */
(() => {
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const KEY = 'ct-studio-v1', CLOCK_KEY = KEY + '-clock', VERSION = '1.1.0';
  const id = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const finite = v => typeof v === 'number' && Number.isFinite(v);
  const fmt = (v, n = 2) => finite(v) ? v.toFixed(n) : '—';
  const num = (v, unit = '', digits = 2) => `${fmt(v, digits)}<small>${unit}</small>`;
  const localTime = iso => { const d = new Date(iso); return isNaN(d) ? '—' : d.toLocaleTimeString('zh-CN', {hour12:false}); };
  const shortDate = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('zh-CN', {month:'2-digit',day:'2-digit'}); };
  const svgPaths = {
    timer:'<circle cx="12" cy="14" r="8"/><path d="M12 10v4l3 2M9 2h6M12 2v4M19 6l1.5-1.5"/>',
    play:'<path d="m8 5 11 7-11 7Z" fill="currentColor" stroke-width="0"/>',
    flag:'<path d="M5 21V4m0 1c5-4 9 4 14 0v10c-5 4-9-4-14 0"/>',
    pause:'<path d="M8 5v14M16 5v14" stroke-width="3"/>',
    undo:'<path d="m8 4-5 5 5 5M3 9h11a6 6 0 0 1 0 12h-3"/>',
    reset:'<path d="M4 10a8 8 0 1 1 1 7M4 4v6h6"/>',
    settings:'<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3" fill="var(--surface)"/><circle cx="15" cy="17" r="3" fill="var(--surface)"/>',
    download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
    upload:'<path d="M12 15V3m-5 5 5-5 5 5M4 16v5h16v-5"/>',
    moon:'<path d="M20 15A8.5 8.5 0 0 1 9 4a8.6 8.6 0 1 0 11 11Z"/>',
    sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
    chevron:'<path d="m9 5 7 7-7 7"/>',
    arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',
    expand:'<path d="M14 4h6v6M20 4l-6 6M10 20H4v-6m0 6 6-6"/>',
    chart:'<path d="M4 4v16h17M8 15l4-6 4 3 4-7"/>',
    close:'<path d="m6 6 12 12M18 6 6 18"/>',
    check:'<path d="m5 12 4 4L19 6"/>',
    info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7v.01"/>',
    help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 8a2.7 2.7 0 0 1 5 1c0 2-2.5 2-2.5 4m0 4v.01"/>',
    keyboard:'<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M6 13h.01M10 13h.01M14 13h.01M18 13h.01M8 16h8"/>',
    pointer:'<path d="m5 3 14 9-7 1-3 7Z"/>',
    sparkles:'<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5ZM20 2v4m-2-2h4"/>',
    plus:'<path d="M12 5v14M5 12h14"/>',
    edit:'<path d="m14 5 5 5M4 20l5-1L21 7a2 2 0 0 0-4-4L5 15Z"/>',
    sheet:'<path d="M14 2H5v20h14V7Zm0 0v6h5M8 12h8m-8 4h8M12 12v7"/>',
    table:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 9v12M15 9v12"/>',
    print:'<path d="M6 8V3h12v5M6 17H3V9h18v8h-3M6 14h12v7H6Zm12-3h.01"/>',
    archive:'<rect x="4" y="8" width="16" height="13" rx="2"/><path d="M3 3h18v5H3Zm6 9h6"/>',
    image:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.5"/><path d="m3 16 5-4 4 4 4-7 5 7"/>',
    search:'<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>'
  };
  function icon(name) { return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${svgPaths[name] || svgPaths.info}</svg>`; }
  function hydrateIcons(scope = document) { scope.querySelectorAll('[data-icon]').forEach(e => { e.innerHTML = icon(e.dataset.icon); }); }
  const defaultConfig = () => ({project:'WTS',operation:'OP 10',target:45,baseline:null,operator:'',mode:'continuous',steps:['上料','主轴进给','磨削加工','退刀','下料']});
  function newSession(config = defaultConfig(), n = 1) { return {id:id(),name:`测量 ${String(n).padStart(2,'0')}`,config:structuredClone(config),records:[],nextNumber:1,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()}; }
  let state = {schema:'ct-studio',version:1,sessions:[],activeId:'',theme:'light',sound:false,showDemo:true};
  let recoveryMessage = '';
  function validConfig(c) {
    return c && typeof c.project === 'string' && c.project.trim() && c.project.length <= 120 && typeof c.operation === 'string' && c.operation.length <= 120 && finite(c.target) && c.target > 0 && c.target <= 86400 && (c.baseline === null || c.baseline === undefined || finite(c.baseline) && c.baseline > 0 && c.baseline <= 86400) && ['continuous','single','steps'].includes(c.mode) && Array.isArray(c.steps) && c.steps.length > 0 && c.steps.length <= 12 && c.steps.every(v => typeof v === 'string' && v.trim() && v.length <= 60);
  }
  function validRecord(r) {
    return r && typeof r.id === 'string' && r.id.length < 200 && finite(r.ct) && r.ct > 0 && r.ct <= 86400 && Number.isSafeInteger(r.seq) && r.seq > 0 && typeof r.at === 'string' && !isNaN(Date.parse(r.at)) && typeof r.excluded === 'boolean' && typeof r.note === 'string' && r.note.length <= 2000 && Array.isArray(r.steps) && r.steps.length <= 12 && r.steps.every(s => s && typeof s.name === 'string' && s.name.length <= 60 && finite(s.seconds) && s.seconds > 0);
  }
  function validSession(s) {
    return s && typeof s.id === 'string' && typeof s.name === 'string' && s.name.length <= 200 && validConfig(s.config) && Array.isArray(s.records) && s.records.length <= 10000 && s.records.every(validRecord) && new Set(s.records.map(r => r.id)).size === s.records.length;
  }
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved) {
      if (saved.schema !== 'ct-studio' || saved.version !== 1 || !Array.isArray(saved.sessions) || !saved.sessions.length || !saved.sessions.every(validSession)) throw Error('数据格式无效');
      state = saved; state.theme = state.theme === 'dark' ? 'dark' : 'light'; state.sound = !!state.sound; state.showDemo = !!state.showDemo;
      if (!state.sessions.some(s => s.id === state.activeId)) state.activeId = state.sessions[0].id;
    }
  } catch (e) { recoveryMessage = '本地记录未能读取。可导入已有 JSON 备份；当前使用新批次。'; }
  if (!state.sessions.length) { const s = newSession(); state.sessions.push(s); state.activeId = s.id; }
  const active = () => state.sessions.find(s => s.id === state.activeId);
  const demoConfig = {...defaultConfig(),baseline:48.5};
  const demoValues = [43.12,42.45,41.88,42.74,41.36,40.82,42.15,43.06,41.74,42.53,40.95,41.28,42.64,45.92,42.11,41.59,40.67,41.83,42.27,43.14,41.92,42.08,41.47,41.26];
  const demoRecords = demoValues.map((ct,i) => {
    const parts = [.128 + (i % 3)*.002, .081, .602 - (i % 3)*.002, .084];
    const durations = parts.map(p => Number((ct*p).toFixed(4))); durations.push(Number((ct-durations.reduce((s,v) => s+v,0)).toFixed(4)));
    return {id:'demo-'+i,seq:i+1,ct,at:new Date(Date.UTC(2026,11,4,1,0,0) + i*44000).toISOString(),excluded:false,note:i===13?'示例：上料等待':'',steps:demoConfig.steps.map((name,j) => ({name,seconds:durations[j]}))};
  });
  const currentConfig = () => state.showDemo ? demoConfig : active().config;
  const currentRecords = () => state.showDemo ? demoRecords : active().records;
  let timer = {status:'idle',totalMs:0,anchor:0,marks:[],stepAtMs:0};
  let timerRaf = 0, lastPaint = 0, lastAction = -Infinity, chartFrame = 0, resizeTimeout = 0, focusType = null, editingId = null;
  let toastTimeout = 0, toastAction = null, confirmAction = null, beforePrintTheme = null, soundContext = null;
  let view = 'timer';
  function elapsed(now = performance.now()) { return Math.min(86400000,timer.totalMs + (timer.status === 'running' ? Math.max(0,now-timer.anchor) : 0)); }
  try {
    const savedClock = JSON.parse(localStorage.getItem(CLOCK_KEY) || 'null');
    if (savedClock?.sessionId === state.activeId && finite(savedClock.totalMs) && savedClock.totalMs > 0 && savedClock.totalMs <= 86400000 && Array.isArray(savedClock.marks) && savedClock.marks.length < active().config.steps.length && savedClock.marks.every((m,i) => m.name === active().config.steps[i] && finite(m.seconds) && m.seconds > 0)) {
      timer = {status:'paused',totalMs:savedClock.totalMs,anchor:0,marks:savedClock.marks,stepAtMs:finite(savedClock.stepAtMs) ? savedClock.stepAtMs : 0};
      if (timer.stepAtMs > timer.totalMs || timer.stepAtMs < 0) timer = {status:'idle',totalMs:0,anchor:0,marks:[],stepAtMs:0};
      else {state.showDemo = false;recoveryMessage='已恢复未完成的计时，当前已暂停。点击继续即可。';}
    }
  } catch (e) { /* The last completed records are stored separately from the clock. */ }
  function showToast(message, actionLabel = '', action = null, duration = 4200) {
    const modal = $$('dialog[open]').at(-1); (modal || document.body).append($('#toast'));
    $('#toast-text').textContent = message; $('#toast-action').hidden = !actionLabel; $('#toast-action').textContent = actionLabel;
    toastAction = action; $('#toast').hidden = false; clearTimeout(toastTimeout); toastTimeout = setTimeout(() => {$('#toast').hidden = true;},duration);
  }
  function saveClock() {
    try { localStorage.setItem(CLOCK_KEY,JSON.stringify({sessionId:state.activeId,totalMs:elapsed(),marks:timer.marks,stepAtMs:timer.stepAtMs,status:timer.status,savedAt:Date.now()})); return true; }
    catch(e) { savedStatus(false); return false; }
  }
  function savedStatus(ok) {
    const status = $('#save-status'); status.classList.toggle('error',!ok); status.innerHTML = `<i></i>${ok?'已本地保存':'保存受限，请导出备份'}`;
    status.dataset.tip = ok ? '正式测量保存在此浏览器，可导出 JSON 备份' : '浏览器禁止存储或存储空间不足。数据仍在当前页面，请及时导出。';
  }
  function persist() {
    active().updatedAt = new Date().toISOString();
    try {localStorage.setItem(KEY,JSON.stringify(state)); savedStatus(saveClock()); return true;}
    catch(e) {savedStatus(false);showToast('浏览器本地保存受限，请导出 JSON 备份。');return false;}
  }
  function playSound() {
    if (!state.sound) return;
    try {soundContext ||= new (window.AudioContext || window.webkitAudioContext)(); if (soundContext.state==='suspended') soundContext.resume(); const osc=soundContext.createOscillator(), gain=soundContext.createGain(); osc.type='sine';osc.frequency.value=890;gain.gain.setValueAtTime(.08,soundContext.currentTime);gain.gain.exponentialRampToValueAtTime(.001,soundContext.currentTime+.07);osc.connect(gain);gain.connect(soundContext.destination);osc.start();osc.stop(soundContext.currentTime+.08);} catch(e) { /* Optional feedback never blocks the measurement. */ }
  }
  function nextSeq() {return Math.max(Number.isSafeInteger(active().nextNumber)?active().nextNumber:1,active().records.reduce((m,r) => Math.max(m,r.seq),0)+1);}
  function actualMode() {return active().config.mode;}
  function switchToReal(announce = true) {
    if (!state.showDemo) return;
    state.showDemo = false;
    if (announce) showToast('已进入正式测量，示例数据不会计入结果。');
  }
  function resetClock() {
    cancelAnimationFrame(timerRaf);timerRaf=0;timer={status:'idle',totalMs:0,anchor:0,marks:[],stepAtMs:0};saveClock();renderTimer();
  }
  function begin() {
    if(active().records.length>=10000){showToast('当前批次已达到 10000 条，请在设置中新建测量批次。');return;}
    if(elapsed()>=86400000){showToast('本次循环已达到 24 小时，请先记录或归零。');return;}
    switchToReal();timer.anchor=performance.now();timer.status='running';persist();renderAll();tick();
  }
  function pause(automatic = false) {
    if (timer.status!=='running') return;
    timer.totalMs=elapsed();timer.status='paused';timer.anchor=0;cancelAnimationFrame(timerRaf);timerRaf=0;saveClock();renderTimer();
    if (automatic) showToast('离开页面时已自动暂停。返回后点击继续计时。', '', null, 6000);
  }
  function appendRecord(ct, steps = []) {
    const record={id:id(),seq:nextSeq(),ct:Number(ct.toFixed(4)),at:new Date().toISOString(),excluded:false,note:'',steps,source:'stopwatch'};
    active().nextNumber=record.seq+1;active().records.push(record);return record;
  }
  function recordLap() {
    if (timer.status==='idle') return;
    if(active().records.length>=10000){pause();showToast('当前批次已达到 10000 条，请在设置中新建测量批次。');return;}
    const now=performance.now(), ms=elapsed(now), running=timer.status==='running';
    if (ms<50) return;
    let record;
    if (actualMode()==='steps') {
      const delta=ms-timer.stepAtMs;
      if (delta<50) return;
      const name=active().config.steps[timer.marks.length];
      timer.marks.push({name,seconds:Number((delta/1000).toFixed(4))});timer.stepAtMs=ms;
      if (timer.marks.length<active().config.steps.length) {playSound();saveClock();renderTimer();return;}
      record=appendRecord(ms/1000,structuredClone(timer.marks));
    } else record=appendRecord(ms/1000);
    if (actualMode()==='single' || !running) resetClock();
    else {timer.totalMs=0;timer.anchor=now;timer.marks=[];timer.stepAtMs=0;}
    playSound();persist();renderAll();
    showToast(`已记录第 ${record.seq} 次 · ${fmt(record.ct)} s`, '', null, 2000);
  }
  function primaryAction() {
    const now=performance.now(); if(now-lastAction<180)return;lastAction=now;
    if (timer.status==='running') recordLap(); else begin();
  }
  function undo() {
    if (state.showDemo) {showToast('示例数据不可修改；开始测量后可以撤销记录。');return;}
    if (timer.marks.length) {
      const removed=timer.marks.pop(); timer.stepAtMs=timer.marks.reduce((sum,m)=>sum+m.seconds*1000,0);saveClock();renderTimer();showToast(`已撤销「${removed.name}」，该段用时合回当前步骤。`);return;
    }
    const session=active(), record=session.records.pop();if(!record)return;
    persist();renderAll();showToast(`已撤销第 ${record.seq} 次记录，当前计时保持不变。`,'恢复',()=>{if(!session.records.some(r=>r.id===record.id)){session.records.push(record);session.records.sort((a,b)=>a.seq-b.seq);persist();renderAll();showToast('记录已恢复。');}});
  }
  function renderTimer(now=performance.now()) {
    const ms=elapsed(now),centiseconds=Math.floor(ms/10),minutes=Math.floor(centiseconds/6000),seconds=Math.floor(centiseconds/100)%60,fraction=centiseconds%100;
    $('#timer-value').innerHTML=`${String(minutes).padStart(2,'0')}:${String(seconds).padStart(2,'0')}<span>.${String(fraction).padStart(2,'0')}</span>`;
    $('#timer-value').classList.toggle('long',minutes>=100);
    const config=active().config,mode=config.mode,target=config.target;
    $('#ring-progress').style.strokeDashoffset=String(100-Math.min(100,ms/(target*1000)*100));
    $('#timer-ring').classList.toggle('over-target',ms>target*1000);
    $('#timer-status').textContent={idle:'待开始',running:'计时中',paused:'已暂停'}[timer.status];$('#timer-status').className='state-tag '+timer.status;
    $('#cycle-label').textContent=`${timer.status==='idle'?'准备记录':'当前循环'} · 第 ${String(nextSeq()).padStart(2,'0')} 次`;
    $('#target-tag').innerHTML=`目标 CT <strong>${fmt(target)} s</strong>`;
    $('#primary-label').textContent=timer.status==='idle'?'开始测量':timer.status==='paused'?'继续计时':mode==='steps'?`记录「${config.steps[timer.marks.length]}」`:'记录 CT';
    const primaryIcon=$('#primary-btn [data-icon]');const requestedIcon=timer.status==='running'?'flag':'play';if(primaryIcon.dataset.icon!==requestedIcon){primaryIcon.dataset.icon=requestedIcon;primaryIcon.innerHTML=icon(requestedIcon);}
    $('#pause-label').textContent=timer.status==='paused'?(mode==='steps'?'记录步骤':'记录本次'):'暂停';
    $('#pause-btn').disabled=timer.status==='idle';$('#reset-btn').disabled=timer.status==='idle';
    $('#undo-btn').disabled=state.showDemo || (!active().records.length&&!timer.marks.length);
    $('#demo-toggle').disabled=timer.status!=='idle';
    $('#timer-hint').textContent=state.showDemo?'开始测量后，自动切换到你的真实数据。':timer.status==='paused'?'暂停期间不累计时间，点击继续或记录本次。':mode==='steps'?'依次记录每个步骤，最后一步自动完成一个循环。':mode==='single'?'点击记录后结束本次；下一次需重新开始。':'每完成一个循环按一次，下一循环立即开始。';
    $$('.mode-switch button').forEach(b=>{b.classList.toggle('active',b.dataset.mode===mode);b.setAttribute('aria-pressed',b.dataset.mode===mode);b.disabled=timer.status!=='idle';});
    $('#measure-pane').classList.toggle('steps-mode',mode==='steps');$('#step-progress').hidden=mode!=='steps';
    if (mode==='steps') {
      $('#step-progress').innerHTML=`<div class="step-current"><span>${esc(config.steps[timer.marks.length])}</span><span>本步骤 ${fmt(Math.max(0,ms-timer.stepAtMs)/1000)} s</span></div><div class="step-pills">${config.steps.map((name,i)=>`<span class="step-pill ${i<timer.marks.length?'done':i===timer.marks.length?'current':''}">${i<timer.marks.length?'✓ ':''}${esc(name)}${i<timer.marks.length?' '+fmt(timer.marks[i].seconds)+'s':''}</span>`).join('')}</div>`;
    }
  }
  function tick(now=performance.now()) {
    if(timer.status!=='running')return;
    if(now-lastPaint>=32){paintClockOnly(now);lastPaint=now;}
    timerRaf=requestAnimationFrame(tick);
  }
  function paintClockOnly(now) {
    const ms=elapsed(now),cs=Math.floor(ms/10),m=Math.floor(cs/6000),s=Math.floor(cs/100)%60;
    $('#timer-value').innerHTML=`${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}<span>.${String(cs%100).padStart(2,'0')}</span>`;$('#timer-value').classList.toggle('long',m>=100);
    $('#ring-progress').style.strokeDashoffset=String(100-Math.min(100,ms/(active().config.target*1000)*100));$('#timer-ring').classList.toggle('over-target',ms>active().config.target*1000);
    if(actualMode()==='steps'){const el=$('.step-current>span:last-child');if(el)el.textContent=`本步骤 ${fmt(Math.max(0,ms-timer.stepAtMs)/1000)} s`;}
    if(ms>=86400000){pause();showToast('本次循环达到 24 小时，计时已暂停。请记录或归零。');}
  }
  function renderAll() {
    const config=currentConfig(),records=currentRecords(),s=CTCharts.stats(records,config);
    $('#demo-toggle').classList.toggle('is-demo',state.showDemo);$('#demo-toggle').setAttribute('aria-pressed',state.showDemo);$('#demo-text').textContent=state.showDemo?'示例演示':'实测数据';
    $('#project-chip').textContent=active().config.project;$('#operation-chip').textContent=active().config.operation;$('#session-chip').textContent=active().name;
    $('#project-chip').title=active().config.project;$('#operation-chip').title=active().config.operation;
    $('#data-source').textContent=state.showDemo?'示例数据':'实测数据';$('#data-source').classList.toggle('live',!state.showDemo);
    $('#kpi-mean').innerHTML=num(s.mean,'s');$('#kpi-count').innerHTML=num(s.n,'次',0);$('#kpi-pass').innerHTML=num(s.passRate,'%',1);$('#kpi-sd').innerHTML=num(s.sd,'s');
    $('#kpi-mean-foot').textContent=s.n?`最短 ${fmt(s.min)} · 最长 ${fmt(s.max)} s`:'完成一个循环后生成统计';
    $('#kpi-count-foot').textContent=`累计 ${s.total} 次 · 剔除 ${s.excluded} 次`;
    $('#kpi-pass-foot').textContent=`目标 ≤ ${fmt(config.target)} s`;
    $('#kpi-sd-foot').textContent=s.sd===null?'至少需要 2 个有效样本':`变异系数 CV ${fmt(s.cv,1)}%`;
    $('#mini-count').innerHTML=num(s.n,'次',0);$('#mini-mean').innerHTML=num(s.mean,'s');
    $('#recent-source').textContent=state.showDemo?'示例数据':'最新 3 次';
    $('#recent-list').innerHTML=records.length?records.slice(-3).reverse().map(r=>`<div class="recent-row"><span># ${String(r.seq).padStart(2,'0')}${r.excluded?' · 已剔除':''}</span><strong>${fmt(r.ct)} <small style="color:var(--muted)">s</small></strong><small class="${r.ct>config.target?'slow':''}">${r.ct>config.target?'+':'−'}${fmt(Math.abs(r.ct-config.target))} s</small></div>`).join(''):'<div class="empty-recent">还没有测量记录<br>开始计时，让数据说话。</div>';
    $('#record-count').textContent=records.length;$('#records-body').innerHTML=recordRows(records.slice(-80).reverse());
    $('#report-caption').textContent=state.showDemo?'演示样本仅用于体验界面；开始测量自动切换。':`${config.project} / ${config.operation} · ${active().name} · 统计已剔除 ${s.excluded} 条`;
    renderTimer();scheduleCharts();if($('#all-records-dialog').open)renderAllRecords();
  }
  function recordRows(records) {
    const config=currentConfig();
    if(!records.length)return '<tr><td colspan="6" class="table-empty">完成计次或补录数据后，记录将在这里出现。</td></tr>';
    return records.map(r=>`<tr class="record-row ${r.excluded?'excluded':''}" data-record="${esc(r.id)}"><td># ${String(r.seq).padStart(2,'0')}</td><td class="ct-cell">${fmt(r.ct)}</td><td class="${r.ct>config.target?'delta-bad':'delta-good'}">${r.ct>config.target?'+':'−'}${fmt(Math.abs(r.ct-config.target))} s</td><td title="${esc(new Date(r.at).toLocaleString('zh-CN'))}">${localTime(r.at)}</td><td title="${esc(r.note)}"><span class="record-state ${r.excluded?'':r.ct>config.target?'over':'valid'}">${r.excluded?'已剔除':r.ct>config.target?'超目标':'目标内'}</span><span class="record-note">${esc(r.note||'—')}</span></td><td><button class="row-edit" data-edit="${esc(r.id)}" aria-label="编辑第 ${r.seq} 次记录">${icon('edit')}</button></td></tr>`).join('');
  }
  function scheduleCharts() {if(chartFrame)return;chartFrame=requestAnimationFrame(()=>{chartFrame=0;renderCharts();});}
  function chartSize(el) {const r=el.getBoundingClientRect(),c=getComputedStyle(el);return {width:Math.max(200,r.width-parseFloat(c.paddingLeft)-parseFloat(c.paddingRight)),height:Math.max(100,r.height-parseFloat(c.paddingTop)-parseFloat(c.paddingBottom))};}
  const chartTitles={trend:'CT 波动趋势',histogram:'节拍分布',steps:'步骤时间构成',box:'离散与异常',comparison:'参考基准对比',capacity:'理论小时产能'};
  function renderCharts() {
    const r=currentRecords(),c=currentConfig();
    if($('#report-pane').getBoundingClientRect().width>0)Object.keys(chartTitles).forEach(type=>{const el=$('#chart-'+type);el.innerHTML=CTCharts.render(type,r,c,chartSize(el));});
    if($('#focus-dialog').open&&focusType)renderFocus();
  }
  function renderFocus() {
    const r=currentRecords(),c=currentConfig(),s=CTCharts.stats(r,c);
    $('#focus-title').textContent=chartTitles[focusType];$('#focus-context').textContent=`${c.project} / ${c.operation} · ${state.showDemo?'示例演示':active().name}`;
    $('#focus-stats').innerHTML=`<span>有效样本 <strong>${s.n}</strong></span><span>均值 <strong>${fmt(s.mean)} s</strong></span><span>最短 <strong>${fmt(s.min)} s</strong></span><span>最长 <strong>${fmt(s.max)} s</strong></span>`;
    $('#focus-chart').innerHTML=CTCharts.render(focusType,r,c,chartSize($('#focus-chart')));
    $('#focus-description').textContent=CTCharts.descriptions[focusType];$('#focus-source').textContent=state.showDemo?'示例数据':'当前批次 · 实测数据';
    $('#chart-export').disabled=!$('#focus-chart svg');
  }
  function renderAllRecords() {
    const q=$('#record-search').value.trim().toLowerCase(),rows=currentRecords().filter(r=>!q||String(r.seq).includes(q)||r.note.toLowerCase().includes(q));
    $('#all-records-body').innerHTML=recordRows(rows.slice().reverse());$('#all-records-summary').textContent=`显示 ${rows.length} / ${currentRecords().length} 条记录`;
  }
  function openDialog(name) {
    hideTooltip();const d=$('#'+name);if(!d.open)d.showModal(); d.append($('#tooltip')); if(!$('#toast').hidden)d.append($('#toast'));return d;
  }
  function closeDialog(name) {const d=$('#'+name);if(d.open)d.close();hideTooltip();const remaining=$$('dialog[open]').at(-1);(remaining||document.body).append($('#tooltip'));(remaining||document.body).append($('#toast'));}
  function switchView(next) {
    view=next;$('#workspace').classList.toggle('report-active',next==='reports');$('#workspace').classList.toggle('measure-return',next==='timer');
    $('#nav-timer').classList.toggle('active',next==='timer');$('#nav-reports').classList.toggle('active',next==='reports');
    $('#nav-timer').setAttribute('aria-current',next==='timer'?'page':'false');$('#nav-reports').setAttribute('aria-current',next==='reports'?'page':'false');
    if(matchMedia('(max-width:900px)').matches)window.scrollTo({top:0,behavior:'instant'});hideTooltip();scheduleCharts();
  }
  function toggleTheme() {state.theme=state.theme==='dark'?'light':'dark';applyTheme();persist();}
  function applyTheme() {
    document.documentElement.dataset.theme=state.theme;document.querySelector('meta[name="theme-color"]').content=state.theme==='dark'?'#0e1720':'#f2f5f8';
    const e=$('#theme-toggle [data-icon]');e.dataset.icon=state.theme==='dark'?'sun':'moon';e.innerHTML=icon(e.dataset.icon);$('#theme-toggle').setAttribute('aria-label',state.theme==='dark'?'切换日间模式':'切换夜间模式');
  }
  function fillSettings() {
    const c=active().config;$('#session-select').innerHTML=state.sessions.map(s=>`<option value="${esc(s.id)}" ${s.id===state.activeId?'selected':''}>${esc(s.name)} · ${esc(s.config.project)} / ${esc(s.config.operation)} · ${s.records.length} 次</option>`).join('');
    $('#project-input').value=c.project;$('#operation-input').value=c.operation;$('#target-input').value=c.target;$('#baseline-input').value=c.baseline||'';$('#operator-input').value=c.operator||'';$('#mode-input').value=c.mode;$('#steps-input').value=c.steps.join('\n');$('#sound-input').checked=state.sound;$('#settings-error').textContent='';
  }
  function openSettings() {fillSettings();openDialog('settings-dialog');}
  function idleForSettings() {
    if(timer.status==='idle')return true;
    $('#settings-error').textContent='请先记录当前循环或将当前计时归零，再修改对象、模式或批次。';return false;
  }
  function readSettings() {
    const steps=$('#steps-input').value.split('\n').map(v=>v.trim()).filter(Boolean);
    const c={project:$('#project-input').value.trim(),operation:$('#operation-input').value.trim(),target:Number($('#target-input').value),baseline:$('#baseline-input').value.trim()?Number($('#baseline-input').value):null,operator:$('#operator-input').value.trim(),mode:$('#mode-input').value,steps};
    if(!validConfig(c))throw Error('请填写有效的项目、工序与正数 CT；步骤需要 1–12 个，每个不超过 60 字。');
    if(new Set(steps).size!==steps.length)throw Error('步骤名称请保持唯一，便于对应每段测量数据。');
    return c;
  }
  function openRecord(recordId = null) {
    if(recordId&&state.showDemo){showToast('这是示例记录。开始正式测量后，可编辑备注和统计状态。');return;}
    const r=recordId?active().records.find(r=>r.id===recordId):null;if(recordId&&!r)return;editingId=recordId;
    $('#record-title').textContent=r?`第 ${r.seq} 次测量`:'补录测量';$('#record-ct').value=r?Number(r.ct.toFixed(4)):'';$('#record-ct').step='0.0001';
    $('#record-ct').readOnly=!!r&&r.source!=='manual';$('#record-excluded').value=r?.excluded?'true':'false';$('#record-note').value=r?.note||'';$('#record-at').textContent=r?`${shortDate(r.at)} ${localTime(r.at)}`:'手动录入 · 秒';$('#record-error').textContent='';
    $('#record-step-detail').innerHTML=r?.steps?.length?'<p>实测 CT 只读。已记录步骤：</p>'+r.steps.map(s=>`<div><span>${esc(s.name)}</span><strong>${fmt(s.seconds)} s</strong></div>`).join(''):r&&r.source!=='manual'?'<p>保留原始计时数值；可修改备注或选择剔除。</p>':'<p>补录记录不含步骤拆分；可用于总 CT 分析。</p>';
    openDialog('record-dialog');if(!r)setTimeout(()=>$('#record-ct').focus(),50);
  }
  function askConfirm(title,copy,label,action) {
    confirmAction=action;$('#confirm-title').textContent=title;$('#confirm-copy').textContent=copy;$('#confirm-ok').textContent=label;openDialog('confirm-dialog');
  }
  function download(blob,filename) {
    const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=filename;a.style.display='none';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  const filenameBase=()=>`CT_${currentConfig().project}_${currentConfig().operation}_${state.showDemo?'示例':'实测'}_${new Date().toLocaleDateString('en-CA')}`.replace(/[<>:"/\\|?*\x00-\x1f]/g,'_');
  function openExport() {
    const c=currentConfig(),s=CTCharts.stats(currentRecords(),c);$('#export-source').textContent=`${state.showDemo?'当前为示例数据':'当前为正式测量'} · ${c.project} / ${c.operation} · ${s.n} 个有效样本`;openDialog('export-dialog');
  }
  function exportData(type) {
    const r=currentRecords(),c={...currentConfig(),isDemo:state.showDemo},s=CTCharts.stats(r,c);
    try {
      if(type==='xlsx')download(CTExport.xlsx(r,c,s),filenameBase()+'.xlsx');
      if(type==='csv')download(CTExport.csv(r,c),filenameBase()+'.csv');
      if(type==='json'){
        const backup={schema:'ct-studio',version:1,appVersion:VERSION,exportedAt:new Date().toISOString(),sessions:state.sessions,activeId:state.activeId};
        download(new Blob([JSON.stringify(backup,null,2)],{type:'application/json;charset=utf-8'}),`CT_Studio_Backup_${new Date().toISOString().slice(0,10)}.json`);
      }
      closeDialog('export-dialog');
      if(type==='pdf'){preparePrint();setTimeout(()=>window.print(),160);}else showToast(type==='json'?'已导出全部正式测量批次的备份。':'已生成导出文件。');
    }catch(e){showToast('导出失败：'+e.message);}
  }
  async function importFile(file) {
    if(!file)return;
    if(timer.status!=='idle'){showToast('请先完成或归零当前计时，再导入备份。');return;}
    if(file.size>15*1024*1024){showToast('备份超过 15 MB，请拆分批次后再导入。');return;}
    try {
      const data=JSON.parse(await file.text());
      if(data.schema!=='ct-studio'||data.version!==1||!Array.isArray(data.sessions)||data.sessions.length<1||!data.sessions.every(validSession))throw Error('文件不是受支持的 CT Studio 备份，或其中数据不完整。');
      if(timer.status!=='idle')throw Error('计时已开始，请结束当前循环后再次导入。');
      const imported=data.sessions.map(s=>({...s,id:id(),name:s.name+' · 导入',config:{...s.config,baseline:s.config.baseline??null},records:s.records.map(r=>({...r,id:id()}))}));
      state.sessions.push(...imported);state.activeId=imported[0].id;state.showDemo=false;resetClock();persist();renderAll();closeDialog('export-dialog');showToast(`已导入 ${imported.length} 个批次，原有记录已保留。`);
    }catch(e){showToast('导入失败：'+e.message,'',null,6500);}
  }
  async function exportChartPng() {
    const source=$('#focus-chart svg');if(!source)return;const button=$('#chart-export');button.disabled=true;
    try {
      const clone=source.cloneNode(true),srcEls=[source,...source.querySelectorAll('*')],dstEls=[clone,...clone.querySelectorAll('*')];
      const props=['fill','stroke','color','font-family','font-size','font-weight','opacity','fill-opacity','stroke-opacity','stroke-width','stroke-dasharray','stroke-linecap','stroke-linejoin','text-anchor'];
      srcEls.forEach((el,i)=>{const style=getComputedStyle(el);props.forEach(p=>{const v=style.getPropertyValue(p);if(v)dstEls[i].style.setProperty(p,v);});dstEls[i].removeAttribute('tabindex');dstEls[i].removeAttribute('data-tip');});
      const vb=source.viewBox.baseVal,w=1800,h=Math.round(1800*vb.height/vb.width),header=130,footer=65;clone.setAttribute('width',String(w));clone.setAttribute('height',String(h));clone.style.width=w+'px';clone.style.height=h+'px';
      const blob=new Blob([new XMLSerializer().serializeToString(clone)],{type:'image/svg+xml;charset=utf-8'}),url=URL.createObjectURL(blob),img=new Image();
      try{await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('图表渲染未完成，请重试一次。'));img.src=url;});
        const canvas=document.createElement('canvas');canvas.width=w+80;canvas.height=h+header+footer;const ctx=canvas.getContext('2d');const styles=getComputedStyle(document.documentElement);ctx.fillStyle=styles.getPropertyValue('--surface').trim();ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle=styles.getPropertyValue('--ink').trim();ctx.font='600 34px system-ui, sans-serif';ctx.fillText(chartTitles[focusType],45,50);ctx.font='22px system-ui, sans-serif';ctx.fillStyle=styles.getPropertyValue('--muted').trim();const c=currentConfig();ctx.fillText(`${c.project} / ${c.operation} · ${state.showDemo?'示例数据':'实测数据'} · ${CTCharts.stats(currentRecords(),c).n} 个有效样本`,45,90);ctx.drawImage(img,40,header,w,h);ctx.font='18px system-ui, sans-serif';ctx.fillText(`CT Studio 1.0  ·  ${new Date().toLocaleString('zh-CN')}`,45,canvas.height-25);
        const png=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('无法生成 PNG。')),'image/png'));download(png,filenameBase()+'_'+chartTitles[focusType]+'.png');showToast('图表 PNG 已生成。');
      }finally{URL.revokeObjectURL(url);}
    }catch(e){showToast('图表导出失败：'+e.message);}finally{button.disabled=false;}
  }
  function preparePrint() {
    if(timer.status==='running')pause();
    if(beforePrintTheme===null)beforePrintTheme=document.documentElement.dataset.theme;document.documentElement.dataset.theme='light';
    const c=currentConfig(),r=currentRecords(),s=CTCharts.stats(r,c);
    $('#print-summary').innerHTML=`<h2>CT Studio · 测量记录</h2><p>${esc(c.project)} / ${esc(c.operation)} · ${state.showDemo?'示例数据':esc(active().name)}<br>有效 ${s.n} 次 / 总计 ${s.total} 次；目标 ${fmt(c.target)} s；平均 ${fmt(s.mean)} s；样本标准差 ${fmt(s.sd)} s。<br>理论产能按单件循环计算，未计停机、换型和质量损失。参考对比使用手动参考值，不代表已验证的改善收益。</p><table><thead><tr><th>序号</th><th>CT / s</th><th>时间</th><th>状态</th><th>步骤 / s</th><th>备注</th></tr></thead><tbody>${r.map(v=>`<tr><td>${v.seq}</td><td>${fmt(v.ct)}</td><td>${esc(new Date(v.at).toLocaleString('zh-CN'))}</td><td>${v.excluded?'已剔除':v.ct>c.target?'超目标':'目标内'}</td><td>${v.steps.map(t=>esc(t.name)+': '+fmt(t.seconds)).join(' / ')}</td><td>${esc(v.note)}</td></tr>`).join('')}</tbody></table>`;
    Object.keys(chartTitles).forEach(t=>{const el=$('#chart-'+t);el.innerHTML=CTCharts.render(t,r,c,{width:t==='trend'?1000:480,height:180});});
  }
  function restoreAfterPrint() {if(beforePrintTheme!==null){document.documentElement.dataset.theme=beforePrintTheme;beforePrintTheme=null;}scheduleCharts();}
  let tooltipTarget=null,tooltipTouch=false;
  function hideTooltip(){tooltipTarget=null;$('#tooltip').hidden=true;}
  function showTooltip(el,x,y,touch=false) {
    const text=el?.dataset.tip;if(!text)return;const tip=$('#tooltip'),modal=el.closest('dialog[open]');(modal||document.body).append(tip);tooltipTarget=el;tooltipTouch=touch;tip.textContent=text;tip.hidden=false;
    const r=tip.getBoundingClientRect(),width=window.innerWidth,height=window.innerHeight;let left=x+13,top=y+15;if(left+r.width>width-10)left=x-r.width-12;if(top+r.height>height-10)top=y-r.height-12;
    tip.style.left=Math.max(10,Math.min(width-r.width-10,left))+'px';tip.style.top=Math.max(10,Math.min(height-r.height-10,top))+'px';
  }
  function focusChart(type) {
    focusType=type;openDialog('focus-dialog');renderFocus();
  }
  $('#primary-btn').addEventListener('click',primaryAction);
  $('#pause-btn').addEventListener('click',()=>{if(timer.status==='running')pause();else recordLap();});
  $('#undo-btn').addEventListener('click',undo);
  $('#reset-btn').addEventListener('click',()=>askConfirm('当前计时归零？','当前未完成的循环和步骤将被清除，已完成的测量记录会保留。','确认归零',()=>{resetClock();persist();showToast('当前计时已归零，测量记录已保留。');}));
  $('#confirm-cancel').addEventListener('click',()=>closeDialog('confirm-dialog'));
  $('#confirm-ok').addEventListener('click',()=>{const action=confirmAction;confirmAction=null;closeDialog('confirm-dialog');action?.();});
  $('#toast-action').addEventListener('click',()=>{const action=toastAction;$('#toast').hidden=true;toastAction=null;action?.();});
  $('#demo-toggle').addEventListener('click',()=>{if(timer.status!=='idle')return;state.showDemo=!state.showDemo;persist();renderAll();showToast(state.showDemo?'正在展示示例数据，正式测量记录已保留。':'已切换到你的正式测量数据。');});
  $('#settings-btn').addEventListener('click',openSettings);$('#edit-context').addEventListener('click',openSettings);
  $('#theme-toggle').addEventListener('click',toggleTheme);$('#settings-theme').addEventListener('click',toggleTheme);
  $('#help-btn').addEventListener('click',()=>openDialog('help-dialog'));
  $('#export-btn').addEventListener('click',openExport);$('#chart-export').addEventListener('click',exportChartPng);
  $('#manual-add').addEventListener('click',()=>openRecord());
  $('#records-all').addEventListener('click',()=>{$('#record-search').value='';renderAllRecords();openDialog('all-records-dialog');});
  $('#record-search').addEventListener('input',renderAllRecords);
  $$('.mode-switch [data-mode]').forEach(b=>b.addEventListener('click',()=>{if(timer.status!=='idle')return;switchToReal(false);active().config.mode=b.dataset.mode;persist();renderAll();}));
  $('#settings-form').addEventListener('submit',e=>{
    e.preventDefault();if(!idleForSettings())return;
    try {const c=readSettings();active().config=c;state.sound=$('#sound-input').checked;switchToReal(false);persist();renderAll();closeDialog('settings-dialog');showToast('测量设置已保存。');}catch(err){$('#settings-error').textContent=err.message;}
  });
  $('#session-select').addEventListener('change',()=>{if(!idleForSettings()){$('#session-select').value=state.activeId;return;}state.activeId=$('#session-select').value;state.showDemo=false;resetClock();fillSettings();persist();renderAll();});
  $('#new-session').addEventListener('click',()=>{
    if(!idleForSettings())return;
    try {if(state.sessions.length>=200)throw Error('最多保存 200 个批次。请导出备份。');const s=newSession(readSettings(),state.sessions.length+1);state.sessions.push(s);state.activeId=s.id;state.showDemo=false;state.sound=$('#sound-input').checked;resetClock();persist();renderAll();closeDialog('settings-dialog');showToast(`已新建${s.name}，之前的批次仍可在设置中打开。`);}catch(e){$('#settings-error').textContent=e.message;}
  });
  $('#record-form').addEventListener('submit',e=>{
    e.preventDefault();const value=Number($('#record-ct').value);
    if(!finite(value)||value<=0||value>86400){$('#record-error').textContent='请输入 0.01–86400 秒之间的 CT。';return;}
    switchToReal(false);let r=editingId?active().records.find(r=>r.id===editingId):null;
    if(!r){if(active().records.length>=10000){$('#record-error').textContent='当前批次已达到 10000 条，请新建测量批次。';return;}r={id:id(),seq:nextSeq(),ct:value,at:new Date().toISOString(),excluded:false,note:'',steps:[],source:'manual'};active().nextNumber=r.seq+1;active().records.push(r);}
    else if(r.source==='manual')r.ct=value;
    r.excluded=$('#record-excluded').value==='true';r.note=$('#record-note').value.trim();persist();renderAll();closeDialog('record-dialog');showToast('测量记录已保存。');
  });
  $('#import-btn').addEventListener('click',()=>$('#import-input').click());
  $('#import-input').addEventListener('change',async e=>{await importFile(e.target.files[0]);e.target.value='';});
  $$('[data-export]').forEach(b=>b.addEventListener('click',()=>exportData(b.dataset.export)));
  $$('[data-close]').forEach(b=>b.addEventListener('click',()=>closeDialog(b.dataset.close)));
  $$('dialog').forEach(d=>{
    d.addEventListener('click',e=>{if(e.target!==d)return;const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDialog(d.id);});
    d.addEventListener('close',()=>{hideTooltip();const parent=$$('dialog[open]').at(-1)||document.body;parent.append($('#tooltip'));parent.append($('#toast'));});
  });
  let ignoreClickUntil=0;
  document.addEventListener('click',e=>{if(performance.now()<ignoreClickUntil){e.preventDefault();e.stopImmediatePropagation();}},true);
  document.addEventListener('click',e=>{
    const focus=e.target.closest('[data-focus]');if(focus){focusChart(focus.dataset.focus);return;}
    const record=e.target.closest('[data-record]');if(record){openRecord(record.dataset.record);return;}
    const chart=e.target.closest('.chart-card');if(chart&&!e.target.closest('[data-tip]')){focusChart(chart.dataset.chart);return;}
    const tip=e.target.closest('[data-tip]');if(tip){const r=tip.getBoundingClientRect();showTooltip(tip,e.clientX||r.left+r.width/2,e.clientY||r.top+r.height/2,true);}else hideTooltip();
  });
  document.addEventListener('pointerover',e=>{if(e.pointerType==='touch')return;const el=e.target.closest('[data-tip]');if(el)showTooltip(el,e.clientX,e.clientY);});
  document.addEventListener('pointermove',e=>{if(tooltipTarget&&!tooltipTouch&&e.pointerType!=='touch')showTooltip(tooltipTarget,e.clientX,e.clientY);});
  document.addEventListener('pointerout',e=>{if(e.pointerType==='touch')return;const el=e.target.closest('[data-tip]');if(el&&!el.contains(e.relatedTarget))hideTooltip();});
  document.addEventListener('focusin',e=>{const el=e.target.closest('[data-tip]');if(el){const r=el.getBoundingClientRect();showTooltip(el,r.left+r.width/2,r.bottom);}});
  document.addEventListener('focusout',hideTooltip);window.addEventListener('scroll',hideTooltip,{passive:true});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){hideTooltip();return;}
    if(e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.isComposing||e.target.closest('input,textarea,select,[contenteditable=true]')||document.querySelector('dialog[open]'))return;
    if(e.code==='Space'){if(e.target.closest('button')&&e.target.id!=='primary-btn')return;e.preventDefault();primaryAction();}
    if(e.code==='KeyP'){e.preventDefault();if(timer.status==='running')pause();else if(timer.status==='paused')begin();}
    if(e.code==='KeyZ'){e.preventDefault();undo();}
  });
  $('#nav-timer').addEventListener('click',()=>switchView('timer'));$('#back-to-timer').addEventListener('click',()=>switchView('timer'));
  $('#nav-reports').addEventListener('click',()=>switchView('reports'));$('#open-reports').addEventListener('click',()=>switchView('reports'));
  let swipeStart=null,swipeConsumed=false;
  $('#workspace').addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button>0||!matchMedia('(max-width:900px)').matches||e.target.closest('input,select,textarea,button,.table-scroll')){swipeStart=null;return;}
    swipeConsumed=false;swipeStart={x:e.clientX,y:e.clientY,t:performance.now(),pointerId:e.pointerId};
  },{passive:true});
  $('#workspace').addEventListener('pointermove',e=>{
    if(!swipeStart||swipeStart.pointerId!==e.pointerId)return;
    const dx=e.clientX-swipeStart.x,dy=e.clientY-swipeStart.y;
    if(Math.abs(dx)>16&&Math.abs(dx)>Math.abs(dy)*1.6){
      try{$('#workspace').setPointerCapture(e.pointerId);}catch(err){}
    }
    if(Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*1.6){
      const next=dx>0&&view==='timer'?'reports':dx<0&&view==='reports'?'timer':null;
      if(next){swipeConsumed=true;ignoreClickUntil=Infinity;swipeStart=null;switchView(next);}
    }
  },{passive:true});
  $('#workspace').addEventListener('pointerup',e=>{
    if(!swipeStart||swipeStart.pointerId!==e.pointerId)return;const dx=e.clientX-swipeStart.x,dy=e.clientY-swipeStart.y,dt=performance.now()-swipeStart.t;swipeStart=null;
    if(dt<5000&&Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*1.6){ignoreClickUntil=performance.now()+450;if(dx>0&&view==='timer')switchView('reports');else if(dx<0&&view==='reports')switchView('timer');}
  },{passive:true});
  function finishSwipe(){if(swipeConsumed){ignoreClickUntil=performance.now()+350;swipeConsumed=false;}swipeStart=null;}
  document.addEventListener('pointerup',()=>{if(swipeConsumed)finishSwipe();},{passive:true});
  document.addEventListener('pointercancel',finishSwipe,{passive:true});
  window.addEventListener('blur',finishSwipe);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){if(timer.status==='running')pause(true);saveClock();}});
  window.addEventListener('pagehide',()=>{if(timer.status==='running')pause();saveClock();});
  window.addEventListener('beforeprint',preparePrint);window.addEventListener('afterprint',restoreAfterPrint);
  window.addEventListener('resize',()=>{clearTimeout(resizeTimeout);resizeTimeout=setTimeout(()=>{hideTooltip();scheduleCharts();},110);},{passive:true});
  setInterval(()=>{if(timer.status==='running')saveClock();},1000);
  hydrateIcons();applyTheme();renderAll();
  if(recoveryMessage)setTimeout(()=>{if(!recoveryMessage.startsWith('已恢复')||timer.status==='paused')showToast(recoveryMessage,'',null,6500);},350);
  try{localStorage.setItem(KEY+'-probe','1');localStorage.removeItem(KEY+'-probe');}catch(e){savedStatus(false);setTimeout(()=>showToast('此浏览器不允许本地保存，请测量后及时导出备份。'),450);}
  document.documentElement.dataset.ready='true';
})();

/* 冬の道場 稽古帳 — 非公式の手作り応援ページ
   データはすべてこの端末のブラウザ（localStorage）に保存。サーバーには送らない。 */
(() => {
'use strict';
const D = window.DOJO;
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KANJI = ['〇','一','二','三','四','五','六','七','八','九','十','十一'];
const SEC = {'1':'一ノ型 書き取り','2':'二ノ型 和英の太刀','3':'三ノ型 英和の太刀','X1':'雪中 一ノ型','X2':'雪中 二ノ型','X3':'雪中 三ノ型','P':'夜鳴き稽古'};
const SEC_SHORT = {'1':'一ノ型','2':'二ノ型','3':'三ノ型','X1':'雪中一ノ型','X2':'雪中二ノ型','X3':'雪中三ノ型','P':'夜鳴き'};
const SEC_NO = {'1':'1','2':'2','3':'3','X1':'1','X2':'2','X3':'3','P':'☾'};
const MAIN = ['1','2','3'];
const WD = ['日','月','火','水','木','金','土'];
const BOUT_TIME = {B1:'15:00〜17:00', B2:'16:00〜18:00'};

/* ---------- 稽古の単位（日付順） ---------- */
const UNITS = [];
D.days.forEach(d => UNITS.push({...d, kind:'day', title:`第${KANJI[+d.id]}日　${d.name}`, short:`DAY${d.id}`}));
D.mocks.forEach(m => UNITS.push({...m, kind:'mock', belt:'免許皆伝', title:m.name, short:m.id === 'M1' ? '一ノ陣' : '二ノ陣'}));
const ORDER = ['01','02','03','04','05','06','07','08','09','M1','10','11','M2'];
UNITS.sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
const U = Object.fromEntries(UNITS.map(u => [u.id, u]));
const nMain = u => MAIN.reduce((s, k) => s + u.secs[k].length, 0);
const lineOf = u => u.kind === 'mock' ? 150 : Math.round(nMain(u) * 0.75);
const fmtMD = iso => { const [, m, d] = iso.split('-'); return `${+m}/${+d}`; };
const wd = iso => WD[new Date(iso + 'T00:00').getDay()];

/* ---------- 保存 ---------- */
let canStore = true;
const ls = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { canStore = false; return false; } },
  del(k) { try { localStorage.removeItem(k); } catch {} }
};
try { localStorage.setItem('wd:test', '1'); localStorage.removeItem('wd:test'); } catch { canStore = false; }
const PK = 'wd:profiles';
const blank = () => ({v:1, rec:{}, tob:{}, chk:{}, wq:{}, lastBackup:null, created:Date.now()});
let profiles = ls.get(PK);
if (!profiles || !Array.isArray(profiles.list) || !profiles.list.length) profiles = {list:[{id:'u' + Date.now().toString(36), name:'門下生'}], cur:null};
if (!profiles.list.find(p => p.id === profiles.cur)) profiles.cur = profiles.list[0].id;
let S = load(profiles.cur);
const prefs = Object.assign({theme:'auto', viewDate:''}, ls.get('wd:prefs') || {});
function load(id) { const d = ls.get('wd:data:' + id); return d && d.v === 1 ? Object.assign(blank(), d) : blank(); }
function save() { if (!ls.set('wd:data:' + profiles.cur, S)) toast('保存できませんでした（プライベートモード等）'); ls.set(PK, profiles); askPersist(); }
function savePrefs() { ls.set('wd:prefs', prefs); }
let persistAsked = false;
function askPersist() { if (persistAsked || !navigator.storage || !navigator.storage.persist) return; persistAsked = true; navigator.storage.persist().catch(() => {}); }
const curName = () => (profiles.list.find(p => p.id === profiles.cur) || {}).name || '門下生';

/* ---------- 日付 ---------- */
const isoOf = t => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
const realToday = () => isoOf(new Date());
const today = () => prefs.viewDate || realToday();
const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00') - new Date(a + 'T00:00')) / 864e5);
const addDays = (iso, n) => { const t = new Date(iso + 'T00:00'); t.setDate(t.getDate() + n); return isoOf(t); };

/* ---------- 記録の計算 ---------- */
const rec = id => S.rec[id] || (S.rec[id] = {done:false, x:{}, t:0});
const wrongs = (id, sec) => (S.rec[id]?.x?.[sec]) || [];
const wrongMain = id => MAIN.reduce((s, k) => s + wrongs(id, k).length, 0);
const scoreOf = id => nMain(U[id]) - wrongMain(id);
const isDone = id => !!S.rec[id]?.done;
function beltNow() {
  const ok = ids => ids.every(isDone);
  if (ok(ORDER) && ['M1','M2'].every(m => scoreOf(m) >= 150)) return '免許皆伝';
  if (ok(['01','02','03','04','05','06'])) return '黒帯';
  if (ok(['01','02','03'])) return '茶帯';
  return '白帯';
}
function statusOf(d) {
  const r = {units:UNITS.filter(u => u.date === d), bout:D.bouts.find(b => b.date === d) || null, phase:'during'};
  if (d < UNITS[0].date) r.phase = 'before';
  if (d > D.bouts[1].date) r.phase = 'after';
  return r;
}
const behind = () => UNITS.filter(u => u.date < today() && !isDone(u.id));

/* ---------- 絵（表紙と同じ雪の夜の道場） ---------- */
function flakeSVG(cls, color = '#9FD6DB', style = '') {
  return `<svg class="${cls}" viewBox="-50 -50 100 100" aria-hidden="true"${style ? ` style="${style}"` : ''}><g stroke="${color}" stroke-width="3.2" stroke-linecap="round" fill="none">` +
    [0, 60, 120].map(r => `<g transform="rotate(${r})"><path d="M0-46V46"/><path d="M-10-36 0-26 10-36M-10 36 0 26 10 36M-7-18 0-12 7-18M-7 18 0 12 7 18"/></g>`).join('') + '</g></svg>';
}
function tree(x, base, h, op = 1) {
  const w = h * .62; let s = `<g opacity="${op}"><rect x="${x - 2}" y="${base - h * .12}" width="4" height="${h * .12}" fill="#3A2812"/>`;
  [[0, 1], [.28, .82], [.52, .6]].forEach(([t, k]) => {
    const top = base - h * .12 - h * (1 - t) * .95, bot = base - h * .12 - h * t * .6 - (t ? h * .08 : 0), hw = w / 2 * k;
    s += `<path d="M${x} ${top - h * .22}L${x + hw} ${bot}H${x - hw}Z" fill="#0E3438"/><path d="M${x - hw * .55} ${bot - h * .1}Q${x} ${bot - h * .18} ${x + hw * .55} ${bot - h * .1}L${x + hw * .7} ${bot - h * .04}Q${x} ${bot - h * .12} ${x - hw * .7} ${bot - h * .04}Z" fill="#fff" opacity=".9"/>`;
  });
  return s + `<path d="M${x - 3} ${base - h * 1.02}L${x} ${base - h * 1.1}L${x + 3} ${base - h * 1.02}Z" fill="#fff"/></g>`;
}
function dojoScene() {
  const doors = [0, 1, 2, 3].map(i => { const x = 190 + i * 21; return `<rect x="${x}" y="134" width="18" height="24" fill="#F4C96B"/><path d="M${x + 9} 134v24M${x} 142h18M${x} 150h18" stroke="#8A5A2E" stroke-width=".8"/>`; }).join('');
  return `<svg class="scene" viewBox="0 0 400 236" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs><radialGradient id="lamp" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFD98A" stop-opacity=".55"/><stop offset="1" stop-color="#FFD98A" stop-opacity="0"/></radialGradient></defs>
    <path d="M0 150 60 112 104 138 168 92 236 140 300 104 352 132 400 112V236H0Z" fill="#2A8A92" opacity=".35"/>
    <path d="M160 96 168 92 176 98 170 100ZM292 108 300 104 308 110 300 111Z" fill="#fff" opacity=".5"/>
    <path d="M0 178C90 162 160 186 250 174S360 160 400 172V236H0Z" fill="#DCEFF1"/>
    ${tree(36, 182, 40, .75)}${tree(64, 186, 30, .75)}
    <ellipse cx="230" cy="146" rx="90" ry="40" fill="url(#lamp)"/>
    <rect x="164" y="160" width="132" height="7" fill="#3B2A1D"/><rect x="172" y="167" width="116" height="4" fill="#2A1C12"/>
    <rect x="178" y="128" width="104" height="32" fill="#6B3E26"/>${doors}
    <rect x="178" y="128" width="5" height="32" fill="#4A2B18"/><rect x="277" y="128" width="5" height="32" fill="#4A2B18"/>
    <path d="M156 132H304L288 112H172Z" fill="#2B3138"/><path d="M152 133Q230 128 308 133L304 137Q230 132 156 137Z" fill="#1E2328"/>
    <path d="M172 112H288L295 121Q230 116 165 121Z" fill="#fff"/><path d="M168 120q4 6 8 0M200 118q3 5 6 0M250 118q3 6 6 0M282 120q4 5 8 0" fill="#fff"/>
    <path d="M190 112H270L258 94H202Z" fill="#2B3138"/><path d="M202 94H258L264 102Q230 98 196 102Z" fill="#fff"/>
    <rect x="204" y="89" width="52" height="6" rx="3" fill="#fff"/>
    <rect x="221" y="101" width="18" height="9" fill="#C9A46A" stroke="#6B3E26" stroke-width=".8"/>
    ${tree(132, 190, 66)}${tree(154, 194, 44)}${tree(322, 190, 62)}${tree(346, 194, 42)}${tree(374, 196, 30, .9)}
    <path d="M0 200C100 184 200 210 300 196S380 186 400 192V236H0Z" fill="var(--paper)"/>
    <g fill="#9FD6DB" opacity=".55"><ellipse cx="210" cy="214" rx="3" ry="1.6"/><ellipse cx="222" cy="220" rx="3" ry="1.6"/><ellipse cx="232" cy="212" rx="3" ry="1.6"/><ellipse cx="246" cy="219" rx="3" ry="1.6"/></g>
  </svg>`;
}
let flakes = '';
function snowfall() {
  if (!flakes) { const R = (a, b) => a + Math.random() * (b - a); for (let i = 0; i < 28; i++) flakes += `<i style="left:${R(0, 100).toFixed(1)}%;--s:${R(3, 7).toFixed(1)}px;--o:${R(.35, .85).toFixed(2)};--d:${R(8, 16).toFixed(1)}s;--dl:-${R(0, 16).toFixed(1)}s;--dx:${R(-24, 24).toFixed(0)}px;--y:${R(5, 70).toFixed(0)}%"></i>`; }
  return `<div class="snowfall" aria-hidden="true">${flakes}</div>`;
}
const phead = (en, title, desc) => `<section class="phead">${flakeSVG('bigflake')}<div class="en">${en}</div><h2>${title}</h2>${desc ? `<p>${desc}</p>` : ''}</section>`;

/* ---------- 共通 ---------- */
let tab = 'home', recSel = null, tobF = {st:'todo', rg:'all', q:'', sort:'L'};
const view = $('#view');
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('show'), 1900); }
function applyTheme() { if (prefs.theme === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.dataset.theme = prefs.theme; }
function header() {
  $('#who').textContent = `${curName()} の稽古帳` + (prefs.viewDate ? `　表示日 ${fmtMD(prefs.viewDate)}` : '');
  const b = beltNow(); const c = $('#beltChip'); c.textContent = b; c.className = 'belt-chip b-' + b;
}
const footer = () => `<footer class="foot"><b class="brandline">${flakeSVG('')}冬の道場 稽古帳</b><div class="tagline">Winter Vocabulary Dojo — keep training, one day at a time.</div>
  <p style="margin-top:10px">「冬の道場 突破ドリル」に取り組む人のための<b>非公式の手作り応援ページ</b>です。教材の出版社・学校・塾とは関係ありません。単語・例文・和訳・問題文は載せていません（単語稽古で使う単語帳は、各自が自分で入力してこの端末に保存するもの）。中身は手元のLEAPとドリルで確かめてください。記録はこの端末のブラウザだけに保存されます。</p></footer>`;
function render() {
  header();
  document.querySelectorAll('.tabs button').forEach(b => { b.classList.toggle('on', b.dataset.tab === tab); b.setAttribute('aria-current', b.dataset.tab === tab ? 'page' : 'false'); });
  view.innerHTML = ({home:vHome, rec:vRec, tob:vTob, word:vWord, plan:vPlan, set:vSet}[tab])() + footer();
  if (tab === 'rec') { const on = $('.daypick .on'), dp = $('.daypick'); if (on && dp) dp.scrollLeft = on.offsetLeft - (dp.clientWidth - on.offsetWidth) / 2; } // 縦にはスクロールさせない
}
function go(t) { if (t !== 'word') Q = null; tab = t; render(); window.scrollTo(0, 0); }

/* ---------- 部品 ---------- */
function fuda(u) {
  const x = u.secs.X1 ? `<div class="r">＋${u.id === '04' ? '雪中稽古' : '雪中合宿'}　追加稽古 ${u.secs.X1.length + u.secs.X2.length + u.secs.X3.length}問</div>` : '';
  const time = u.kind === 'mock' ? '80分・LEAPは閉じる' : (u.secs.X1 ? '目安70分＋夜鳴き10分' : '目安40分＋夜鳴き10分');
  return `<div class="fuda"><div class="d">${esc(u.label)}<span>${u.kind === 'day' ? 'DAY ' + u.id : '雪中模試'}</span><span class="beltb b-${u.belt}">${u.belt}</span></div>
    <div class="n">${esc(u.title)}</div><div class="r">LEAP ${u.lo}〜${u.hi}　${nMain(u)}問</div>${x}
    <div class="r" style="font-weight:400;font-size:13px">${time}　突破ライン ${lineOf(u)}${u.kind === 'mock' ? '点' : '問'}</div><div class="w"><b>師範の一言</b>${esc(u.word)}</div></div>`;
}
function scoreCard(u, live) {
  const id = u.id, n = nMain(u), sc = scoreOf(id), line = lineOf(u), done = isDone(id), ok = sc >= line, show = done || live;
  const stamp = done ? (ok ? `<span class="inkan${u.kind === 'mock' ? ' gold' : ''}">${u.kind === 'mock' ? '免許<br>皆伝' : '合格<br>之印'}</span>` : '<span class="saicho">再挑</span>') : '';
  return `<div class="spread"><div><div class="muted small">本日の戦果${done ? '' : live ? '（丸つけ中）' : ''}</div><div class="score"><b>${show ? sc : '−'}</b><span>／${n}${u.kind === 'mock' ? '点' : '問'}</span></div></div>${stamp}</div>
    <div class="meter"><em class="${ok ? '' : 'ng'}" style="width:${(show ? sc : 0) / n * 100}%"></em><i style="left:${line / n * 100}%"></i></div>
    <div class="small">突破ライン <b>${line}</b>　${show ? `<span class="verdict ${ok ? 'ok' : 'ng'}">${ok ? `${sc - line}こえ` : `あと${line - sc}`}</span>` : '<span class="muted">まだ丸つけしていない</span>'}</div>`;
}
function calendar() {
  const d = today(); let h = '<div class="cal">';
  for (let i = 0; i < 14; i++) {
    const iso = addDays('2026-12-08', i), w = wd(iso), we = w === '土' || w === '日';
    const b = D.bouts.find(x => x.date === iso), us = UNITS.filter(u => u.date === iso);
    let cls = 'c', lab = '', rg = '', target = '', done = false;
    if (b) { cls += ' bout'; lab = b.id === 'B1' ? '本番①' : '本番②'; rg = BOUT_TIME[b.id].slice(0, 5) + '〜'; done = d > iso; }
    else if (us.length) {
      const u = us.find(x => x.kind === 'day') || us[0]; target = u.id;
      if (u.kind === 'mock') { cls += ' mock'; lab = '模試①'; rg = '200問'; }
      else { lab = 'DAY ' + u.id; rg = us.length > 1 ? '＋模試②' : u.secs.X1 ? '＋総復習' : u.lo + '〜'; }
      done = us.every(x => isDone(x.id));
      if (!done && iso < d) cls += ' late';
    }
    if (done) cls += ' done'; if (iso === d) cls += ' now';
    h += `<button class="${cls}" ${target ? `data-rec="${target}"` : 'data-go="tob"'} aria-label="${fmtMD(iso)} ${lab}${done ? ' 完了' : ''}"><span class="dt">${fmtMD(iso)}<i class="${we ? 'we' : ''}">${w}</i></span><b>${lab}</b><span class="rg">${rg}</span><span class="bx">${done ? '✓' : ''}</span></button>`;
  }
  return h + '</div><div class="legend"><span><i style="background:var(--deep)"></i>雪中模試</span><span><i style="background:var(--orange)"></i>本試合</span><span><i style="border:2px solid var(--orange)"></i>今日</span><span>✓＝丸つけ完了</span></div>';
}
function needBackup() {
  const has = Object.keys(S.rec).length || Object.keys(S.tob).length;
  return has && (!S.lastBackup || Date.now() - S.lastBackup > 3 * 864e5);
}

/* ---------- 今日 ---------- */
function vHome() {
  const d = today(), st = statusOf(d);
  const cd = D.bouts.map(b => { const k = daysBetween(d, b.date); return `<div class="${k === 0 ? 'today' : ''}"><small>${b.name}　${b.label}</small><b>${k > 0 ? `あと${k}<em>日</em>` : k === 0 ? '今日' : '終了'}</b></div>`; }).join('');
  let h = `<section class="hero"><div class="glow"></div>${flakeSVG('bigflake')}${snowfall()}${dojoScene()}
    <div class="badge150"><div><span>突破ライン</span><b>150</b><small>／200点</small></div></div>
    <div class="inner"><span class="tag">非公式の応援ページ</span><div class="en">Winter Vocabulary Dojo</div><h1>冬の道場</h1>
    <div><span class="band"><b>稽古帳</b><small>LEAP 1101〜2100</small></span></div>
    <p class="lead">毎日一回の稽古を記録して、×の語を討ちとる。<br>13日で、本試合の突破ラインへ。</p><div class="cdown">${cd}</div></div></section><div class="wrap">`;
  if (!canStore) h += `<div class="warn" style="margin-top:14px">このブラウザでは記録を保存できない設定になっています（プライベートモードなど）。通常のモードで開いてください。</div>`;
  if (needBackup()) h += `<div class="warn" style="margin-top:14px"><b>バックアップしよう。</b>記録はこの端末のブラウザにだけ保存されている。履歴やサイトデータを消すと記録も消えるので、ときどき保存しておこう。<div class="row" style="margin-top:8px"><button class="btn sm pri" data-act="exportFile">今すぐファイルに保存</button><button class="btn sm" data-go="set">設定を開く</button></div></div>`;
  if (st.bout) {
    const prev = st.bout.id === 'B1' ? 'M1' : 'M2';
    h += `<h3 class="sq">今日は${st.bout.name}</h3><div class="card dark"><div class="spread"><div><div style="font-family:var(--mincho);font-size:24px;font-weight:800;letter-spacing:.12em">帯を締めよ。</div><div class="small" style="color:var(--ice)">${BOUT_TIME[st.bout.id]}　LEAP ${st.bout.lo}〜${st.bout.hi}</div></div><div class="badge150" style="position:static;width:84px;height:84px"><div><span style="font-size:9px">突破</span><b style="font-size:32px">150</b></div></div></div>
      <p class="small" style="margin-top:8px">200点満点、四問中三問を制すれば突破。昨夜の${U[prev].short}：<b>${isDone(prev) ? scoreOf(prev) + '点' : '未記録'}</b>。試合前は討伐録の未討伐だけを見直し、新しい語に手を広げない。</p>
      <div class="row" style="margin-top:10px"><button class="btn pri" data-go="tob">討伐録を開く</button><button class="btn" data-go="plan">当日チェックリスト</button></div></div>`;
  }
  if (st.phase === 'before') h += `<h3 class="sq">入門前</h3><p class="muted" style="margin-bottom:10px">12/8（火）から第一日が始まる。予習プリントで範囲を声に出して読んでおこう。</p>` + fuda(U['01']);
  if (st.phase === 'after') h += `<h3 class="sq">修了</h3><div class="card hot"><h4>よく戦った。</h4><p class="small">記録は消さずに残しておける。設定からバックアップを保存しておこう。</p></div>`;
  st.units.forEach(u => {
    h += `<h3 class="sq">${u.kind === 'mock' ? '今夜の陣' : '今日の稽古'}<small>${fmtMD(u.date)}（${wd(u.date)}）</small></h3>` + fuda(u) +
      `<div class="card">${scoreCard(u)}<button class="btn ${isDone(u.id) ? '' : 'pri'} block" style="margin-top:12px" data-rec="${u.id}">${isDone(u.id) ? '記録を見直す' : '丸つけして×を記録する'}</button></div>`;
  });
  if (st.phase === 'during' && !st.units.length && !st.bout) h += `<h3 class="sq">今日は割り当てのない日</h3><div class="card"><p class="small">討伐録の未討伐を二太刀まで決めよう。遅れがあればここで取り戻す。</p></div>`;
  const late = behind();
  if (late.length) h += `<div class="card hot" style="margin-top:6px"><h4>遅れている稽古　${late.length}回分</h4><div class="row">${late.map(u => `<button class="chip" data-rec="${u.id}">${u.short}</button>`).join('')}</div><button class="btn sm" style="margin-top:10px" data-go="plan">立て直しプランを見る</button></div>`;
  h += `<h3 class="sq">13日間のロードマップ<small>マスをタップで記録へ</small></h3>${calendar()}`;
  const all = Object.values(S.tob), todo = all.filter(t => !(t.a && t.b)).length;
  h += `<h3 class="sq">討伐録</h3><div class="tally"><div class="a"><small>未討伐</small><b>${todo}</b></div><div><small>討伐済</small><b>${all.length - todo}</b></div><div><small>今の帯</small><b style="font-family:var(--mincho);font-size:22px;line-height:1.6">${beltNow()}</b></div></div>
    <button class="btn block" data-go="tob">討伐録を開く</button>`;
  h += `<h3 class="sq">問題の形式</h3><div class="pills"><div class="pill"><i>1</i><b>書き取り</b><span>頭文字がヒント<br>配点の半分</span></div><div class="pill"><i>2</i><b>日→英</b><span>4択</span></div><div class="pill"><i>3</i><b>英→日</b><span>4択</span></div></div>`;
  h += `<h3 class="sq">一日の稽古の作法</h3><div class="card"><ol class="steps"><li><b>研ぐ　15〜20分</b>予習プリントかLEAPで、今日の範囲を声に出して読む。</li><li><b>斬る　30〜40分</b>一ノ型〜三ノ型を、LEAPを見ずに解く。</li><li><b>確かめる　5分</b>師範の答えで丸つけ。このページで×の番号をタップ。</li><li><b>討伐録に記す　5分</b>×の語は自動で討伐録へ。寝る前と翌朝に二度斬る。</li><li><b>夜鳴き稽古　余力があれば10分</b>頭文字なしで15問。</li></ol><p class="small muted" style="margin-top:6px">時間がない日は①〜③だけでよい。</p></div>`;
  return h + '</div>';
}

/* ---------- 記録 ---------- */
function defaultUnit() { const d = today(); const u = UNITS.filter(x => x.date <= d).pop(); return (u || UNITS[0]).id; }
function vRec() {
  const id = recSel || (recSel = defaultUnit()); const u = U[id];
  let h = phead('Training Log', '稽古の記録', '丸つけをしたら、×だった小問の番号をタップ。×の語のLEAP番号は自動で討伐録に入る。') + '<div class="wrap"><div class="daypick">' + UNITS.map(x => {
    const cls = [x.id === id ? 'on' : '', x.kind === 'mock' ? 'mock' : '', isDone(x.id) ? (scoreOf(x.id) >= lineOf(x) ? 'ok' : 'ng') : ''].join(' ');
    return `<button class="${cls}" data-sel="${x.id}"><b>${x.kind === 'day' ? x.id : x.short}</b>${fmtMD(x.date)}（${wd(x.date)}）</button>`;
  }).join('') + '</div>';
  h += fuda(u) + `<div class="card">${scoreCard(u, true)}<button class="btn dk sm block" data-act="report" style="margin-top:12px">${flakeSVG('', '#9FD6DB', 'width:16px')}報告カードを作る（スクショ用）</button></div>`;
  Object.keys(u.secs).forEach(k => {
    const arr = u.secs[k], w = new Set(wrongs(id, k));
    const extra = k === 'X1' ? `<p class="small muted">${esc(u.xnote)}。点は本日の戦果の外。</p>` : k === 'P' ? `<p class="small muted">頭文字なし。${esc(u.pnote)}15問。点は本日の戦果の外。</p>` : '';
    h += `<div class="sec"><h4><span class="kt"><i class="${k[0] === 'X' ? 'x' : k === 'P' ? 'p' : ''}">${SEC_NO[k]}</i>${SEC[k]}</span><small>○ ${arr.length - w.size}／${arr.length}</small></h4>${extra}<div class="grid">` +
      arr.map((L, i) => `<button class="${w.has(i + 1) ? 'x' : ''}" data-x="${k}:${i + 1}" aria-pressed="${w.has(i + 1)}" aria-label="${SEC_SHORT[k]} ${i + 1}番">${i + 1}</button>`).join('') + '</div></div>';
  });
  h += `<div class="sticky-done"><button class="btn ${isDone(id) ? 'dk' : 'pri'} block" data-act="done">${isDone(id) ? '丸つけ完了を取り消す' : '丸つけ完了（この日の記録を確定）'}</button></div>`;
  h += `<h3 class="sq">戦果の推移</h3><div class="card">${chart()}<p class="small muted">正答率（％）で表示。橙の点線が突破ライン75％（四問中三問）。</p></div>`;
  h += `<h3 class="sq">型ごとの失点</h3><div class="card">${bars()}</div>`;
  return h + '</div>';
}
function chart() {
  const W = 640, H = 250, l = 38, r = 14, t = 16, b = 36, pts = [];
  const xs = i => l + (W - l - r) * i / (ORDER.length - 1), ys = p => t + (H - t - b) * (1 - (p - 40) / 60);
  let g = `<rect x="${l}" y="${ys(100)}" width="${W - l - r}" height="${ys(75) - ys(100)}" fill="var(--ok-soft)" opacity=".7"/>`;
  for (let p = 40; p <= 100; p += 10) g += `<line x1="${l}" x2="${W - r}" y1="${ys(p)}" y2="${ys(p)}" stroke="var(--line)"/><text x="${l - 8}" y="${ys(p) + 4}" font-size="12" text-anchor="end" fill="var(--sub)" font-family="Oswald,sans-serif">${p}</text>`;
  g += `<line x1="${l}" x2="${W - r}" y1="${ys(75)}" y2="${ys(75)}" stroke="#FF4B00" stroke-dasharray="7 5" stroke-width="2"/><text x="${W - r}" y="${ys(75) - 6}" font-size="12" text-anchor="end" fill="#FF4B00" font-weight="700">突破ライン</text>`;
  ORDER.forEach((id, i) => {
    const m = U[id].kind === 'mock';
    if (m) g += `<rect x="${xs(i) - 14}" y="${t}" width="28" height="${H - t - b}" fill="var(--deep)" opacity=".08"/>`;
    g += `<text x="${xs(i)}" y="${H - 12}" font-size="12" text-anchor="middle" fill="var(--sub)" font-family="Oswald,sans-serif">${m ? (id === 'M1' ? '陣①' : '陣②') : id}</text>`;
    if (isDone(id)) pts.push([xs(i), ys(Math.max(40, 100 * scoreOf(id) / nMain(U[id]))), scoreOf(id) >= lineOf(U[id]), id]);
  });
  if (pts.length > 1) g += `<polyline fill="none" stroke="var(--teal)" stroke-width="3" stroke-linejoin="round" points="${pts.map(p => p[0] + ',' + p[1]).join(' ')}"/>`;
  pts.forEach(p => g += `<circle cx="${p[0]}" cy="${p[1]}" r="7" fill="${p[2] ? '#1F9EA8' : '#FF4B00'}" stroke="var(--card)" stroke-width="2.5"><title>${U[p[3]].short} ${scoreOf(p[3])}/${nMain(U[p[3]])}</title></circle>`);
  if (!pts.length) g += `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" font-size="15" fill="var(--sub)">丸つけ完了した日がここに並ぶ</text>`;
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="正答率の推移">${g}</svg></div>`;
}
function bars() {
  const grp = {'一ノ型':['1','X1'],'二ノ型':['2','X2'],'三ノ型':['3','X3'],'夜鳴き':['P']};
  const rows = Object.entries(grp).map(([nm, ks]) => {
    let n = 0, w = 0;
    UNITS.filter(u => isDone(u.id)).forEach(u => ks.forEach(k => { if (u.secs[k]) { n += u.secs[k].length; w += wrongs(u.id, k).length; } }));
    return [nm, n, w];
  });
  if (!rows.some(r => r[1])) return '<p class="muted small">丸つけ完了した日がまだない。</p>';
  const worst = rows.filter(r => r[1]).sort((a, b) => b[2] / b[1] - a[2] / a[1])[0];
  return '<div class="bars">' + rows.map(([nm, n, w]) => `<div class="bar"><span>${nm}</span><i><em style="width:${n ? Math.round(100 * w / n) : 0}%"></em></i><span>${n ? Math.round(100 * w / n) + '%' : '−'}</span></div>`).join('') +
    `</div><p class="small" style="margin-top:8px">×の割合がいちばん高いのは <b>${worst[0]}</b>。${worst[0] === '一ノ型' || worst[0] === '夜鳴き' ? '作戦の「つづりのコツ集」を読もう。' : '例文の場面ごと意味を覚え直そう。'}</p>`;
}
function toggleX(k, q) {
  const u = U[recSel], r = rec(recSel); const arr = new Set(r.x[k] || []);
  const key = `${recSel}-${k}-${q}`;
  if (arr.has(q)) {
    const t = S.tob[key];
    if (t && (t.memo || t.a || t.b) && !confirm('この×を取り消すと、討伐録のメモやチェックも消えます。よいですか？')) return;
    arr.delete(q); delete S.tob[key];
  } else {
    arr.add(q); S.tob[key] = {L:u.secs[k][q - 1], memo:'', a:false, b:false, src:{u:recSel, k, q}, t:Date.now()};
  }
  r.x[k] = [...arr].sort((a, b) => a - b); r.t = Date.now(); save(); render();
}

/* ---------- 討伐録 ---------- */
function vTob() {
  const all = Object.entries(S.tob);
  const cnt = {}; all.forEach(([, t]) => cnt[t.L] = (cnt[t.L] || 0) + 1);
  const list = all.filter(([, t]) => {
    if (tobF.st === 'todo' && t.a && t.b) return false;
    if (tobF.st === 'done' && !(t.a && t.b)) return false;
    if (tobF.rg === '1' && t.L > 1600) return false;
    if (tobF.rg === '2' && t.L < 1601) return false;
    if (tobF.q) { const q = tobF.q.trim(); if (!(String(t.L).includes(q) || (t.memo || '').includes(q))) return false; }
    return true;
  });
  list.sort((a, b) => tobF.sort === 'L' ? a[1].L - b[1].L || a[1].t - b[1].t : b[1].t - a[1].t);
  const todo = all.filter(([, t]) => !(t.a && t.b)).length;
  let h = phead('Hunting Record', '討伐録', '本番前の最終武器リスト。LEAPで番号を引いて例文を音読し、言えたら一太刀。翌朝も言えたら二太刀。両方決まれば「討」。') +
    `<div class="wrap"><div class="tally"><div class="a"><small>未討伐</small><b>${todo}</b></div><div><small>討伐済</small><b>${all.length - todo}</b></div><div><small>合計</small><b>${all.length}</b></div></div>
    <div class="filters">${[['todo','未討伐'],['done','討伐済'],['all','すべて']].map(([v, t]) => `<button class="chip ${tobF.st === v ? 'on' : ''}" data-f="st:${v}">${t}</button>`).join('')}</div>
    <div class="filters">${[['all','全範囲'],['1','① 1101-1600'],['2','② 1601-2100']].map(([v, t]) => `<button class="chip ${tobF.rg === v ? 'on' : ''}" data-f="rg:${v}">${t}</button>`).join('')}</div>
    <div class="row" style="margin-bottom:12px"><input type="text" inputmode="search" id="tobq" placeholder="番号・メモで検索" value="${esc(tobF.q)}" style="flex:1;min-width:150px"><button class="chip ${tobF.sort === 'L' ? 'on' : ''}" data-f="sort:L">番号順</button><button class="chip ${tobF.sort === 't' ? 'on' : ''}" data-f="sort:t">新しい順</button></div>`;
  if (!list.length) h += `<div class="card" style="text-align:center;padding:26px 16px">${flakeSVG('', '#1F9EA8', 'width:46px;margin:0 auto 8px')}<p class="muted">${all.length ? '条件に合う語はない。' : 'まだ×の記録がない。<br>記録で×の番号をタップすると、ここに並ぶ。'}</p></div>`;
  list.forEach(([key, t]) => {
    const src = t.src ? `${U[t.src.u].short}　${SEC_SHORT[t.src.k]} ${t.src.q}番` : '手で追加';
    h += `<div class="tob ${t.a && t.b ? 'done' : ''}"><div class="h"><div><div class="L"><small>LEAP</small>${t.L}${cnt[t.L] > 1 ? `<span class="dup">×${cnt[t.L]}回</span>` : ''}</div><div class="src">${src}</div></div>${t.a && t.b ? '<span class="tobu">討</span>' : ''}</div>
      <div class="cks"><button class="ck ${t.a ? 'on' : ''}" data-ck="${key}:a">一太刀 寝る前</button><button class="ck ${t.b ? 'on' : ''}" data-ck="${key}:b">二太刀 翌朝</button></div>
      <div class="memo"><textarea data-memo="${key}" rows="1" placeholder="自分用メモ（覚え方・まちがえたつづり など）">${esc(t.memo)}</textarea></div>
      <div class="row" style="justify-content:flex-end;margin-top:6px">${t.src ? `<button class="btn sm ghost" data-rec="${t.src.u}">記録を見る</button>` : ''}<button class="btn sm ghost" data-del="${key}">削除</button></div></div>`;
  });
  h += `<details style="margin-top:16px"><summary><span class="ic">＋</span>LEAP番号を手で追加</summary><div><p class="small muted">模試や小テストで落とした語、気になった語も追加できる。</p>
    <label class="f" for="addL">LEAP番号（1101〜2100）</label><input type="text" id="addL" inputmode="numeric" min="1101" max="2100">
    <label class="f" for="addM">メモ（任意）</label><input type="text" id="addM" maxlength="200">
    <button class="btn pri block" style="margin-top:12px" data-act="addTob">討伐録に追加</button></div></details>
    <div class="note">本試合の前夜は「未討伐」と範囲（①か②）でしぼりこんで、ここだけを見直そう。</div>`;
  return h + '</div>';
}

/* ---------- 報告カード（スクショ用。番号と点数だけ） ---------- */
let repMode = null;
const nowStr = () => new Date().toLocaleString('ja-JP', {month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit'});
function wrongLs(id, k) { const u = U[id]; return wrongs(id, k).map(q => u.secs[k][q - 1]).sort((a, b) => a - b); }
function verdictOf(id) { const u = U[id]; if (!isDone(id)) return ['mi', '丸つけ中']; return scoreOf(id) >= lineOf(u) ? ['ok', u.kind === 'mock' ? '免許皆伝' : '合格'] : ['ng', '再挑']; }
function repDay(id) {
  const u = U[id], n = nMain(u), sc = scoreOf(id), line = lineOf(u), [vc, vt] = verdictOf(id);
  const rows = Object.keys(u.secs).map(k => {
    const ls = wrongLs(id, k), tot = u.secs[k].length, out = !MAIN.includes(k);
    return `<tr class="${out ? 'out' : ''}"><th>${SEC_SHORT[k]}${out ? '<small>点外</small>' : ''}</th><td class="c">${tot - ls.length}<small>／${tot}</small></td><td>${ls.length ? ls.map(L => `<span class="ln">${L}</span>`).join('') : '<span class="none">なし</span>'}</td></tr>`;
  }).join('');
  const allW = Object.keys(u.secs).reduce((s, k) => s + wrongs(id, k).length, 0);
  return `<div class="rtitle"><b>${u.kind === 'day' ? 'DAY' + u.id : u.short}</b><span>${fmtMD(u.date)}（${wd(u.date)}）</span><em>${esc(u.title)}</em></div>
    <div class="rscore"><div><small>戦果</small><b>${sc}</b><span>／${n}${u.kind === 'mock' ? '点' : '問'}</span><div class="rl">突破ライン ${line}　${sc >= line ? `+${sc - line}` : `あと${line - sc}`}</div></div><span class="rv ${vc}">${vt}</span></div>
    <table class="rt"><thead><tr><th>型</th><th>正解</th><th>×だったLEAP番号</th></tr></thead><tbody>${rows}</tbody></table>
    <div class="rsum">×の合計 <b>${allW}</b> 語（点外もふくむ）</div>`;
}
const hasRec = id => !!S.rec[id] && (isDone(id) || Object.values(S.rec[id].x || {}).some(a => a.length));
const unitName = u => u.kind === 'day' ? 'DAY' + u.id : u.short;
function repAll() {
  const recd = UNITS.filter(u => hasRec(u.id)), none = UNITS.filter(u => !hasRec(u.id) && u.date <= today());
  const pass = recd.filter(u => isDone(u.id) && scoreOf(u.id) >= lineOf(u)).length;
  const totX = recd.reduce((s, u) => s + Object.keys(u.secs).reduce((t, k) => t + wrongs(u.id, k).length, 0), 0);
  const rows = recd.map(u => {
    const id = u.id;
    const [vc, vt] = verdictOf(id), ls = MAIN.flatMap(k => wrongLs(id, k)).sort((a, b) => a - b), ex = Object.keys(u.secs).filter(k => !MAIN.includes(k)).flatMap(k => wrongLs(id, k));
    return `<tr><th>${u.kind === 'day' ? 'DAY' + u.id : u.short}<small>${fmtMD(u.date)}</small></th><td class="c">${scoreOf(id)}<small>／${nMain(u)}</small><span class="rv sm ${vc}">${vt}</span></td><td>${ls.map(L => `<span class="ln">${L}</span>`).join('') || '<span class="none">×なし</span>'}${ex.length ? `<div class="exl">点外 ${ex.map(L => `<span class="ln o">${L}</span>`).join('')}</div>` : ''}</td></tr>`;
  }).join('') || '<tr><td colspan="3"><span class="none">まだ記録がない</span></td></tr>';
  return `<div class="rtitle"><b>全日まとめ</b><span>12/8〜12/21</span></div>
    <div class="rstats"><div><small>記録した日</small><b>${recd.length}</b></div><div><small>合格</small><b>${pass}</b></div><div><small>×の合計</small><b class="o">${totX}</b></div></div>
    ${none.length ? `<p class="rnone">未記録：${none.map(unitName).join('・')}</p>` : ''}<table class="rt all"><thead><tr><th>日</th><th>戦果</th><th>×だったLEAP番号</th></tr></thead><tbody>${rows}</tbody></table>`;
}
function repText() {
  const one = id => { const u = U[id], [, vt] = verdictOf(id); const parts = Object.keys(u.secs).map(k => { const l = wrongLs(id, k); return l.length ? `${SEC_SHORT[k]} ${l.join(',')}` : ''; }).filter(Boolean);
    return `${u.kind === 'day' ? 'DAY' + u.id : u.short} ${fmtMD(u.date)}　${scoreOf(id)}/${nMain(u)}（ライン${lineOf(u)}）${vt}\n×LEAP：${parts.join(' ／ ') || 'なし'}`; };
  const ids = repMode === 'all' ? UNITS.filter(u => hasRec(u.id)).map(u => u.id) : [recSel];
  return `【冬の道場 稽古報告】${curName()}\n` + ids.map(one).join('\n') + `\n（${nowStr()} 作成）`;
}
function openReport(mode) {
  repMode = mode; let el = $('#report');
  if (!el) { el = document.createElement('div'); el.id = 'report'; el.className = 'rep'; document.body.appendChild(el); el.addEventListener('click', repClick); }
  el.innerHTML = `<div class="rcard"><div class="rhead">${flakeSVG('rfl')}<div class="en">Training Report</div><h2>冬の道場 稽古報告</h2><div class="who">${esc(curName())}<span>${nowStr()} 作成</span></div></div>
    <div class="rbody">${mode === 'all' ? repAll() : repDay(recSel)}</div><div class="rfoot">非公式の手作り応援ページ「冬の道場 稽古帳」より／番号のみ記載</div></div>
    <div class="rtools"><div class="filters"><button class="chip ${mode === 'day' ? 'on' : ''}" data-r="day">この日</button><button class="chip ${mode === 'all' ? 'on' : ''}" data-r="all">全日まとめ</button></div>
    <p class="small">このカードをスクリーンショットして送ろう。文字で送るなら「文字でコピー」。</p>
    <div class="row"><button class="btn pri" data-r="copy">文字でコピー</button><button class="btn" data-r="close">閉じる</button></div></div>`;
  el.hidden = false; el.scrollTop = 0; document.body.style.overflow = 'hidden';
}
async function repClick(e) {
  const b = e.target.closest('[data-r]'); if (!b) return; const a = b.dataset.r;
  if (a === 'close') { $('#report').hidden = true; document.body.style.overflow = ''; }
  else if (a === 'copy') { try { await navigator.clipboard.writeText(repText()); toast('報告を文字でコピーした'); } catch { prompt('コピーしてね', repText()); } }
  else openReport(a);
}

/* ---------- 単語稽古（単語データは各自が読みこむ。ページには一語も含まない） ---------- */
const WK = 'wd:words';
const halfWidth = s => String(s ?? '').replace(/[\uFF01-\uFF5E]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/\u3000/g, ' ');
const fixIds = l => l.map(w => w.id ? w : Object.assign(w, {id:String(w.L)}));
let WL = (() => { const w = ls.get(WK); return w && Array.isArray(w.list) ? fixIds(w.list) : []; })();
function saveWords() { if (!ls.set(WK, {v:1, list:WL})) toast('単語帳を保存できませんでした'); askPersist(); }
const MODES = {ej:['英→日','English → 日本語'], je:['日→英','日本語 → English'], fc:['カード','Flash Card'], sp:['つづり','Spelling'], cz:['穴埋め','Cloze']};
let W = Object.assign({mode:'ej', lo:1101, hi:1183, pre:'01', n:'20', ord:'rand', fcDir:'ej'}, prefs.w || {});
let Q = null;
const norm = s => halfWidth(s).toLowerCase().replace(/[’‘`]/g, "'").replace(/[.,!?;:]+$/g, '').replace(/\s+/g, ' ').trim();
const wkey = w => w.id;
function wst() { // 学習記録は id ごと。旧形式（番号:英語）のキーは id に引きつぐ
  if (!S.wq) S.wq = {};
  if (!S.wqv) { WL.forEach(w => { const o = S.wq[w.L + ':' + w.en]; if (o && !S.wq[w.id]) S.wq[w.id] = o; }); Object.keys(S.wq).forEach(k => { if (k.includes(':')) delete S.wq[k]; }); S.wqv = 2; }
  return S.wq;
}

function parseJSONBook(text) {
  let j; try { j = JSON.parse(text.replace(/^\uFEFF/, '')); } catch { return null; }
  const cards = Array.isArray(j) ? j : j && Array.isArray(j.cards) ? j.cards : null; if (!cards) return null;
  const out = [], bad = [];
  cards.forEach((c, i) => {
    const t = c && (c.t ?? c.en), m = c && (c.m ?? c.ja);
    const id = halfWidth(c && (c.id ?? c.n ?? '')).trim();
    const L = parseInt(halfWidth(c && (c.n ?? c.id)), 10);
    if (!id || !t || !m) { bad.push(i + 1); return; }
    let ex = c.e || '', exj = c.ej || '';
    if (!ex && Array.isArray(c.xs) && c.xs[0]) { ex = c.xs[0][1] || ''; exj = c.xs[0][2] || ''; }
    out.push({id:id.slice(0, 40), L:L > 0 ? L : 0, en:String(t).slice(0, 80), ja:String(m).slice(0, 160), ex:String(ex).slice(0, 300), exj:String(exj).slice(0, 300)});
  });
  return {out, bad, title:j.title};
}
function parseRows(text) {
  const t0 = text.replace(/^\uFEFF/, '').trimStart();
  if (t0[0] === '{' || t0[0] === '[') { const r = parseJSONBook(t0); if (r) return r; }
  const out = [], bad = [];
  text.replace(/^﻿/, '').split(/\r?\n/).forEach((line, i) => {
    if (!line.trim() || line.trim().startsWith('#')) return;
    let c;
    if (line.includes('\t')) c = line.split('\t');
    else { c = []; let cur = '', q = false; for (let j = 0; j < line.length; j++) { const ch = line[j];
      if (q) { if (ch === '"' && line[j + 1] === '"') { cur += '"'; j++; } else if (ch === '"') q = false; else cur += ch; }
      else if (ch === '"') q = true; else if (ch === ',') { c.push(cur); cur = ''; } else cur += ch; } c.push(cur); }
    c = c.map(x => x.trim());
    const id = halfWidth(c[0]).trim(), L = parseInt(id, 10);
    if (!(L > 0) || !c[1] || !c[2]) { if (!/番号|no|num|id/i.test(c[0] || '')) bad.push(i + 1); return; }
    out.push({id, L, en:c[1].slice(0, 80), ja:c[2].slice(0, 160), ex:(c[3] || '').slice(0, 300), exj:(c[4] || '').slice(0, 300)});
  });
  return {out, bad};
}
function importWords(text, replace) {
  wst(); const {out, bad} = parseRows(text);
  if (!out.length) { toast('読みこめる語がなかった。CSV（番号,英語,意味…）かカード形式のJSONか確認してね'); return; }
  if (replace) { if (!confirm(`いまの単語帳（${WL.length}語）を消して、${out.length}語に入れかえます。よいですか？`)) return; WL = []; }
  const idx = new Map(WL.map((w, i) => [wkey(w), i]));
  let add = 0, upd = 0;
  out.forEach(w => { const k = wkey(w); if (idx.has(k)) { WL[idx.get(k)] = w; upd++; } else { idx.set(k, WL.length); WL.push(w); add++; } });
  WL.sort((a, b) => a.L - b.L || (a.id < b.id ? -1 : 1)); saveWords();
  toast(`${add}語を追加${upd ? `・${upd}語を更新` : ''}${bad.length ? `（読めない行 ${bad.length}）` : ''}`); render();
}
function dl(name, text, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type})); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
const csvCell = s => /[",\n]/.test(s) ? `"${String(s).replace(/"/g, '""')}"` : String(s ?? '');
function templateCSV() {
  dl('tango-template.csv', '﻿番号,英語,意味,例文,例文の訳\n# 1行に1語。手元の単語帳を見て自分で入力する。例文と訳はなくてもよい。\n# 例文の中で答えにしたい部分を [ ] でかこむと、穴埋めでそこが空らんになる。\n# 書き方の例（この行は読みこまれない）: 1,example,例,This is an [example].,これは例です。\n', 'text/csv');
}
function exportWordsCSV() { dl(`tango-${today().replace(/-/g, '')}.csv`, '﻿番号,英語,意味,例文,例文の訳\n' + WL.map(w => [w.L, w.en, w.ja, w.ex, w.exj].map(csvCell).join(',')).join('\n') + '\n', 'text/csv'); toast('単語帳をCSVで保存した'); }

function clozeOf(w) {
  if (!w.ex) return null;
  const br = w.ex.match(/\[([^\]]+)\]/);
  if (br) return {pre:w.ex.slice(0, br.index), ans:br[1], post:w.ex.slice(br.index + br[0].length).replace(/[\[\]]/g, '')};
  const ex = w.ex, lo = ex.toLowerCase(), en = w.en.toLowerCase().replace(/[~〜]/g, '').trim();
  let p = lo.indexOf(en);
  if (p >= 0 && en.length > 1) return {pre:ex.slice(0, p), ans:ex.slice(p, p + en.length), post:ex.slice(p + en.length)};
  if (/\s/.test(en)) return null;
  const stem = en.slice(0, Math.max(3, en.length - 2)), re = /[A-Za-z][A-Za-z'-]*/g; let m;
  while ((m = re.exec(ex))) if (m[0].toLowerCase().startsWith(stem)) return {pre:ex.slice(0, m.index), ans:m[0], post:ex.slice(m.index + m[0].length)};
  return null;
}
function pool() {
  let p;
  if (W.pre === 'tob') { const Ls = new Set(Object.values(S.tob).filter(t => !(t.a && t.b)).map(t => t.L)); p = WL.filter(w => Ls.has(w.L)); }
  else if (W.pre === 'weak') p = WL.filter(w => { const s = wst()[wkey(w)]; return s && s.ng > 0 && s.ng >= s.ok; });
  else { const lo = +W.lo || 0, hi = +W.hi || 1e9; p = WL.filter(w => w.L >= Math.min(lo, hi) && w.L <= Math.max(lo, hi)); }
  if (W.mode === 'cz') p = p.filter(w => clozeOf(w));
  return p;
}
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
function startQuiz() {
  let p = pool();
  if (!p.length) { toast(W.mode === 'cz' ? '例文のある語がこの範囲にない' : 'この範囲に単語がない'); return; }
  p = W.ord === 'rand' ? shuffle([...p]) : [...p].sort((a, b) => a.L - b.L);
  if (W.n !== 'all') p = p.slice(0, +W.n);
  Q = {mode:W.mode, items:p, i:0, ok:0, ng:[], st:null, flip:false, hint:false};
  prefs.w = W; savePrefs(); render(); window.scrollTo(0, 0);
}
/* まぎらわしい選択肢：意味が近い語（類義語）を優先。英語の選択肢ではつづりの似た語もまぜる */
const POS_RE = /\[(他|自|名|形|副|前|接|助|代|動)\]/g;
const gramCache = new Map();
function gramsOf(w) {
  let g = gramCache.get(w.id); if (g) return g;
  const t = w.ja.replace(POS_RE, ' ').replace(/[①-⑳（）()［］\[\]〔〕～~…・、,，;；:：「」『』\s0-9a-zA-Z]+/g, ' ').replace(/(する|される|させる|な|に|の|を|が|と|で|へ|も)(?= |$)/g, '');
  const set = new Set(), kan = new Set(t.match(/[\u4E00-\u9FFF]/g) || []);
  t.split(' ').filter(Boolean).forEach(seg => { if (seg.length === 1) set.add(seg); for (let i = 0; i < seg.length - 1; i++) set.add(seg.slice(i, i + 2)); });
  g = {set, kan, pos:new Set((w.ja.match(POS_RE) || []).map(x => x[1]))}; gramCache.set(w.id, g); return g;
}
const segCache = new Map();
function segsOf(w) { // 意味を ①② や ，で区切った「語義」の集合（かっこの補足や品詞は除く）
  let g = segCache.get(w.id); if (g) return g;
  g = new Set(w.ja.replace(POS_RE, '，').replace(/[（(〔［\[〈《][^）)〕］\]〉》]*[）)〕］\]〉》]/g, '').split(/[①-⑳,，、;；/／]/)
    .map(x => x.replace(/[～~…\s]/g, '').replace(/^(を|に|が|と|で|の)/, '')).filter(x => x.length >= 2));
  segCache.set(w.id, g); return g;
}
const shareSeg = (a, b) => { const B = segsOf(b); for (const x of segsOf(a)) if (B.has(x)) return true; return false; };
function meanSim(a, b) {
  const A = gramsOf(a), B = gramsOf(b);
  const jac = (X, Y) => { let n = 0; X.forEach(x => { if (Y.has(x)) n++; }); return n / ((X.size + Y.size - n) || 1); };
  let pos = 0; A.pos.forEach(x => { if (B.pos.has(x)) pos = 1; });
  return jac(A.set, B.set) + jac(A.kan, B.kan) * 0.6 + (pos ? 0.05 : 0);
}
function spellSim(a, b) {
  a = a.toLowerCase(); b = b.toLowerCase(); let p = 0, q = 0;
  while (p < a.length && p < b.length && a[p] === b[p]) p++;
  while (q < a.length - p && q < b.length - p && a[a.length - 1 - q] === b[b.length - 1 - q]) q++;
  return (p * 1.2 + q * 0.6) / Math.max(a.length, b.length) - Math.abs(a.length - b.length) * 0.03;
}
function choices(w, field) {
  const same = x => norm(x[field]) === norm(w[field]);
  const cand = WL.filter(x => x.id !== w.id && !same(x) && norm(x.en) !== norm(w.en));
  let pick;
  if (W.hard === false) pick = shuffle([...cand]);
  else {
    const sc = cand.map(x => {
      const ms = meanSim(w, x);
      return {x, ms, s:ms + (field === 'en' ? spellSim(w.en, x.en) * 0.2 : 0) + Math.random() * 0.04};
    }).filter(o => o.ms < 0.9 && !shareSeg(w, o.x)) // 意味がほぼ同じ語は正解が2つになるので出さない
      .sort((a, b) => b.s - a.s);
    const top = shuffle(sc.slice(0, 8)).map(o => o.x);
    pick = [...top, ...shuffle(sc.slice(8).map(o => o.x))];
  }
  const seen = new Set([norm(w[field])]), out = [w[field]];
  for (const x of pick) { if (out.length >= 4) break; const k = norm(x[field]); if (!seen.has(k)) { seen.add(k); out.push(x[field]); } }
  return out.length >= 4 ? shuffle(out) : null;
}
function mark(ok) {
  const w = Q.items[Q.i], s = wst()[wkey(w)] || (wst()[wkey(w)] = {ok:0, ng:0, t:0});
  if (Q.st) { // 判定のやり直し（正解にする）
    if (Q.st === 'ng' && ok) { Q.ng = Q.ng.filter(x => x !== w); Q.ok++; s.ng = Math.max(0, s.ng - 1); s.ok++; }
  } else { if (ok) { Q.ok++; s.ok++; } else { Q.ng.push(w); s.ng++; } }
  s.t = Date.now(); Q.st = ok ? 'ok' : 'ng'; save(); render();
}
function nextQ() { Q.i++; Q.st = null; Q.flip = false; Q.hint = false; Q.cho = null; render(); const f = $('#wans'); if (f) f.focus(); else window.scrollTo(0, 0); }
function checkTyped() {
  if (Q.st) return nextQ();
  const v = $('#wans')?.value || ''; if (!v.trim()) return;
  const w = Q.items[Q.i], ans = Q.mode === 'cz' ? clozeOf(w).ans : w.en;
  Q.typed = v; mark(norm(v) === norm(ans));
}
function ngToTob() {
  const have = new Set(Object.values(S.tob).filter(t => !(t.a && t.b)).map(t => t.L)); let n = 0;
  Q.ng.forEach(w => { if (have.has(w.L)) return; have.add(w.L); S.tob['W-' + Date.now().toString(36) + n] = {L:w.L, memo:'単語稽古で×', a:false, b:false, src:null, t:Date.now()}; n++; });
  save(); toast(n ? `${n}語を討伐録に入れた` : 'すべて討伐録に入っている'); Q.sent = true; render();
}

function vQuiz() {
  const tot = Q.items.length;
  if (Q.i >= tot) {
    const pct = Math.round(Q.ok / tot * 100);
    return phead('Result', '稽古の結果', `${MODES[Q.mode][0]}　${tot}問`) + `<div class="wrap">
      <div class="card"><div class="spread"><div><div class="muted small">正答</div><div class="score"><b>${Q.ok}</b><span>／${tot}問</span></div></div>${pct >= 75 ? '<span class="inkan">合格<br>之印</span>' : '<span class="saicho">再挑</span>'}</div>
      <div class="meter" style="margin-top:22px"><em class="${pct >= 75 ? '' : 'ng'}" style="width:${pct}%"></em><i style="left:75%"></i></div>
      <div class="small">正答率 <b>${pct}%</b>　<span class="muted">突破ラインは75%</span></div></div>
      ${Q.ng.length ? `<h3 class="sq">×だった語（${Q.ng.length}）</h3><div class="card">${Q.ng.map(w => `<div class="wrow"><span class="wl">${w.L}</span><b>${esc(w.en)}</b><span class="muted">${esc(w.ja)}</span></div>`).join('')}
        <div class="row" style="margin-top:12px"><button class="btn pri" data-w="retry">×だけもう一度</button>${Q.sent ? '' : '<button class="btn" data-w="totob">討伐録に入れる</button>'}</div></div>` : ''}
      <div class="row" style="margin-top:14px"><button class="btn dk" data-w="again">同じ範囲でもう一度</button><button class="btn ghost" data-w="quit">設定にもどる</button></div></div>`;
  }
  const w = Q.items[Q.i], m = Q.mode;
  let body = '';
  const prog = `<div class="qprog"><span>${MODES[m][0]}</span><span><b>${Q.i + 1}</b>／${tot}</span><span class="ok">○ ${Q.ok}</span><button class="btn sm ghost" data-w="quit">やめる</button></div><div class="qbar"><i style="width:${Q.i / tot * 100}%"></i></div>`;
  const res = Q.st ? `<div class="qres ${Q.st}">${Q.st === 'ok' ? '○ 一本！' : '✕ 斬られた'}</div>` : '';
  const ansBlock = `<div class="qans"><div class="en">${esc(w.en)}</div><div>${esc(w.ja)}</div>${w.ex ? `<div class="ex">${esc(w.ex.replace(/[\[\]]/g, ''))}${w.exj ? `<br><span class="muted">${esc(w.exj)}</span>` : ''}</div>` : ''}</div>`;
  const nextBtn = `<button class="btn pri block" data-w="next" style="margin-top:12px">${Q.i + 1 < tot ? '次へ' : '結果を見る'}</button>`;
  if (m === 'ej' || m === 'je') {
    const field = m === 'ej' ? 'ja' : 'en';
    if (Q.cho === undefined || Q.cho === null) Q.cho = choices(w, field) || false;
    body = `<div class="qcard"><small>LEAP ${w.L}</small><div class="${m === 'ej' ? 'qen' : 'qja'}">${esc(m === 'ej' ? w.en : w.ja)}</div></div>`;
    if (Q.cho) body += `<div class="qcho">${Q.cho.map((c, i) => `<button data-w="cho:${i}" class="${Q.st ? (norm(c) === norm(w[field]) ? 'right' : (Q.pick === i ? 'wrong' : '')) : ''}" ${Q.st ? 'disabled' : ''}>${esc(c)}</button>`).join('')}</div>`;
    else body += Q.flip || Q.st ? '' : `<p class="small muted">単語帳が4語未満なので、思い浮かべてから答えを見て自己判定。</p><button class="btn dk block" data-w="flip">答えを見る</button>`;
    if (!Q.cho && Q.flip && !Q.st) body += ansBlock + `<div class="row qself"><button class="btn pri" data-w="ok">言えた</button><button class="btn" data-w="ng">まだ</button></div>`;
    if (Q.st) body += res + ansBlock + nextBtn;
  } else if (m === 'fc') {
    const front = W.fcDir === 'ej' ? `<div class="qen">${esc(w.en)}</div>` : `<div class="qja">${esc(w.ja)}</div>`;
    const back = W.fcDir === 'ej' ? `<div class="qja">${esc(w.ja)}</div>` : `<div class="qen">${esc(w.en)}</div>`;
    body = `<button class="flash ${Q.flip ? 'on' : ''}" data-w="flip"><div class="face f">${flakeSVG('fl')}<small>LEAP ${w.L}</small>${front}<em>タップでめくる</em></div>
      <div class="face b"><small>LEAP ${w.L}</small>${back}${w.ex ? `<div class="ex">${esc(w.ex.replace(/[\[\]]/g, ''))}</div>` : ''}</div></button>`;
    body += Q.st ? res + nextBtn : (Q.flip ? `<div class="row qself"><button class="btn pri" data-w="ok">覚えた</button><button class="btn" data-w="ng">まだ</button></div>` : '');
  } else {
    let prompt, ans;
    if (m === 'sp') { ans = w.en; prompt = `<div class="qcard"><small>LEAP ${w.L}</small><div class="qja">${esc(w.ja)}</div><div class="len">${ans.replace(/[A-Za-z]/g, '＿').replace(/ /g, '　')}（${ans.replace(/[^A-Za-z]/g, '').length}文字）</div></div>`; }
    else { const c = clozeOf(w); ans = c.ans; prompt = `<div class="qcard"><small>LEAP ${w.L}</small><div class="qex">${esc(c.pre)}<span class="blank">${Q.st ? esc(c.ans) : (Q.hint ? esc(c.ans[0]) : '') + '＿'.repeat(Math.max(2, c.ans.length - (Q.hint ? 1 : 0)))}</span>${esc(c.post)}</div><div class="qmean">${esc(w.ja)}${w.exj ? `<br><span class="muted">${esc(w.exj)}</span>` : ''}</div></div>`; }
    body = prompt + `<form class="qtype" data-wform="1" autocomplete="off"><input type="text" id="wans" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="つづりを入力" value="${esc(Q.st ? Q.typed : '')}" ${Q.st ? 'readonly' : ''} class="${Q.st || ''}">
      ${Q.st ? '' : `<div class="row" style="margin-top:10px"><button class="btn pri" type="submit">判定</button>${m === 'sp' || !Q.hint ? `<button class="btn ghost" type="button" data-w="hint">${Q.hint ? `ヒント：${esc(ans.slice(0, 2))}…` : '頭文字ヒント'}</button>` : ''}<button class="btn ghost" type="button" data-w="ng">わからない</button></div>`}</form>`;
    if (Q.st) body += res + (Q.st === 'ng' ? `<div class="qans"><div class="small muted">正しいつづり</div><div class="en">${esc(ans)}</div></div><button class="btn sm ghost" data-w="ok" style="margin-top:8px">打ちまちがいなので正解にする</button>` : '') + nextBtn;
  }
  return `<div class="wrap qwrap">${prog}${body}</div>`;
}

function vWord() {
  if (Q) return vQuiz();
  const n = WL.length;
  const st = wst(); const learned = WL.filter(w => (st[wkey(w)] || {}).ok > 0).length;
  let h = phead('Word Training', '単語稽古', '自分の単語帳で、英→日・日→英・カード・つづり・穴埋め。範囲は番号で自由に選べる。') + '<div class="wrap">';
  h += `<div class="tally"><div class="a"><small>単語帳</small><b>${n}</b></div><div><small>正解したことがある</small><b>${learned}</b></div><div><small>苦手</small><b>${WL.filter(w => { const s = st[wkey(w)]; return s && s.ng > 0 && s.ng >= s.ok; }).length}</b></div></div>`;
  if (!n) h += `<div class="card hot" style="margin-top:14px"><p><b>まず単語帳を読みこもう。</b></p><p class="small">このページには単語が入っていない。手元の単語帳を見ながら <b>番号,英語,意味,例文,例文の訳</b> の順でCSV（表計算ソフトで作れる）を作って、下の「単語帳を読みこむ」から入れる。自分で打ちこむこと自体がつづりの稽古になる。</p><button class="btn dk sm" data-w="tpl" style="margin-top:8px">ひな形CSVをダウンロード</button></div>`;
  else {
    const cnt = pool().length;
    h += `<h3 class="sq">型をえらぶ</h3><div class="modes">${Object.entries(MODES).map(([k, [j, e]]) => `<button data-w="mode:${k}" class="${W.mode === k ? 'on' : ''}"><b>${j}</b><i>${e}</i></button>`).join('')}</div>
      ${W.mode === 'ej' || W.mode === 'je' ? `<div class="filters" style="margin-top:8px"><button class="chip ${W.hard !== false ? 'on' : ''}" data-w="hard:1">手ごわい（類義語でまどわす）</button><button class="chip ${W.hard === false ? 'on' : ''}" data-w="hard:0">ふつう</button></div>` : ''}
      ${W.mode === 'fc' ? `<div class="filters" style="margin-top:8px"><button class="chip ${W.fcDir === 'ej' ? 'on' : ''}" data-w="fcd:ej">表が英語</button><button class="chip ${W.fcDir === 'je' ? 'on' : ''}" data-w="fcd:je">表が日本語</button></div>` : ''}
      <h3 class="sq">範囲</h3><div class="card"><div class="filters">${D.days.map(d => `<button class="chip ${W.pre === d.id ? 'on' : ''}" data-w="pre:${d.id}">DAY${d.id}</button>`).join('')}
        ${D.bouts.map((b, i) => `<button class="chip ${W.pre === b.id ? 'on' : ''}" data-w="pre:${b.id}">${'①②'[i]} ${b.lo}-${b.hi}</button>`).join('')}
        <button class="chip ${W.pre === 'tob' ? 'on' : ''}" data-w="pre:tob">討伐録の語</button><button class="chip ${W.pre === 'weak' ? 'on' : ''}" data-w="pre:weak">苦手な語</button></div>
        <div class="row" style="align-items:center;margin-top:10px"><input type="text" id="wlo" inputmode="numeric" value="${esc(W.lo)}" style="flex:1;min-width:90px" ${W.pre === 'tob' || W.pre === 'weak' ? 'disabled' : ''}><span>〜</span><input type="text" id="whi" inputmode="numeric" value="${esc(W.hi)}" style="flex:1;min-width:90px" ${W.pre === 'tob' || W.pre === 'weak' ? 'disabled' : ''}></div>
        <p class="small muted" style="margin-top:6px">番号を直接入れれば自由な範囲にできる。この範囲の語：<b>${cnt}</b>${W.mode === 'cz' ? '（例文のある語だけ）' : ''}</p></div>
      <h3 class="sq">問題数と順番</h3><div class="filters">${[['10','10問'],['20','20問'],['50','50問'],['all','全部']].map(([v, t]) => `<button class="chip ${W.n === v ? 'on' : ''}" data-w="n:${v}">${t}</button>`).join('')}</div>
      <div class="filters">${[['rand','ばらばら'],['num','番号順']].map(([v, t]) => `<button class="chip ${W.ord === v ? 'on' : ''}" data-w="ord:${v}">${t}</button>`).join('')}</div>
      <button class="btn pri block" data-w="start" style="margin-top:14px;min-height:56px;font-size:18px" ${cnt ? '' : 'disabled'}>稽古はじめ</button>`;
  }
  h += `<details style="margin-top:18px" ${n ? '' : 'open'}><summary><span class="ic">入</span>単語帳を読みこむ</summary><div>
    <p class="small">1行に1語：<b>番号,英語,意味,例文,例文の訳</b>（例文と訳はなくてよい）。表計算ソフトからコピーしたタブ区切りもそのまま貼れる。例文の答えにしたい部分を <code>[ ]</code> でかこむと穴埋めでそこが空らんになる（かこまなければ自動でさがす）。</p>
    <label class="f" for="wfile">CSVかJSONのファイルを選ぶ</label><input type="file" id="wfile" accept=".csv,.tsv,.txt,.json,text/csv,text/plain,application/json">
    <label class="f" for="wpaste">または貼りつける</label><textarea id="wpaste" placeholder="番号,英語,意味,例文,例文の訳"></textarea>
    <div class="row" style="margin-top:10px"><button class="btn dk" data-w="paste">追加する</button><button class="btn ghost" data-w="pasteR">入れかえる</button></div>
    <p class="small muted" style="margin-top:6px">カード形式のJSON（title と cards、各カードは id・t・m・e・ej）も読める。同じ番号（id）の語は上書きされ、○×の記録はそのまま引きつぐ。単語帳はこの端末の中だけに保存され、どこにも送られない。</p>
    <div class="row" style="margin-top:10px"><button class="btn sm" data-w="tpl">ひな形CSV</button>${n ? `<button class="btn sm" data-w="exp">単語帳をCSVで保存</button><button class="btn sm ghost" data-w="wipe" style="color:var(--orange);border-color:var(--orange)">単語帳を消す</button>` : ''}</div></div></details>`;
  if (n) h += `<details><summary><span class="ic">帳</span>単語帳を見る（${n}語）</summary><div><input type="text" id="wq" inputmode="search" placeholder="番号・英語・意味で検索" value="${esc(W.q || '')}"><div id="wlist">${wlist()}</div></div></details>`;
  h += `<div class="note">ここで×になった語は、結果画面から討伐録に入れられる。本試合前は「討伐録の語」で範囲をしぼって回そう。</div>`;
  return h + '</div>';
}
function wlist() {
  const q = (W.q || '').trim().toLowerCase();
  const l = WL.filter(w => !q || String(w.L).includes(q) || w.en.toLowerCase().includes(q) || w.ja.includes(q)).slice(0, 200);
  return l.map(w => { const s = wst()[wkey(w)]; return `<div class="wrow"><span class="wl">${w.L}</span><b>${esc(w.en)}</b><span class="muted">${esc(w.ja)}</span>${s ? `<span class="ws">○${s.ok} ✕${s.ng}</span>` : ''}</div>`; }).join('') + (l.length >= 200 ? '<p class="small muted">200語まで表示。検索でしぼってね。</p>' : '');
}
function wAct(a) {
  const [k, v] = a.split(':');
  if (k === 'mode') { W.mode = v; Q = null; }
  else if (k === 'fcd') W.fcDir = v;
  else if (k === 'hard') W.hard = v === '1';
  else if (k === 'pre') {
    W.pre = v; const d = D.days.find(x => x.id === v) || D.bouts.find(x => x.id === v);
    if (d) { W.lo = d.lo; W.hi = d.hi; }
  }
  else if (k === 'n') W.n = v;
  else if (k === 'ord') W.ord = v;
  else if (k === 'start') return startQuiz();
  else if (k === 'quit') { Q = null; }
  else if (k === 'again') { const m = Q.mode; Q = null; W.mode = m; return startQuiz(); }
  else if (k === 'retry') { Q = {mode:Q.mode, items:shuffle([...Q.ng]), i:0, ok:0, ng:[], st:null}; render(); window.scrollTo(0, 0); return; }
  else if (k === 'totob') return ngToTob();
  else if (k === 'flip') { if (!Q.st) Q.flip = !Q.flip; }
  else if (k === 'ok') return mark(true);
  else if (k === 'ng') { if (Q.mode === 'sp' || Q.mode === 'cz') Q.typed = $('#wans')?.value || ''; return mark(false); }
  else if (k === 'next') return nextQ();
  else if (k === 'hint') Q.hint = true;
  else if (k === 'cho') { if (Q.st) return; const i = +v; Q.pick = i; const w = Q.items[Q.i]; return mark(norm(Q.cho[i]) === norm(w[Q.mode === 'ej' ? 'ja' : 'en'])); }
  else if (k === 'tpl') return templateCSV();
  else if (k === 'exp') return exportWordsCSV();
  else if (k === 'paste' || k === 'pasteR') return importWords($('#wpaste').value, k === 'pasteR');
  else if (k === 'wipe') { if (!confirm(`単語帳（${WL.length}語）をこの端末から消します。よいですか？`)) return; WL = []; saveWords(); toast('単語帳を消した'); }
  prefs.w = W; savePrefs(); render();
}

/* ---------- 作戦 ---------- */
function chk(id, text) { return `<label><input type="checkbox" data-chk="${id}" ${S.chk[id] ? 'checked' : ''}><span>${text}</span></label>`; }
function vPlan() {
  const late = behind(), d = today();
  let h = phead('Strategy', '作戦', '遅れの立て直し、つづりの技、三つの型の攻め方、本試合のチェックリスト。') + '<div class="wrap" style="padding-top:6px">';
  h += `<details ${late.length ? 'open' : ''}><summary><span class="ic">立</span>遅れたときの立て直しプラン</summary><div>`;
  if (!late.length) h += '<div class="note">今のところ遅れはない。この調子で一日一稽古。</div>';
  else {
    const nextBout = D.bouts.find(b => b.date >= d);
    h += `<div class="warn"><b>遅れ：${late.length}回分</b>（${late.map(u => u.short).join('・')}）</div>
      <ol class="steps" style="margin-top:8px">
      <li><b>まず今日の分</b>今日の割り当てを①研ぐ〜③確かめるの最低ラインでやる。遅れを増やさない。</li>
      <li><b>遅れ分は「斬る→確かめる」だけ</b>研ぐ（音読）は短くして、一〜三ノ型を解いて丸つけし、×をここに記録。古い日から順に。</li>
      <li><b>平日の夜鳴き稽古は飛ばす</b>遅れているあいだは夜鳴き稽古を休んで、その時間を遅れ分に回す。土日の分は減らさない。</li>
      <li><b>雪中模試の二つの陣は必ず受ける</b>一ノ陣（12/17）と二ノ陣（12/20夜）は、ほかを削ってでも80分で受ける。</li>
      ${nextBout ? `<li><b>${nextBout.name}まであと${Math.max(0, daysBetween(d, nextBout.date))}日</b>間に合わないときは LEAP ${nextBout.lo}〜${nextBout.hi} の日を優先し、討伐録の未討伐を減らすことを最優先に。</li>` : ''}
      </ol>`;
  }
  h += '</div></details>';
  h += `<details><summary><span class="ic">綴</span>つづりのコツ集（一ノ型・夜鳴き）</summary><div class="tip">
    <p class="small">一ノ型は配点の半分。つづりは1文字ちがいでも×。<b>意味はわかるのに形で落とす</b>のがいちばんもったいない。</p>
    <h5>文に合う形にする</h5>
    <table><tr><th>見るところ</th><th>形</th></tr>
    <tr><td>yesterday / last 〜 / ago がある、話が過去</td><td>過去形 -ed（不規則動詞に注意）</td></tr>
    <tr><td>主語が三人称単数で、現在の話</td><td>-s / -es</td></tr>
    <tr><td>be動詞のあと（進行形）、前置詞のあと、enjoy・finish などのあと</td><td>-ing</td></tr>
    <tr><td>have / has / had のあと、受け身</td><td>過去分詞</td></tr>
    <tr><td>数えられる名詞で複数の話</td><td>複数形 -s / -es</td></tr></table>
    <h5>-ed のつけ方</h5>
    <table><tr><th>語の終わり</th><th>ルール</th><th>例</th></tr>
    <tr><td>e</td><td>d だけ</td><td><code>like → liked</code></td></tr>
    <tr><td>子音字＋y</td><td>y を i にして ed</td><td><code>study → studied</code></td></tr>
    <tr><td>母音字＋y</td><td>そのまま ed</td><td><code>play → played</code></td></tr>
    <tr><td>短母音＋子音字1つ</td><td>子音字を重ねる</td><td><code>stop → stopped</code></td></tr></table>
    <h5>-s / -es のつけ方</h5>
    <table><tr><th>語の終わり</th><th>ルール</th><th>例</th></tr>
    <tr><td>s, x, ch, sh, o</td><td>es</td><td><code>watch → watches</code></td></tr>
    <tr><td>子音字＋y</td><td>y を i にして es</td><td><code>city → cities</code></td></tr>
    <tr><td>f, fe（名詞）</td><td>多くは ves</td><td><code>leaf → leaves</code></td></tr></table>
    <h5>-ing のつけ方</h5>
    <table><tr><th>語の終わり</th><th>ルール</th><th>例</th></tr>
    <tr><td>e</td><td>e をとって ing</td><td><code>make → making</code></td></tr>
    <tr><td>ie</td><td>ie を y にして ing</td><td><code>lie → lying</code></td></tr>
    <tr><td>短母音＋子音字1つ</td><td>子音字を重ねる</td><td><code>run → running</code></td></tr></table>
    <h5>ミスが出やすいパターン</h5>
    <table><tr><th>パターン</th><th>対策</th></tr>
    <tr><td>重ねる文字（ll, ss, mm, cc など）</td><td>重なる場所を□で囲んで覚える。</td></tr>
    <tr><td>発音しない文字（k, w, b, gh など）</td><td>わざとローマ字読みして口で覚える。</td></tr>
    <tr><td>-ance / -ence、-able / -ible</td><td>形容詞と名詞をセットで書く（-ent なら -ence）。</td></tr>
    <tr><td>-tion / -sion</td><td>動詞の形から考える（-t で終わる動詞は -tion が多い）。</td></tr>
    <tr><td>ei / ie の順番</td><td>あいまいな語は討伐録のメモに「どっちだったか」を書く。</td></tr>
    <tr><td>頭文字のヒントがあるのに別の語を書く</td><td>（　）の文字と品詞を必ず確かめる。</td></tr></table>
    <h5>書けない語の覚え方</h5>
    <ol class="steps"><li><b>見て、隠して、書く</b>3回くり返す。書けたら1回声に出す。</li><li><b>指で三回なぞる</b>机の上に指で書くだけでも記憶に残る。</li><li><b>まちがえた形をメモ</b>討伐録のメモに自分のまちがい方（例：l が1つだった）を書くと、同じミスが減る。</li></ol>
    </div></details>`;
  h += `<details><summary><span class="ic">型</span>三つの型の攻め方</summary><div class="tip">
    <h5>一ノ型　書き取り（配点の半分）</h5><p>日本語の意味→（　）の頭文字→文の形（時制・主語・前後の語）の順で確かめてから書く。わからない語は空欄で次へ。悩む時間は覚える時間に回す。</p>
    <h5>二ノ型　和英の太刀</h5><p>4語のうち、意味を知っている語から消す。似たつづりの語は、語尾までよく見る。</p>
    <h5>三ノ型　英和の太刀</h5><p>下線の語だけでなく文全体の場面から意味を決める。品詞が合わない選択肢を先に消す。</p>
    <h5>雪中模試（80分・200問）</h5><p>1問あたり約24秒。一ノ型（100問）に時間をかけすぎない。最後に5分残して見直す。</p></div></details>`;
  h += `<details><summary><span class="ic">前</span>本試合 前日のチェックリスト</summary><div class="cl">
    ${chk('p1', '討伐録の「未討伐」を範囲でしぼって全部見直した')}${chk('p2', '前日の陣（模試）の×をもう一度書いた')}${chk('p3', '新しい語に手を広げず、×だった語だけに集中した')}
    ${chk('p4', '筆記用具・よく消える消しゴムを用意した')}${chk('p5', '時間配分（1問約24秒）を確認した')}${chk('p6', 'いつもの時間に寝る（徹夜しない）')}
    <button class="btn sm" style="margin-top:10px" data-act="clrChk:p">チェックを全部外す</button></div></details>`;
  h += `<details><summary><span class="ic">当</span>本試合 当日のチェックリスト</summary><div class="cl">
    ${chk('d1', '朝ごはんを食べた')}${chk('d2', '討伐録の「二太刀」を最後にもう一度')}${chk('d3', '筆記用具・消しゴムを持った')}
    ${chk('d4', '始まる前に深呼吸。満点は要らない、四問中三問')}${chk('d5', '一ノ型は文の形（-ed / -s / -ing）まで確かめる')}${chk('d6', '最後の5分で見直す（つづり・空欄）')}
    <button class="btn sm" style="margin-top:10px" data-act="clrChk:d">チェックを全部外す</button></div></details>`;
  h += `<details><summary><span class="ic">算</span>道場突破の計算</summary><div>
    <div class="tally" style="margin-top:4px"><div><small>満点</small><b>200</b></div><div class="a"><small>突破ライン</small><b>150</b></div><div><small>許される×</small><b>50</b></div></div>
    <p class="small">本試合①　12/18（金）${BOUT_TIME.B1}　LEAP 1101〜1600<br>本試合②　12/21（月）${BOUT_TIME.B2}　LEAP 1601〜2100</p>
    <p class="small muted" style="margin-top:6px">毎日の稽古の突破ライン：DAY01〜06は62〜63問（83〜84問中）、DAY07〜11は75問（100問中）。どれも四問中三問。</p></div></details>`;
  return h + '</div>';
}

/* ---------- 設定 ---------- */
function vSet() {
  const last = S.lastBackup ? new Date(S.lastBackup).toLocaleString('ja-JP', {month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit'}) : 'まだない';
  setTimeout(showPersist, 0);
  return phead('Settings', '設定', 'ユーザーの切りかえと、記録を消さないためのバックアップ。') + `<div class="wrap" style="padding-top:6px">
  <h3 class="sq">ユーザー</h3><div class="card"><p class="small muted">1台を何人かで使うときは、ユーザーを分けると記録がまざらない。<b>本名ではなくニックネーム</b>にしよう。</p>
    <label class="f" for="pname">いまのユーザーの名前</label><div class="row"><input type="text" id="pname" maxlength="16" value="${esc(curName())}" style="flex:1;min-width:140px"><button class="btn sm" data-act="rename">変更</button></div>
    <label class="f" for="psel">ユーザーを切りかえる</label><select id="psel">${profiles.list.map(p => `<option value="${p.id}" ${p.id === profiles.cur ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>
    <div class="row" style="margin-top:12px"><button class="btn sm" data-act="addUser">＋ ユーザーを追加</button>${profiles.list.length > 1 ? '<button class="btn sm ghost" data-act="delUser">このユーザーを削除</button>' : ''}</div></div>
  <h3 class="sq">データを消さないために</h3><div class="card hot">
    <p class="small">記録は<b>この端末のこのブラウザだけ</b>に保存される。次のときに消えることがある：ブラウザの履歴・サイトデータを消したとき／プライベートモード／機種変更・別のブラウザで開いたとき／iPhoneで長い間このページを開かなかったとき。</p>
    <div class="tally" style="grid-template-columns:1fr 1fr;margin:12px 0"><div><small>最後のバックアップ</small><b style="font-size:20px;line-height:1.8">${last}</b></div><div><small>おすすめ</small><b style="font-size:20px;line-height:1.8">2〜3日に1回</b></div></div>
    <div class="row"><button class="btn pri" data-act="exportFile">ファイルに保存</button><button class="btn" data-act="exportCode">バックアップコードをコピー</button></div>
    <p class="small muted" style="margin-top:8px">コードは自分用のメモアプリなどに貼っておくと、別の端末にも移せる。</p>
    <details style="margin-top:12px"><summary><span class="ic">戻</span>バックアップから戻す</summary><div>
      <label class="f" for="impFile">保存したファイルを選ぶ</label><input type="file" id="impFile" accept="application/json,.json">
      <label class="f" for="impCode">またはバックアップコードを貼りつける</label><textarea id="impCode" placeholder="WD1: で始まるコード"></textarea>
      <button class="btn dk block" style="margin-top:12px" data-act="importCode">コードから戻す</button>
      <p class="small muted" style="margin-top:6px">戻すと、いまのユーザー「${esc(curName())}」の記録がバックアップの内容に置きかわる。</p></div></details>
    <p class="small" style="margin-top:10px">ブラウザの保存の状態：<b id="persistState">確認中…</b></p></div>
  <h3 class="sq">表示</h3><div class="card"><label class="f" for="theme" style="margin-top:0">色</label><select id="theme"><option value="auto" ${prefs.theme === 'auto' ? 'selected' : ''}>端末に合わせる</option><option value="light" ${prefs.theme === 'light' ? 'selected' : ''}>雪（明るい）</option><option value="dark" ${prefs.theme === 'dark' ? 'selected' : ''}>夜（暗い）</option></select>
    <label class="f" for="vdate">表示する日付（先の日の割り当てを確かめたいとき）</label><div class="row"><input type="date" id="vdate" value="${esc(prefs.viewDate)}" min="2026-12-01" max="2026-12-31" style="flex:1;min-width:150px"><button class="btn sm" data-act="resetDate">今日に戻す</button></div></div>
  <h3 class="sq">記録を消す</h3><div class="card"><p class="small muted">いまのユーザーの記録・討伐録・チェックをすべて消す。消す前にバックアップを。</p><button class="btn sm ghost" data-act="wipe" style="color:var(--orange);border-color:var(--orange);margin-top:8px">このユーザーの記録をすべて消す</button></div>
  <h3 class="sq">このページについて</h3><div class="card"><p class="small">「冬の道場 突破ドリル」の日程・範囲・問題数にそって作った<b>非公式の手作り応援ページ</b>。各小問とLEAP番号の対応（番号のみ）を持っていて、×をタップすると番号が討伐録に入る。単語・例文・和訳・問題文は載せていない。単語稽古の単語帳は各自が読みこむもので、記録とともにこの端末にだけ保存され、サーバーには送られない。ログインやパスワードもない。</p></div></div>`;
}
async function showPersist() {
  const el = $('#persistState'); if (!el) return;
  if (!canStore) { el.textContent = '保存できない（プライベートモードなど）'; return; }
  try { const p = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : false; el.textContent = p ? '消されにくい保存（固定）になっている' : 'ふつうの保存（バックアップ推奨）'; } catch { el.textContent = 'ふつうの保存（バックアップ推奨）'; }
}

/* ---------- バックアップ ---------- */
const b64e = s => { const b = new TextEncoder().encode(s); let r = ''; b.forEach(c => r += String.fromCharCode(c)); return btoa(r); };
const b64d = s => new TextDecoder().decode(Uint8Array.from(atob(s), c => c.charCodeAt(0)));
function payload() { return {app:'winter-dojo', v:1, name:curName(), at:new Date().toISOString(), data:S, words:WL}; }
function exportFile() {
  S.lastBackup = Date.now(); save();
  const blob = new Blob([JSON.stringify(payload(), null, 1)], {type:'application/json'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `winter-dojo-backup-${today().replace(/-/g, '')}.json`; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  toast('バックアップファイルを保存した'); render();
}
async function exportCode() {
  S.lastBackup = Date.now(); save();
  const code = 'WD1:' + b64e(JSON.stringify(payload()));
  try { await navigator.clipboard.writeText(code); toast('コードをコピーした。メモに貼っておこう'); render(); }
  catch { const t = $('#impCode'); if (t) { t.closest('details').open = true; t.value = code; t.select(); } toast('コードを下の欄に出した。コピーしてね'); }
}
function restore(obj) {
  if (!obj || obj.app !== 'winter-dojo' || !obj.data || obj.data.v !== 1) { toast('この道場のバックアップではないようだ'); return; }
  if (!confirm(`「${obj.name || '不明'}」のバックアップ（${(obj.at || '').slice(0, 10)}）で、いまのユーザーの記録を置きかえます。よいですか？`)) return;
  S = Object.assign(blank(), obj.data); save();
  if (Array.isArray(obj.words) && obj.words.length && (!WL.length || confirm(`バックアップの単語帳（${obj.words.length}語）も戻しますか？（いまの単語帳は置きかわる）`))) { WL = fixIds(obj.words); saveWords(); }
  toast('バックアップから戻した'); render();
}
function importCode() {
  const v = ($('#impCode')?.value || '').trim();
  if (!v.startsWith('WD1:')) { toast('WD1: で始まるコードを貼ってね'); return; }
  try { restore(JSON.parse(b64d(v.slice(4)))); } catch { toast('コードが読めなかった（途中で切れていないか確認）'); }
}

/* ---------- 操作 ---------- */
document.querySelector('.tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(b.dataset.tab); });
view.addEventListener('click', e => {
  const t = e.target.closest('[data-go],[data-rec],[data-sel],[data-x],[data-act],[data-f],[data-ck],[data-del],[data-w]'); if (!t) return;
  const ds = t.dataset;
  if (ds.w) return wAct(ds.w);
  if (ds.go) return go(ds.go);
  if (ds.rec) { recSel = ds.rec; return go('rec'); }
  if (ds.sel) { recSel = ds.sel; return render(); }
  if (ds.x) { const [k, q] = ds.x.split(':'); return toggleX(k, +q); }
  if (ds.f) { const [k, v] = ds.f.split(':'); tobF[k] = v; return render(); }
  if (ds.ck) { const [key, w] = ds.ck.split(':'); const x = S.tob[key]; if (x) { x[w] = !x[w]; save(); if (x.a && x.b) toast(`LEAP ${x.L} 討伐！`); render(); } return; }
  if (ds.del) { if (confirm('この語を討伐録から削除しますか？（記録の×は残ります）')) { delete S.tob[ds.del]; save(); render(); } return; }
  const a = ds.act;
  if (a === 'done') { const r = rec(recSel); r.done = !r.done; r.t = Date.now(); save(); if (r.done) { const s = scoreOf(recSel), l = lineOf(U[recSel]); toast(s >= l ? (U[recSel].kind === 'mock' ? '免許皆伝！' : '合格之印！') : `あと${l - s}。討伐録を二太刀まで決めて再挑`); } render(); }
  else if (a === 'addTob') {
    const L = parseInt(halfWidth($('#addL').value), 10); if (!(L >= 1101 && L <= 2100)) { toast('1101〜2100の番号を入れてね'); return; }
    const key = 'M-' + Date.now().toString(36); S.tob[key] = {L, memo:$('#addM').value.slice(0, 200), a:false, b:false, src:null, t:Date.now()}; save(); toast(`LEAP ${L} を追加した`); render();
  }
  else if (a && a.startsWith('clrChk:')) { const p = a.split(':')[1]; Object.keys(S.chk).forEach(k => { if (k[0] === p) delete S.chk[k]; }); save(); render(); }
  else if (a === 'report') openReport('day');
  else if (a === 'exportFile') exportFile();
  else if (a === 'exportCode') exportCode();
  else if (a === 'importCode') importCode();
  else if (a === 'rename') { const v = $('#pname').value.trim().slice(0, 16); if (!v) return; profiles.list.find(p => p.id === profiles.cur).name = v; save(); toast('名前を変えた'); render(); }
  else if (a === 'addUser') { const v = (prompt('新しいユーザーのニックネーム（本名はさけてね）', '') || '').trim().slice(0, 16); if (!v) return; const id = 'u' + Date.now().toString(36); profiles.list.push({id, name:v}); profiles.cur = id; S = blank(); save(); toast(`${v} に切りかえた`); recSel = null; render(); }
  else if (a === 'delUser') { if (!confirm(`ユーザー「${curName()}」と、その記録をすべて削除します。よいですか？`)) return; ls.del('wd:data:' + profiles.cur); profiles.list = profiles.list.filter(p => p.id !== profiles.cur); profiles.cur = profiles.list[0].id; S = load(profiles.cur); save(); recSel = null; render(); }
  else if (a === 'resetDate') { prefs.viewDate = ''; savePrefs(); recSel = null; render(); }
  else if (a === 'wipe') { if (!confirm('このユーザーの記録・討伐録・チェックをすべて消します。元に戻せません。よいですか？')) return; S = blank(); save(); toast('消した'); render(); }
});
view.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.chk) { S.chk[t.dataset.chk] = t.checked; save(); }
  else if (t.dataset.memo !== undefined) { const x = S.tob[t.dataset.memo]; if (x) { x.memo = t.value.slice(0, 200); save(); toast('メモを保存した'); } }
  else if (t.id === 'psel') { profiles.cur = t.value; S = load(profiles.cur); save(); recSel = null; toast(`${curName()} に切りかえた`); render(); }
  else if (t.id === 'theme') { prefs.theme = t.value; savePrefs(); applyTheme(); }
  else if (t.id === 'vdate') { prefs.viewDate = t.value; savePrefs(); recSel = null; render(); }
  else if (t.id === 'wfile' && t.files[0]) { const fr = new FileReader(); fr.onload = () => importWords(String(fr.result), false); fr.readAsText(t.files[0]); t.value = ''; }
  else if (t.id === 'wlo' || t.id === 'whi') { W[t.id === 'wlo' ? 'lo' : 'hi'] = parseInt(halfWidth(t.value), 10) || ''; W.pre = 'custom'; prefs.w = W; savePrefs(); render(); }
  else if (t.id === 'impFile' && t.files[0]) { const fr = new FileReader(); fr.onload = () => { try { restore(JSON.parse(fr.result)); } catch { toast('ファイルが読めなかった'); } }; fr.readAsText(t.files[0]); t.value = ''; }
});
view.addEventListener('submit', e => { if (e.target.dataset.wform) { e.preventDefault(); checkTyped(); } });
view.addEventListener('input', e => { if (e.target.id === 'wq') { W.q = e.target.value; const l = $('#wlist'); if (l) l.innerHTML = wlist(); return; } if (e.target.id === 'tobq') { tobF.q = e.target.value; clearTimeout(view.qh); view.qh = setTimeout(() => { const pos = e.target.selectionStart; render(); const q = $('#tobq'); if (q) { q.focus(); q.setSelectionRange(pos, pos); } }, 250); } });
window.addEventListener('storage', e => { if (e.key && e.key.startsWith('wd:')) { S = load(profiles.cur); render(); } });

applyTheme(); render();
})();

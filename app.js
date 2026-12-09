/* 冬の道場 稽古帳 — 非公式の手作り応援ページ
   データはすべてこの端末のブラウザ（localStorage）に保存。サーバーには送らない。 */
(() => {
'use strict';
const D = window.DOJO;
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KANJI = ['〇','一','二','三','四','五','六','七','八','九','十','十一'];
const SEC = {'1':'一ノ型 書き取り','2':'二ノ型 和英の太刀','3':'三ノ型 英和の太刀','X1':'雪中 一ノ型','X2':'雪中 二ノ型','X3':'雪中 三ノ型','P':'夜鳴き稽古'};
const SEC_SHORT = {'1':'一ノ型','2':'二ノ型','3':'三ノ型','X1':'雪中一','X2':'雪中二','X3':'雪中三','P':'夜鳴き'};
const MAIN = ['1','2','3'];

/* ---------- 稽古の単位（日付順） ---------- */
const UNITS = [];
D.days.forEach(d => UNITS.push({...d, kind:'day', title:`第${KANJI[+d.id]}日 ${d.name}`, short:`DAY${d.id}`}));
D.mocks.forEach(m => UNITS.push({...m, kind:'mock', belt:'免許皆伝', title:m.name, short:m.id === 'M1' ? '一ノ陣' : '二ノ陣'}));
const ORDER = ['01','02','03','04','05','06','07','08','09','M1','10','11','M2'];
UNITS.sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
const U = Object.fromEntries(UNITS.map(u => [u.id, u]));
const nMain = u => MAIN.reduce((s, k) => s + u.secs[k].length, 0);
const lineOf = u => u.kind === 'mock' ? 150 : Math.round(nMain(u) * 0.75);
const fmtMD = iso => { const [, m, d] = iso.split('-'); return `${+m}/${+d}`; };

/* ---------- 保存 ---------- */
let canStore = true;
const ls = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { canStore = false; return false; } },
  del(k) { try { localStorage.removeItem(k); } catch {} }
};
try { localStorage.setItem('wd:test', '1'); localStorage.removeItem('wd:test'); } catch { canStore = false; }
const PK = 'wd:profiles';
const blank = () => ({v:1, rec:{}, tob:{}, chk:{}, lastBackup:null, created:Date.now()});
let profiles = ls.get(PK);
if (!profiles || !Array.isArray(profiles.list) || !profiles.list.length) profiles = {list:[{id:'u' + Date.now().toString(36), name:'門下生'}], cur:null};
if (!profiles.list.find(p => p.id === profiles.cur)) profiles.cur = profiles.list[0].id;
let S = load(profiles.cur);
const prefs = Object.assign({theme:'auto', viewDate:''}, ls.get('wd:prefs') || {});
function load(id) { const d = ls.get('wd:data:' + id); return d && d.v === 1 ? Object.assign(blank(), d) : blank(); }
function save() { if (!ls.set('wd:data:' + profiles.cur, S)) toast('保存できませんでした（プライベートモード等）'); ls.set(PK, profiles); askPersist(); }
function savePrefs() { ls.set('wd:prefs', prefs); }
let persistAsked = false;
function askPersist() {
  if (persistAsked || !navigator.storage || !navigator.storage.persist) return;
  persistAsked = true; navigator.storage.persist().catch(() => {});
}
const curName = () => (profiles.list.find(p => p.id === profiles.cur) || {}).name || '門下生';

/* ---------- 日付 ---------- */
const realToday = () => { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
const today = () => prefs.viewDate || realToday();
const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00') - new Date(a + 'T00:00')) / 864e5);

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

/* ---------- 画面の共通部品 ---------- */
let tab = 'home', recSel = null, tobF = {st:'todo', rg:'all', q:'', sort:'L'};
const view = $('#view');
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('show'), 1800); }
function applyTheme() { if (prefs.theme === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.dataset.theme = prefs.theme; }
function header() {
  $('#who').textContent = `${curName()} の稽古帳` + (prefs.viewDate ? `（表示日 ${fmtMD(prefs.viewDate)}）` : '');
  const b = beltNow(); const c = $('#beltChip'); c.textContent = b; c.className = 'belt-chip b-' + b;
}
const disc = () => '<footer class="disc">このページは「冬の道場 突破ドリル」に取り組む人のための<b>非公式の手作り応援ページ</b>です。教材の出版社・学校・塾とは関係ありません。単語・例文・和訳は載せていません。中身は手元のLEAPとドリルで確認してください。記録はこの端末のブラウザだけに保存されます。</footer>';
function render() {
  header();
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  view.innerHTML = ({home:vHome, rec:vRec, tob:vTob, plan:vPlan, set:vSet}[tab])() + disc();
  if (tab === 'rec') { const on = $('.daypick .on'); if (on) on.scrollIntoView({inline:'center', block:'nearest'}); }
}
function go(t, opt = {}) { tab = t; if (opt.unit) recSel = opt.unit; render(); window.scrollTo(0, 0); }

/* ---------- 今日 ---------- */
function fuda(u) {
  const n = nMain(u);
  const x = u.secs.X1 ? `<div class="r">＋雪中${u.id === '04' ? '稽古' : '合宿'}（追加稽古 ${u.secs.X1.length + u.secs.X2.length + u.secs.X3.length}問）</div>` : '';
  const time = u.kind === 'mock' ? '80分・LEAPは閉じる' : (u.secs.X1 ? '目安70分＋夜鳴き10分' : '目安40分＋夜鳴き10分');
  return `<div class="fuda"><div class="d">${esc(u.label)}　${u.kind === 'day' ? 'DAY ' + u.id : '雪中模試'}<span class="beltb b-${u.belt}">${u.belt}</span></div>
    <div class="n">${esc(u.title)}</div><div class="r">LEAP ${u.lo}〜${u.hi}　${n}問（突破ライン ${lineOf(u)}${u.kind === 'mock' ? '点' : '問'}）</div>${x}
    <div class="r small">${time}</div><div class="w"><b>師範の一言</b>${esc(u.word)}</div></div>`;
}
function vHome() {
  const d = today(), st = statusOf(d);
  let h = '';
  const cd = D.bouts.map(b => { const k = daysBetween(d, b.date); return `<div><small>${b.name} ${b.label}</small><b>${k > 0 ? 'あと' + k + '日' : k === 0 ? '今日' : '終了'}</b><small>LEAP ${b.lo}〜${b.hi}</small></div>`; }).join('');
  h += `<div class="cd">${cd}</div>`;
  if (st.bout) {
    const prev = st.bout.id === 'B1' ? 'M1' : 'M2';
    h += `<div class="card shu"><h3>今日は${st.bout.name}。帯を締めよ。</h3><p>200点満点・突破ライン150点（四問中三問）。昨夜の${U[prev].short}の点：${isDone(prev) ? scoreOf(prev) + '点' : '未記録'}</p>
      <p class="small">試合前は討伐録の「未討伐」だけを見直す。新しい語に手を広げない。</p><div class="row" style="margin-top:8px"><button class="btn pri" data-go="tob">討伐録を開く</button><button class="btn" data-go="plan">当日チェックリスト</button></div></div>`;
  }
  if (st.phase === 'before') h += `<div class="card"><h3>入門前</h3><p>12/8（火）から第一日が始まる。予習プリントでLEAP 1101〜1183を声に出して読んでおこう。</p></div>` + fuda(U['01']);
  if (st.phase === 'after') h += `<div class="card shu"><h3>修了。よく戦った。</h3><p>記録は消さずに残しておける。設定からバックアップを保存しておこう。</p></div>`;
  st.units.forEach(u => {
    const done = isDone(u.id);
    h += fuda(u) + `<div class="card"><div class="spread"><div>${done ? `<div class="score"><b>${scoreOf(u.id)}</b><span>／${nMain(u)}</span></div>` : '<b>まだ丸つけしていない</b>'}</div>
      ${done ? (scoreOf(u.id) >= lineOf(u) ? '<span class="inkan">合格<br>之印</span>' : '<span class="verdict ng">再挑</span>') : ''}</div>
      <button class="btn pri block" style="margin-top:10px" data-rec="${u.id}">${done ? '記録を見直す' : '丸つけして×を記録する'}</button></div>`;
  });
  if (st.phase === 'during' && !st.units.length && !st.bout) h += `<div class="card"><h3>今日は稽古の割り当てがない日</h3><p>討伐録の未討伐を二太刀まで決めよう。遅れがあればここで取り戻す。</p></div>`;
  const late = behind();
  if (late.length) h += `<div class="card"><h3>遅れている稽古（${late.length}）</h3><p class="small">${late.map(u => `<button class="chip" data-rec="${u.id}">${u.short}</button>`).join(' ')}</p><button class="btn sm" style="margin-top:8px" data-go="plan">立て直しプランを見る</button></div>`;
  const todo = Object.values(S.tob).filter(t => !(t.a && t.b)).length;
  h += `<div class="card"><div class="spread"><h3 style="margin:0">討伐録</h3><span class="muted">未討伐 <b style="color:var(--shu);font-size:20px">${todo}</b> 体</span></div><p class="small muted">×の語は寝る前に一太刀、翌朝に二太刀。両方決まれば「討」。</p><button class="btn block" style="margin-top:8px" data-go="tob">討伐録へ</button></div>`;
  h += `<div class="card"><h3>道場の道のり</h3>${road()}<p class="small muted">緑＝丸つけ完了、枠＝本試合。帯は稽古を終えるごとに上がる（白帯→茶帯→黒帯→免許皆伝）。</p></div>`;
  h += `<div class="card"><h3>一日の稽古の作法</h3><ol class="steps"><li><b>研ぐ（15〜20分）</b>予習プリントかLEAPで、今日の範囲を声に出して読む。</li><li><b>斬る（30〜40分）</b>一ノ型〜三ノ型を、LEAPを見ずに解く。</li><li><b>確かめる（5分）</b>師範の答えで丸つけ。このページに×の番号をタップ。</li><li><b>討伐録に記す（5分）</b>×の語は自動で討伐録へ。寝る前と翌朝に二度斬る。</li><li><b>夜鳴き稽古（余力があれば10分）</b>頭文字なしで15問。</li></ol><p class="small muted">時間がない日は①〜③だけでよい。</p></div>`;
  if (needBackup()) h = `<div class="warn" style="margin-bottom:14px"><b>バックアップしよう。</b>記録はこの端末のブラウザにだけ保存されている。ブラウザの履歴やデータを消すと記録も消えるので、ときどき保存しておこう。<div class="row" style="margin-top:8px"><button class="btn sm pri" data-act="exportFile">今すぐファイルに保存</button><button class="btn sm" data-go="set">設定を開く</button></div></div>` + h;
  if (!canStore) h = `<div class="warn" style="margin-bottom:14px">このブラウザでは記録を保存できない設定になっています（プライベートモードなど）。通常のモードで開いてください。</div>` + h;
  return h;
}
function road() {
  const d = today(); const seq = [...ORDER.slice(0, 10), 'B1', ...ORDER.slice(10), 'B2'];
  return '<div class="road">' + seq.map(id => {
    if (id[0] === 'B') { const b = D.bouts.find(x => x.id === id); return `<i class="bout${d > b.date ? ' done' : ''}${d === b.date ? ' now' : ''}" title="${b.name}"></i>`; }
    const u = U[id]; return `<i class="${isDone(id) ? 'done' : ''}${u.date === d ? ' now' : ''}" title="${u.short}"></i>`;
  }).join('') + '</div><div class="spread small muted"><span>12/8 入門</span><span>12/18 本試合①</span><span>12/21 本試合②</span></div>';
}
function needBackup() {
  const has = Object.keys(S.rec).length || Object.keys(S.tob).length;
  return has && (!S.lastBackup || Date.now() - S.lastBackup > 3 * 864e5);
}

/* ---------- 記録 ---------- */
function defaultUnit() { const d = today(); const u = UNITS.filter(x => x.date <= d).pop(); return (u || UNITS[0]).id; }
function vRec() {
  const id = recSel || (recSel = defaultUnit()); const u = U[id];
  let h = '<h2>稽古の記録</h2><div class="daypick">' + UNITS.map(x => {
    const cls = [x.id === id ? 'on' : '', isDone(x.id) ? (scoreOf(x.id) >= lineOf(x) ? 'ok' : 'ng') : ''].join(' ');
    return `<button class="${cls}" data-sel="${x.id}"><b>${x.kind === 'day' ? x.id : x.short}</b>${fmtMD(x.date)}</button>`;
  }).join('') + '</div>';
  h += fuda(u);
  const sc = scoreOf(id), line = lineOf(u), done = isDone(id);
  h += `<div class="card"><div class="spread"><div><div class="muted small">本日の戦果${done ? '' : '（暫定）'}</div><div class="score"><b>${sc}</b><span>／${nMain(u)}${u.kind === 'mock' ? '点' : '問'}</span></div>
    <div class="small">突破ライン ${line}　<span class="verdict ${sc >= line ? 'ok' : 'ng'}">${sc >= line ? `${sc - line}こえ` : `あと${line - sc}`}</span></div></div>
    ${done ? (sc >= line ? `<span class="inkan">${u.kind === 'mock' ? '免許<br>皆伝' : '合格<br>之印'}</span>` : '<span class="verdict ng">再挑</span>') : ''}</div>
    <p class="small muted" style="margin-top:8px">丸つけをして、<b>×だった小問の番号</b>をタップ。もう一度タップで取り消し。×の語のLEAP番号は自動で討伐録に入る。</p></div>`;
  const secs = Object.keys(u.secs);
  secs.forEach(k => {
    const arr = u.secs[k], w = new Set(wrongs(id, k));
    const extra = k[0] === 'X' && k === 'X1' ? `<p class="small muted">${esc(u.xnote)}</p>` : k === 'P' ? `<p class="small muted">頭文字なし。${esc(u.pnote)}15問。点は本日の戦果に入らない。</p>` : '';
    const sub = MAIN.includes(k) ? '' : '（戦果の外）';
    h += `<div class="sec"><h4><span>${SEC[k]}${sub}</span><small>○ ${arr.length - w.size}／${arr.length}</small></h4>${extra}<div class="grid">` +
      arr.map((L, i) => `<button class="${w.has(i + 1) ? 'x' : ''}" data-x="${k}:${i + 1}" aria-pressed="${w.has(i + 1)}" aria-label="${SEC_SHORT[k]} ${i + 1}番">${i + 1}</button>`).join('') + '</div></div>';
  });
  h += `<div class="sticky-done"><button class="btn ${done ? '' : 'pri'} block" data-act="done">${done ? '丸つけ完了を取り消す' : '丸つけ完了（この日の記録を確定）'}</button></div>`;
  h += `<div class="card" style="margin-top:18px"><h3>戦果の推移</h3>${chart()}<p class="small muted">点は正答率（％）で表示。点線が突破ライン75％。日によって問題数がちがうため。</p></div>`;
  h += `<div class="card"><h3>型ごとの失点</h3>${bars()}</div>`;
  return h;
}
function chart() {
  const W = 640, H = 240, l = 36, r = 12, t = 12, b = 34, pts = [];
  const xs = i => l + (W - l - r) * i / (ORDER.length - 1), ys = p => t + (H - t - b) * (1 - (p - 40) / 60);
  let g = '';
  for (let p = 40; p <= 100; p += 10) g += `<line x1="${l}" x2="${W - r}" y1="${ys(p)}" y2="${ys(p)}" stroke="var(--line)"/><text x="${l - 6}" y="${ys(p) + 4}" font-size="11" text-anchor="end" fill="var(--sub)">${p}</text>`;
  g += `<line x1="${l}" x2="${W - r}" y1="${ys(75)}" y2="${ys(75)}" stroke="var(--shu)" stroke-dasharray="6 4" stroke-width="1.5"/>`;
  ORDER.forEach((id, i) => {
    g += `<text x="${xs(i)}" y="${H - 12}" font-size="11" text-anchor="middle" fill="var(--sub)">${U[id].kind === 'day' ? id : U[id].short.slice(0, 1) + '陣'}</text>`;
    if (isDone(id)) pts.push([xs(i), ys(Math.max(40, 100 * scoreOf(id) / nMain(U[id]))), scoreOf(id) >= lineOf(U[id]), id]);
  });
  if (pts.length > 1) g += `<polyline fill="none" stroke="var(--ink)" stroke-width="2" points="${pts.map(p => p[0] + ',' + p[1]).join(' ')}"/>`;
  pts.forEach(p => g += `<circle cx="${p[0]}" cy="${p[1]}" r="6" fill="${p[2] ? 'var(--ok)' : 'var(--shu)'}" stroke="var(--card)" stroke-width="2"><title>${U[p[3]].short} ${scoreOf(p[3])}/${nMain(U[p[3]])}</title></circle>`);
  if (!pts.length) g += `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" font-size="14" fill="var(--sub)">丸つけ完了した日がここに並ぶ</text>`;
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
  return '<div class="bars">' + rows.map(([nm, n, w]) => `<div class="bar"><span>${nm}</span><i><em style="width:${n ? Math.round(100 * w / n) : 0}%"></em></i><span>${n ? Math.round(100 * w / n) + '％' : '－'}</span></div>`).join('') +
    `</div><p class="small" style="margin-top:6px">いちばん失点が多いのは <b>${worst[0]}</b>（×の割合）。${worst[0] === '一ノ型' || worst[0] === '夜鳴き' ? '作戦タブの「つづりのコツ集」を読もう。' : '例文の場面ごと意味を覚え直そう。'}</p>`;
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
  let list = all.filter(([, t]) => {
    if (tobF.st === 'todo' && t.a && t.b) return false;
    if (tobF.st === 'done' && !(t.a && t.b)) return false;
    if (tobF.rg === '1' && t.L > 1600) return false;
    if (tobF.rg === '2' && t.L < 1601) return false;
    if (tobF.q) { const q = tobF.q.trim(); if (!(String(t.L).includes(q) || (t.memo || '').includes(q))) return false; }
    return true;
  });
  list.sort((a, b) => tobF.sort === 'L' ? a[1].L - b[1].L || a[1].t - b[1].t : b[1].t - a[1].t);
  const todo = all.filter(([, t]) => !(t.a && t.b)).length;
  let h = `<h2>討伐録</h2><p class="small muted">本番前の最終武器リスト。×だった語のLEAP番号が自動で並ぶ。LEAPで番号を引いて例文を音読し、言えたら「寝る前」、翌朝も言えたら「翌朝」。両方で<b>討</b>。</p>
    <div class="card"><div class="spread"><span>未討伐 <b style="color:var(--shu);font-size:22px">${todo}</b></span><span>討伐済 <b style="color:var(--ok);font-size:22px">${all.length - todo}</b></span><span class="muted">合計 ${all.length}</span></div></div>
    <div class="filters">${[['todo','未討伐'],['done','討伐済'],['all','すべて']].map(([v, t]) => `<button class="chip ${tobF.st === v ? 'on' : ''}" data-f="st:${v}">${t}</button>`).join('')}
    <span style="width:8px"></span>${[['all','全範囲'],['1','①1101-1600'],['2','②1601-2100']].map(([v, t]) => `<button class="chip ${tobF.rg === v ? 'on' : ''}" data-f="rg:${v}">${t}</button>`).join('')}</div>
    <div class="row"><input type="text" inputmode="search" id="tobq" placeholder="番号・メモで検索" value="${esc(tobF.q)}" style="flex:1"><button class="chip ${tobF.sort === 'L' ? 'on' : ''}" data-f="sort:L">番号順</button><button class="chip ${tobF.sort === 't' ? 'on' : ''}" data-f="sort:t">新しい順</button></div>
    <div style="margin-top:10px">`;
  if (!list.length) h += `<p class="muted" style="padding:16px 0">${all.length ? '条件に合う語はない。' : 'まだ×の記録がない。記録タブで×の番号をタップすると、ここに並ぶ。'}</p>`;
  list.forEach(([key, t]) => {
    const src = t.src ? `${U[t.src.u].short} ${SEC_SHORT[t.src.k]} ${t.src.q}番` : '手で追加';
    h += `<div class="tob ${t.a && t.b ? 'done' : ''}"><div class="h"><div><span class="L">L${t.L}</span> ${cnt[t.L] > 1 ? `<span class="verdict ng">×${cnt[t.L]}回</span>` : ''}<div class="src">${src}</div></div>${t.a && t.b ? '<span class="tobu">討</span>' : ''}</div>
      <div class="cks"><button class="ck ${t.a ? 'on' : ''}" data-ck="${key}:a">一太刀（寝る前）</button><button class="ck ${t.b ? 'on' : ''}" data-ck="${key}:b">二太刀（翌朝）</button></div>
      <div class="memo"><textarea data-memo="${key}" rows="1" placeholder="自分用メモ（覚え方・まちがえたつづり など）">${esc(t.memo)}</textarea></div>
      <div class="row" style="justify-content:flex-end;margin-top:6px">${t.src ? `<button class="btn sm ghost" data-rec="${t.src.u}">記録を見る</button>` : ''}<button class="btn sm ghost" data-del="${key}">削除</button></div></div>`;
  });
  h += `</div><details style="margin-top:14px"><summary>LEAP番号を手で追加</summary><div><p class="small muted">夜鳴き稽古以外で気になった語や、模試・小テストで落とした語も追加できる。</p>
    <label class="f" for="addL">LEAP番号（1101〜2100）</label><input type="number" id="addL" inputmode="numeric" min="1101" max="2100">
    <label class="f" for="addM">メモ（任意）</label><input type="text" id="addM">
    <button class="btn pri block" style="margin-top:10px" data-act="addTob">討伐録に追加</button></div></details>
    <div class="note" style="margin-top:10px">本試合の前夜は、このページの「未討伐」と範囲（①か②）で絞りこんで見直そう。</div>`;
  return h;
}

/* ---------- 作戦 ---------- */
function chk(id, text) { return `<label><input type="checkbox" data-chk="${id}" ${S.chk[id] ? 'checked' : ''}><span>${text}</span></label>`; }
function vPlan() {
  const late = behind(), d = today();
  let h = '<h2>作戦</h2>';
  h += `<details ${late.length ? 'open' : ''}><summary>遅れたときの立て直しプラン</summary><div>`;
  if (!late.length) h += '<p class="note">今のところ遅れはない。この調子で一日一稽古。</p>';
  else {
    const nextBout = D.bouts.find(b => b.date >= d);
    const lateIds = late.map(u => u.short).join('・');
    h += `<div class="warn"><b>遅れ：${late.length}回分</b>（${lateIds}）</div>
      <ol class="steps" style="margin-top:8px">
      <li><b>まず今日の分</b>今日の割り当てを①研ぐ〜③確かめるの最低ラインでやる。今日の分を先に終わらせて、遅れを増やさない。</li>
      <li><b>遅れ分は「斬る→確かめる」だけ</b>遅れた日は研ぐ（音読）を短くして、一〜三ノ型を解いて丸つけし、×をここに記録。古い日から順に。</li>
      <li><b>平日の夜鳴き稽古は飛ばす</b>ドリルの掟どおり、遅れているあいだは夜鳴き稽古を休んで、その時間を遅れ分に回す。土日の分は減らさない。</li>
      <li><b>雪中模試の二つの陣は必ず受ける</b>一ノ陣（12/17）と二ノ陣（12/20夜）は、ほかを削ってでも80分で受ける。</li>
      ${nextBout ? `<li><b>${nextBout.name}まであと${Math.max(0, daysBetween(d, nextBout.date))}日</b>間に合わないときは、${nextBout.id === 'B1' ? 'LEAP 1101〜1600' : 'LEAP 1601〜2100'}の範囲の日を優先し、討伐録の未討伐を減らすことを最優先にする。</li>` : ''}
      </ol>`;
  }
  h += '</div></details>';
  h += `<details><summary>つづりのコツ集（一ノ型・夜鳴き稽古）</summary><div class="tip">
    <p class="small">一ノ型は配点の半分。つづりは1文字ちがいでも×。<b>意味がわかっても形で落とす</b>のがいちばんもったいない。</p>
    <h4>① 文に合う形にする（-ed / -s / -ing）</h4>
    <table><tr><th>見るところ</th><th>形</th></tr>
    <tr><td>yesterday / last 〜 / ago がある、話が過去</td><td>過去形 -ed（不規則動詞に注意）</td></tr>
    <tr><td>主語が he / she / it / 単数の名詞で、現在の話</td><td>-s / -es</td></tr>
    <tr><td>be動詞のあと（進行形）、前置詞のあと、enjoy・finish などのあと</td><td>-ing</td></tr>
    <tr><td>have / has / had のあと、be動詞のあと（受け身）</td><td>過去分詞</td></tr>
    <tr><td>名詞の前に a / an がない・数えられる名詞で複数の話</td><td>複数形 -s / -es</td></tr></table>
    <h4>② -ed のつけ方</h4>
    <table><tr><th>語の終わり</th><th>ルール</th><th>例</th></tr>
    <tr><td>e で終わる</td><td>d だけ</td><td><code>like → liked</code></td></tr>
    <tr><td>子音字＋y</td><td>y を i にして ed</td><td><code>study → studied</code></td></tr>
    <tr><td>母音字＋y</td><td>そのまま ed</td><td><code>play → played</code></td></tr>
    <tr><td>短母音＋子音字1つ（アクセントが最後）</td><td>子音字を重ねる</td><td><code>stop → stopped</code></td></tr></table>
    <h4>③ -s / -es のつけ方</h4>
    <table><tr><th>語の終わり</th><th>ルール</th><th>例</th></tr>
    <tr><td>s, x, ch, sh, o</td><td>es</td><td><code>watch → watches</code></td></tr>
    <tr><td>子音字＋y</td><td>y を i にして es</td><td><code>city → cities</code></td></tr>
    <tr><td>f, fe（名詞）</td><td>多くは ves</td><td><code>leaf → leaves</code></td></tr></table>
    <h4>④ -ing のつけ方</h4>
    <table><tr><th>語の終わり</th><th>ルール</th><th>例</th></tr>
    <tr><td>e で終わる</td><td>e をとって ing</td><td><code>make → making</code></td></tr>
    <tr><td>ie で終わる</td><td>ie を y にして ing</td><td><code>lie → lying</code></td></tr>
    <tr><td>短母音＋子音字1つ</td><td>子音字を重ねる</td><td><code>run → running</code></td></tr></table>
    <h4>⑤ ミスが出やすいパターン</h4>
    <table><tr><th>パターン</th><th>対策</th></tr>
    <tr><td>重ねる文字（ll, ss, mm, cc など）</td><td>重なる場所を□で囲んで覚える。</td></tr>
    <tr><td>発音しない文字（k, w, b, gh など）</td><td>わざとローマ字読みして口で覚える。</td></tr>
    <tr><td>-ance / -ence、-able / -ible</td><td>形容詞と名詞をセットで書く（-ent なら -ence）。</td></tr>
    <tr><td>-tion / -sion</td><td>動詞の形から考える（-t で終わる動詞は -tion が多い）。</td></tr>
    <tr><td>ei / ie の順番</td><td>あいまいな語は討伐録のメモに「どっちだったか」を書く。</td></tr>
    <tr><td>頭文字ヒントがあるのに別の語を書く</td><td>（　）の文字数と品詞を必ず確かめる。</td></tr></table>
    <h4>⑥ 書けない語の覚え方</h4>
    <ol class="steps"><li><b>見て、隠して、書く</b>3回くり返す。書けたら1回声に出す。</li><li><b>指で三回なぞる</b>机の上に指で書くだけでも記憶に残る。</li><li><b>まちがえた形をメモ</b>討伐録のメモに自分のまちがい方（例：l が1つだった）を書くと、同じミスが減る。</li></ol>
    </div></details>`;
  h += `<details><summary>三つの型の攻め方</summary><div class="tip">
    <h4>一ノ型　書き取り（配点の半分）</h4><p>日本語の意味→（　）の頭文字→文の形（時制・主語・前後の語）の順で確かめてから書く。わからない語は空欄で次へ。悩む時間は覚える時間に回す。</p>
    <h4>二ノ型　和英の太刀</h4><p>選択肢の4語のうち、意味を知っている語から消す。似たつづりの語は、頭の音だけでなく語尾までよく見る。</p>
    <h4>三ノ型　英和の太刀</h4><p>下線の語だけでなく文全体の場面から意味を決める。品詞（名詞か動詞か）が合わない選択肢を先に消す。</p>
    <h4>雪中模試（80分・200問）</h4><p>1問あたり約24秒。一ノ型（100問）に時間をかけすぎない。最後に5分残して見直す。</p></div></details>`;
  h += `<details><summary>本試合 前日のチェックリスト</summary><div class="cl">
    ${chk('p1', '討伐録の「未討伐」を範囲でしぼって全部見直した')}${chk('p2', '前日の陣（模試）の×をもう一度書いた')}${chk('p3', '新しい語に手を広げず、×だった語だけに集中した')}
    ${chk('p4', '筆記用具・消しゴム（よく消えるもの）を用意した')}${chk('p5', '時計を見て80分の配分を確認した')}${chk('p6', 'いつもの時間に寝る（徹夜しない）')}
    <button class="btn sm" style="margin-top:8px" data-act="clrChk:p">チェックを全部外す</button></div></details>`;
  h += `<details><summary>本試合 当日のチェックリスト</summary><div class="cl">
    ${chk('d1', '朝ごはんを食べた')}${chk('d2', '朝、討伐録の「二太刀」を最後にもう一度')}${chk('d3', '筆記用具・消しゴムを持った')}
    ${chk('d4', '始まる前に深呼吸。満点は要らない、四問中三問')}${chk('d5', '一ノ型は文の形（-ed / -s / -ing）まで確かめる')}${chk('d6', '最後の5分で見直す（つづり・空欄）')}
    <button class="btn sm" style="margin-top:8px" data-act="clrChk:d">チェックを全部外す</button></div></details>`;
  h += `<details><summary>道場突破の計算</summary><div><p>本試合は各200問・200点満点、突破ライン150点。<b>×は50問まで</b>許される。</p>
    <p>本試合①：12/18（金） LEAP 1101〜1600<br>本試合②：12/21（月） LEAP 1601〜2100</p>
    <p class="small muted">毎日の稽古の突破ライン：DAY01〜06は62〜63問（83〜84問中）、DAY07〜11は75問（100問中）。どれも四問中三問。</p></div></details>`;
  return h;
}

/* ---------- 設定 ---------- */
function vSet() {
  const last = S.lastBackup ? new Date(S.lastBackup).toLocaleString('ja-JP', {month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit'}) : 'まだない';
  let h = `<h2>設定</h2>
  <div class="card"><h3>ユーザー</h3><p class="small muted">1台を何人かで使うときは、ユーザーを分けると記録がまざらない。<b>本名ではなくニックネーム</b>にしよう。</p>
    <label class="f" for="pname">いまのユーザーの名前</label><div class="row"><input type="text" id="pname" maxlength="16" value="${esc(curName())}" style="flex:1"><button class="btn sm" data-act="rename">変更</button></div>
    <label class="f" for="psel">ユーザーを切りかえる</label><select id="psel">${profiles.list.map(p => `<option value="${p.id}" ${p.id === profiles.cur ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>
    <div class="row" style="margin-top:10px"><button class="btn sm" data-act="addUser">ユーザーを追加</button>${profiles.list.length > 1 ? '<button class="btn sm ghost" data-act="delUser">このユーザーを削除</button>' : ''}</div></div>
  <div class="card shu"><h3>データを消さないために（バックアップ）</h3>
    <p class="small">記録は<b>この端末のこのブラウザだけ</b>に保存される。次のときに消えることがある：ブラウザの履歴・サイトデータを消したとき／プライベートモード／機種変更・別のブラウザで開いたとき／iPhoneで長い間このページを開かなかったとき。</p>
    <p class="small"><b>2〜3日に一度バックアップ</b>しておけば、消えても元に戻せる。最後のバックアップ：<b>${last}</b></p>
    <div class="row" style="margin-top:10px"><button class="btn pri" data-act="exportFile">ファイルに保存</button><button class="btn" data-act="exportCode">バックアップコードをコピー</button></div>
    <p class="small muted" style="margin-top:6px">コードは自分のLINEのメモやメモ帳アプリに貼っておくと、別の端末にも移せる。</p>
    <details style="margin-top:12px"><summary>バックアップから戻す</summary><div>
      <label class="f" for="impFile">保存したファイルを選ぶ</label><input type="file" id="impFile" accept="application/json,.json">
      <label class="f" for="impCode">またはバックアップコードを貼りつける</label><textarea id="impCode" placeholder="WD1:で始まるコード"></textarea>
      <button class="btn ai block" style="margin-top:10px" data-act="importCode">コードから戻す</button>
      <p class="small muted" style="margin-top:6px">戻すと、いまのユーザー「${esc(curName())}」の記録がバックアップの内容に置きかわる。</p></div></details>
    <p class="small" style="margin-top:10px">ブラウザの保存の状態：<b id="persistState">確認中…</b></p></div>
  <div class="card"><h3>表示</h3><label class="f" for="theme">色</label><select id="theme"><option value="auto" ${prefs.theme === 'auto' ? 'selected' : ''}>端末に合わせる</option><option value="light" ${prefs.theme === 'light' ? 'selected' : ''}>明るい</option><option value="dark" ${prefs.theme === 'dark' ? 'selected' : ''}>暗い</option></select>
    <label class="f" for="vdate">表示する日付（先の日の割り当てを確かめたいとき）</label><div class="row"><input type="date" id="vdate" value="${esc(prefs.viewDate)}" min="2026-12-01" max="2026-12-31" style="flex:1"><button class="btn sm" data-act="resetDate">今日に戻す</button></div></div>
  <div class="card"><h3>記録を消す</h3><p class="small muted">いまのユーザーの記録・討伐録・チェックをすべて消す。消す前にバックアップを。</p><button class="btn sm ghost" data-act="wipe" style="color:var(--shu);border-color:var(--shu)">このユーザーの記録をすべて消す</button></div>
  <div class="card"><h3>このページについて</h3><p class="small">「冬の道場 突破ドリル」の日程・範囲・問題数にそって作った<b>非公式の手作り応援ページ</b>。各小問とLEAP番号の対応（番号のみ）を持っていて、×をタップすると番号が討伐録に入る。単語・例文・和訳・問題文は載せていない。</p><p class="small">記録はサーバーに送られない。ログインやパスワードもない。</p></div>`;
  setTimeout(showPersist, 0);
  return h;
}
async function showPersist() {
  const el = $('#persistState'); if (!el) return;
  if (!canStore) { el.textContent = '保存できない（プライベートモードなど）'; return; }
  try { const p = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : false; el.textContent = p ? '消されにくい保存（固定）になっている' : 'ふつうの保存（バックアップ推奨）'; } catch { el.textContent = 'ふつうの保存（バックアップ推奨）'; }
}

/* ---------- バックアップ ---------- */
const b64e = s => { const b = new TextEncoder().encode(s); let r = ''; b.forEach(c => r += String.fromCharCode(c)); return btoa(r); };
const b64d = s => new TextDecoder().decode(Uint8Array.from(atob(s), c => c.charCodeAt(0)));
function payload() { return {app:'winter-dojo', v:1, name:curName(), at:new Date().toISOString(), data:S}; }
function markBackup() { S.lastBackup = Date.now(); save(); }
function exportFile() {
  S.lastBackup = Date.now(); save();
  const blob = new Blob([JSON.stringify(payload(), null, 1)], {type:'application/json'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `winter-dojo-backup-${today().replace(/-/g, '')}.json`; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  markBackup(); toast('バックアップファイルを保存した'); render();
}
async function exportCode() {
  S.lastBackup = Date.now(); save();
  const code = 'WD1:' + b64e(JSON.stringify(payload()));
  try { await navigator.clipboard.writeText(code); markBackup(); toast('コードをコピーした。メモに貼っておこう'); render(); }
  catch { const t = $('#impCode'); if (t) { t.value = code; t.select(); } markBackup(); toast('コードを下の欄に出した。コピーしてね'); }
}
function restore(obj) {
  if (!obj || obj.app !== 'winter-dojo' || !obj.data || obj.data.v !== 1) { toast('この道場のバックアップではないようだ'); return; }
  if (!confirm(`「${obj.name || '不明'}」のバックアップ（${(obj.at || '').slice(0, 10)}）で、いまのユーザーの記録を置きかえます。よいですか？`)) return;
  S = Object.assign(blank(), obj.data); save(); toast('バックアップから戻した'); render();
}
function importCode() {
  const v = ($('#impCode')?.value || '').trim();
  if (!v.startsWith('WD1:')) { toast('WD1: で始まるコードを貼ってね'); return; }
  try { restore(JSON.parse(b64d(v.slice(4)))); } catch { toast('コードが読めなかった（途中で切れていないか確認）'); }
}

/* ---------- 操作 ---------- */
document.querySelector('.tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(b.dataset.tab); });
view.addEventListener('click', e => {
  const t = e.target.closest('[data-go],[data-rec],[data-sel],[data-x],[data-act],[data-f],[data-ck],[data-del]'); if (!t) return;
  const ds = t.dataset;
  if (ds.go) return go(ds.go);
  if (ds.rec) { recSel = ds.rec; return go('rec'); }
  if (ds.sel) { recSel = ds.sel; return render(); }
  if (ds.x) { const [k, q] = ds.x.split(':'); return toggleX(k, +q); }
  if (ds.f) { const [k, v] = ds.f.split(':'); tobF[k] = v; return render(); }
  if (ds.ck) { const [key, w] = ds.ck.split(':'); const x = S.tob[key]; if (x) { x[w] = !x[w]; save(); if (x.a && x.b) toast(`L${x.L} 討伐！`); render(); } return; }
  if (ds.del) { if (confirm('この語を討伐録から削除しますか？（記録の×は残ります）')) { delete S.tob[ds.del]; save(); render(); } return; }
  const a = ds.act;
  if (a === 'done') { const r = rec(recSel); r.done = !r.done; r.t = Date.now(); save(); if (r.done) { const s = scoreOf(recSel), l = lineOf(U[recSel]); toast(s >= l ? '合格之印！' : `あと${l - s}。討伐録を二太刀まで決めて再挑`); } render(); }
  else if (a === 'addTob') {
    const L = +$('#addL').value; if (!(L >= 1101 && L <= 2100)) { toast('1101〜2100の番号を入れてね'); return; }
    const key = 'M-' + Date.now().toString(36); S.tob[key] = {L, memo:$('#addM').value.slice(0, 200), a:false, b:false, src:null, t:Date.now()}; save(); toast(`L${L} を追加した`); render();
  }
  else if (a && a.startsWith('clrChk:')) { const p = a.split(':')[1]; Object.keys(S.chk).forEach(k => { if (k[0] === p) delete S.chk[k]; }); save(); render(); }
  else if (a === 'exportFile') exportFile();
  else if (a === 'exportCode') exportCode();
  else if (a === 'importCode') importCode();
  else if (a === 'rename') { const v = $('#pname').value.trim().slice(0, 16); if (!v) return; profiles.list.find(p => p.id === profiles.cur).name = v; save(); toast('名前を変えた'); render(); }
  else if (a === 'addUser') { const v = (prompt('新しいユーザーのニックネーム（本名はさけてね）', '') || '').trim().slice(0, 16); if (!v) return; const id = 'u' + Date.now().toString(36); profiles.list.push({id, name:v}); profiles.cur = id; S = blank(); save(); toast(`${v} に切りかえた`); recSel = null; render(); }
  else if (a === 'delUser') { if (!confirm(`ユーザー「${curName()}」と、その記録をすべて削除します。よいですか？`)) return; ls.del('wd:data:' + profiles.cur); profiles.list = profiles.list.filter(p => p.id !== profiles.cur); profiles.cur = profiles.list[0].id; S = load(profiles.cur); save(); recSel = null; render(); }
  else if (a === 'resetDate') { prefs.viewDate = ''; savePrefs(); render(); }
  else if (a === 'wipe') { if (!confirm('このユーザーの記録・討伐録・チェックをすべて消します。元に戻せません。よいですか？')) return; S = blank(); save(); toast('消した'); render(); }
});
view.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.chk) { S.chk[t.dataset.chk] = t.checked; save(); }
  else if (t.dataset.memo !== undefined) { const x = S.tob[t.dataset.memo]; if (x) { x.memo = t.value.slice(0, 200); save(); toast('メモを保存した'); } }
  else if (t.id === 'psel') { profiles.cur = t.value; S = load(profiles.cur); save(); recSel = null; toast(`${curName()} に切りかえた`); render(); }
  else if (t.id === 'theme') { prefs.theme = t.value; savePrefs(); applyTheme(); }
  else if (t.id === 'vdate') { prefs.viewDate = t.value; savePrefs(); recSel = null; render(); }
  else if (t.id === 'impFile' && t.files[0]) { const fr = new FileReader(); fr.onload = () => { try { restore(JSON.parse(fr.result)); } catch { toast('ファイルが読めなかった'); } }; fr.readAsText(t.files[0]); t.value = ''; }
});
view.addEventListener('input', e => { if (e.target.id === 'tobq') { tobF.q = e.target.value; clearTimeout(view.qh); view.qh = setTimeout(() => { const pos = e.target.selectionStart; render(); const q = $('#tobq'); if (q) { q.focus(); q.setSelectionRange(pos, pos); } }, 250); } });
window.addEventListener('storage', e => { if (e.key && e.key.startsWith('wd:')) { S = load(profiles.cur); render(); } });

applyTheme(); render();
})();

/* ==== 79b_isekai_teleport.js ====
 * テレポート（空間転移魔法）。原作（このすば）どおり「あらかじめ登録した場所へ飛ぶ」魔法。登録は3か所まで。
 *   異世界   … 好きな場所を3か所まで登録できる（［Tab］の冒険者カード）。行き先が空のまま使うと「ランダムテレポート」
 *              （壁や物の中・上には出ない）。［G］で行き先を切り替えられる
 *   元の世界 … 持ち帰ると、行き先は「飛行艇」だけ。1日3回まで、使うたびに燃料を少し使う（遠いほど少し多い）
 * 70〜79 の関数を「包む」だけで、既存の名前は壊さない。build.py が番号順につなぐ。order.json では 79_isekai_more.js の直後に置く。
 */
(function (S) {
  const D = S.IKD, IK = S.isekai, W = IK.W;
  const I = S.input;
  const ui = (fn, ...a) => { const u = S.ui; if (u && u[fn]) return u[fn](...a); };
  const snd = (n, o) => { if (S.audio && S.audio.play) S.audio.play(n, o); };
  const K = () => S.state && S.state.isekai;
  const hit = c => !!I.pressed[c];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // 調整値
  const TP = IK.tpCfg = {
    SPOTS: 3,            // 登録できる場所の数（原作どおり）
    DAILY: 3,            // 元の世界で1日に使える回数
    FUEL_MIN: 2, FUEL_MAX: 10, FUEL_PER_M: 1 / 400,   // 元の世界の燃料: 2L + 400mあたり1L（2〜10L）
    HOME_STAMINA: 40,    // 元の世界で使うスタミナ
    RANDOM_MIN_DIST: 40, // ランダムテレポートで、今いる場所から最低これだけ離れる
    rng: Math.random,    // テストで差し替える
    busyUntil: 0
  };
  const nowMs = () => (typeof Date !== 'undefined' ? Date.now() : 0);
  const busy = () => nowMs() < TP.busyUntil;

  // ================= 魔法のデータ =================
  const SK = {
    id: 'm_teleport', name: 'テレポート', tier: '中級', cat: 'magic', sp: 4, mp: 30, cd: 10, kind: 'teleport', req: 'm_wind', home: true,
    desc: '登録した場所へ一瞬で移動する。行き先は3か所まで、［Tab］の冒険者カードで好きな場所に登録できる（［G］で切り替え）。空の行き先を選ぶとランダムテレポートになる（物の中には出ない）。元の世界へ持ち帰ると、行き先は飛行艇だけになり、1日3回まで・燃料を少し使う。'
  };
  if (!D.SKILL[SK.id]) {
    const at = D.SKILLS.findIndex(s => s.id === 'm_summon');
    D.SKILLS.splice(at >= 0 ? at + 1 : D.SKILLS.length, 0, SK);
    D.SKILL[SK.id] = SK;
  }

  // ================= 保存する状態（st.isekai.tp） =================
  function tpState(ik) {
    if (!ik.tp || typeof ik.tp !== 'object' || Array.isArray(ik.tp)) ik.tp = {};
    const t = ik.tp;
    if (!Array.isArray(t.spots)) t.spots = [];
    t.spots = t.spots.slice(0, TP.SPOTS);
    while (t.spots.length < TP.SPOTS) t.spots.push(null);
    t.spots = t.spots.map(s => (s && typeof s === 'object' && isFinite(+s.x) && isFinite(+s.z))
      ? { x: S.clamp(+s.x, -W.BOUND, W.BOUND), y: isFinite(+s.y) ? +s.y : 0, z: S.clamp(+s.z, -W.BOUND, W.BOUND), name: String(s.name || '').slice(0, 20) } : null);
    t.sel = (t.sel === -1 || (Number.isInteger(t.sel) && t.sel >= 0 && t.sel < TP.SPOTS)) ? t.sel : 0;
    t.day = isFinite(+t.day) ? Math.floor(+t.day) : -1;
    t.used = isFinite(+t.used) ? S.clamp(Math.floor(+t.used), 0, 99) : 0;
    return t;
  }
  const T = () => { const ik = K(); return ik ? tpState(ik) : null; };
  const ensure0 = IK.ensure;
  IK.ensure = function (st) { const ik = ensure0.apply(this, arguments); tpState(ik); return ik; };
  IK.tpState = T;

  // 元の世界での「今日の残り回数」（日が変わったら戻る）
  function homeLeft(st) {
    const t = T(); if (!t) return 0;
    if (t.day !== st.day) { t.day = st.day; t.used = 0; }
    return Math.max(0, TP.DAILY - t.used);
  }

  // ================= 場所の名前・安全な場所の判定 =================
  function nameAt(x, z) {
    const c = [['広場', W.PLAZA.x, W.PLAZA.z, 24], ['天界への階段', W.STAIRS.x, W.STAIRS.z, 20], ['東の丘', W.HILL.x, W.HILL.z, W.HILL.r], ['的の岩', W.TARGET.x, W.TARGET.z, 30]];
    if (W.guild) c.push(['ギルド前', W.guild.x, W.guild.z, Math.max(W.guild.w || 10, W.guild.d || 10) / 2 + 14]);
    for (const zn of W.ZONES) c.push([zn.name, zn.x, zn.z, zn.r + 8]);
    let best = null, bd = 1e9;
    for (const [n, cx, cz, r] of c) { const d = Math.hypot(x - cx, z - cz); if (d <= r && d < bd) { bd = d; best = n; } }
    if (best) return best;
    return Math.max(Math.abs(x), Math.abs(z)) <= W.TOWN ? '町の中' : '町の外';
  }
  // その場所に立てるか。ring=true なら、まわり1.6mも物にぶつからない（ランダムテレポートの出口用）
  function freeAt(x, z, ring) {
    const cols = W.cols.town;
    const probe = (px, pz) => {
      const g = W.townGround(px, pz), pos = { x: px, y: g, z: pz };
      const fl = W.collide(pos, 0.6, 1.8, cols, 0.5);
      return Math.abs(pos.x - px) < 1e-6 && Math.abs(pos.z - pz) < 1e-6 && fl <= g + 0.05;   // 押し出されない・物の上に乗らない
    };
    if (!probe(x, z)) return false;
    if (ring) for (let a = 0; a < 8; a++) { const ang = a * Math.PI / 4; if (!probe(x + Math.cos(ang) * 1.6, z + Math.sin(ang) * 1.6)) return false; }
    return true;
  }
  IK.tpFreeAt = freeAt;
  function randomSpot(from) {
    const R = W.BOUND - 25, rng = TP.rng;
    for (let i = 0; i < 500; i++) {
      const x = (rng() * 2 - 1) * R, z = (rng() * 2 - 1) * R;
      if (from && Math.hypot(x - from.x, z - from.z) < TP.RANDOM_MIN_DIST) continue;
      if (Math.hypot(x - W.STAIRS.x, z - W.STAIRS.z) < 16) continue;   // 天界への階段のそばには出ない
      if (!freeAt(x, z, true)) continue;
      return { x, y: W.townGround(x, z), z };
    }
    const sp = IK.spawnPoint('town');   // 見つからないときの保険（まず起きない）
    return { x: sp.x, y: W.townGround(sp.x, sp.z), z: sp.z };
  }
  IK.tpRandomSpot = randomSpot;

  // ================= 移動の演出 =================
  function fadeThen(big, sub, cb) {
    TP.busyUntil = nowMs() + 2600;
    const st0 = S.state;
    IK.whiteFade('<div class="fbig">' + esc(big) + '</div><div class="fsub">' + esc(sub) + '</div>', 900, () => {
      TP.busyUntil = 0;
      if (S.state !== st0) return;   // 途中でタイトルへ戻った
      cb();
    });
  }
  function sparkle(fx, x, y, z) { if (fx) { try { fx.nova('buff', x, y, z, 2.4); fx.impact('wind', x, y + 1, z, 1.4); } catch (e) { /* 演出がなくても移動はする */ } } }

  // ================= 異世界で唱える =================
  const cast0 = IK.cast;
  IK.cast = function (slot) {
    const ik = K();
    if (!ik || !ik.slots || ik.slots[slot] !== SK.id) return cast0.apply(this, arguments);
    return castInWorld();
  };
  function castInWorld() {
    const ik = K(), rt = IK.rt, p = IK.p, t = T();
    if (!ik.skills[SK.id]) return;
    if (rt.area === 'heaven') { ui('msg', 'ルミナ「ちょっと、天界で魔法を撃たないでくれる！？」', 'warn'); snd('deny'); return; }
    if (busy() || IK.transit || rt.deadT > 0) return;
    if (rt.gcd > 0 || rt.chant) return;
    if (rt.cds[SK.id] > 0) { ui('msg', '「' + SK.name + '」はまだ使えない（あと' + Math.ceil(rt.cds[SK.id]) + '秒）'); snd('deny'); return; }
    if (rt.sealT > 0) { ui('msg', '大召喚の反動で魔法が使えない（あと' + Math.ceil(rt.sealT) + '秒）', 'warn'); snd('deny'); return; }
    if (rt.buffs.rage > 0) { ui('msg', '狂化中は魔法が使えない', 'warn'); snd('deny'); return; }
    if (rt.swallow) { ui('msg', '飲み込まれていて、集中できない', 'warn'); snd('deny'); return; }
    const mpc = IK.mpCost(ik, SK);
    if (ik.mp < mpc) { ui('msg', '魔力が足りない（' + mpc + '必要）', 'warn'); snd('deny'); return; }
    const spot = t.sel >= 0 ? t.spots[t.sel] : null;
    const random = !spot;
    const dest = random ? randomSpot(p) : spot;
    const label = random ? 'ランダムテレポート' : (spot.name || '登録した場所');
    ik.mp -= mpc; rt.cds[SK.id] = SK.cd; rt.gcd = S.IK_GCD; delete rt.buffs.hide;
    const fx = IK.mfx && IK.mfx();
    sparkle(fx, p.x, p.y, p.z);
    snd('zap', { vol: 0.5 });
    fadeThen('テレポート', label, () => {
      p.x = dest.x; p.z = dest.z; p.y = Math.max(dest.y || 0, W.townGround(dest.x, dest.z));
      rt.vx = rt.vy = rt.vz = 0; rt.onGround = true; rt.castGlow = 1;
      sparkle(IK.mfx && IK.mfx(), p.x, p.y, p.z);
      snd('discover', { vol: 0.5 });
      ui('msg', random ? 'ランダムテレポート！ ' + nameAt(p.x, p.z) + 'のあたりに出た' : '「' + label + '」へテレポートした', 'good');
    });
  }

  // ================= 行き先の登録・選択（冒険者カード・［G］） =================
  function selLabel(t) { return t.sel >= 0 && t.spots[t.sel] ? t.spots[t.sel].name || '登録した場所' : 'ランダム'; }
  function tpAction(act, i) {
    const t = T(), rt = IK.rt, p = IK.p;
    if (act === 'ik-tpsel') {
      if (i === -1 || (i >= 0 && i < TP.SPOTS)) { t.sel = i; ui('msg', 'テレポートの行き先: ' + selLabel(t)); snd('click'); }
    } else if (act === 'ik-tpset') {
      if (!(i >= 0 && i < TP.SPOTS)) return;
      if (rt.area !== 'town') { ui('msg', '行き先を登録できるのは、町と町のまわりだけだ', 'warn'); snd('deny'); return; }
      if (!freeAt(p.x, p.z, false)) { ui('msg', 'ここには登録できない（物の上や中）', 'warn'); snd('deny'); return; }
      const name = nameAt(p.x, p.z);
      t.spots[i] = { x: +p.x.toFixed(2), y: +W.townGround(p.x, p.z).toFixed(2), z: +p.z.toFixed(2), name };
      t.sel = i;
      ui('msg', '「' + name + '」を行き先' + (i + 1) + 'に登録した', 'good'); snd('upgrade');
    } else if (act === 'ik-tpdel') {
      if (!(i >= 0 && i < TP.SPOTS) || !t.spots[i]) return;
      ui('msg', '行き先' + (i + 1) + '（' + t.spots[i].name + '）を消した'); t.spots[i] = null; snd('click');
    }
  }
  const action0 = IK.action;
  IK.action = function (act, arg) {
    if (act === 'ik-tpsel' || act === 'ik-tpset' || act === 'ik-tpdel') { tpAction(act, +arg); if (S.ui.panel && S.ui.renderPanel) S.ui.renderPanel(); return; }
    return action0.apply(this, arguments);
  };
  // ［G］で、登録した行き先とランダムを順に切り替える
  const update0 = IK.update;
  IK.update = function (dt) {
    const ik = K();
    if (ik && ik.skills && ik.skills[SK.id] && hit('KeyG') && IK.rt.deadT <= 0) {
      const t = T(), order = [];
      for (let i = 0; i < TP.SPOTS; i++) if (t.spots[i]) order.push(i);
      order.push(-1);
      t.sel = order[(order.indexOf(t.sel) + 1) % order.length];
      ui('msg', 'テレポートの行き先: ' + selLabel(t)); snd('click');
    }
    return update0.apply(this, arguments);
  };
  function panelSection() {
    const ik = K(); if (!ik || !ik.skills[SK.id]) return '';
    const t = T();
    let h = '<div class="sub">テレポートの行き先</div><p class="dim small">好きな場所に立って［ここを登録］。魔法を使うと、選んだ行き先へ飛ぶ。ランダムは、町のまわりのどこかに出る（物の中には出ない）。［G］でも切り替えられる。</p>';
    for (let i = 0; i < TP.SPOTS; i++) {
      const s = t.spots[i], on = t.sel === i;
      h += '<div class="poi"><b>' + (i + 1) + '. ' + (s ? esc(s.name || '登録した場所') : '（空き）') + '</b>' + (s ? '<span class="dim small">　(' + Math.round(s.x) + ', ' + Math.round(s.z) + ')</span>' : '<span class="dim small">　選ぶとランダム</span>') + (on ? '<span class="good small">　← 選択中</span>' : '') +
        '<div class="rowbtns"><button' + (on ? ' disabled' : '') + ' data-act="ik-tpsel" data-arg="' + i + '">選ぶ</button><button class="ghost" data-act="ik-tpset" data-arg="' + i + '">ここを登録</button>' + (s ? '<button class="ghost" data-act="ik-tpdel" data-arg="' + i + '">消す</button>' : '') + '</div></div>';
    }
    h += '<div class="poi"><b>ランダム</b><span class="dim small">　どこに出るか分からない</span>' + (t.sel === -1 ? '<span class="good small">　← 選択中</span>' : '') + '<div class="rowbtns"><button' + (t.sel === -1 ? ' disabled' : '') + ' data-act="ik-tpsel" data-arg="-1">選ぶ</button></div></div>';
    return h;
  }
  const panelHTML0 = IK.panelHTML;
  IK.panelHTML = function (n) {
    const h = panelHTML0.apply(this, arguments);
    return n === 'ik-card' ? h + panelSection() : h;
  };

  // ================= 元の世界で使う（行き先は飛行艇だけ） =================
  const homeSpells0 = IK.homeSpells;
  IK.homeSpells = function (st) {
    const hs = homeSpells0.apply(this, arguments);
    const ik = st && st.isekai;
    if (ik && ik.skills && ik.skills[SK.id]) hs.push(SK.id);
    return hs;
  };
  IK.homeSpellKind = st => (st && st.isekai && st.isekai.homeSel === SK.id) ? '魔法' : '初級魔法';
  IK.homeSpellExtra = function (st) {
    return (st && st.isekai && st.isekai.homeSel === SK.id) ? '（船へ・今日あと' + homeLeft(st) + '回）' : '';
  };
  IK.homeFuelCost = dist => Math.round(S.clamp(TP.FUEL_MIN + dist * TP.FUEL_PER_M, TP.FUEL_MIN, TP.FUEL_MAX));
  const mainCast0 = IK.mainCast;
  IK.mainCast = function () {
    const st = S.state;
    if (st && IK.homeSpells(st).length) { IK.homeSpellName(st); if (st.isekai.homeSel === SK.id) return mainTeleport(); }
    return mainCast0.apply(this, arguments);
  };
  function mainTeleport() {
    const st = S.state, p = st.player, sh = st.ship, Gm = S.game, grt = Gm.rt, mrt = IK.mrt;
    if (mrt.cd > 0 || busy() || p.mode !== 'foot') return;
    const deny = (msg) => { ui('msg', msg, 'warn'); snd('deny'); mrt.cd = 0.5; };
    const dist = Math.hypot(sh.x - p.x, sh.z - p.z);
    if (!sh.landed || dist < 25) { deny('飛行艇はすぐそこだ。歩いて戻れる'); return; }
    if (homeLeft(st) <= 0) { deny('今日はもう' + TP.DAILY + '回使った。日が変わるとまた使える'); return; }
    const cost = IK.homeFuelCost(dist);
    if (sh.fuel < cost) { deny('飛行艇の燃料が足りない（' + cost + 'L必要・いま' + Math.floor(sh.fuel) + 'L）'); return; }
    if (p.stamina < TP.HOME_STAMINA) { deny('息が切れていて、集中できない'); return; }
    const t = T();
    t.used++; sh.fuel = Math.max(0, sh.fuel - cost); p.stamina -= TP.HOME_STAMINA; grt.staminaDelay = 1.2; mrt.cd = 1.0;
    const fx = IK.homeFx && IK.homeFx();
    sparkle(fx, p.x, p.y, p.z);
    snd('zap', { vol: 0.5 });
    fadeThen('テレポート', '飛行艇へ', () => {
      const w = S.shipLocalToWorld(sh, S.SHIP.boardSpot[0], S.SHIP.deckTop, S.SHIP.boardSpot[2]);
      p.x = w.x; p.y = w.y + 0.05; p.z = w.z; grt.vx = grt.vz = grt.vy = 0;
      sparkle(IK.homeFx && IK.homeFx(), p.x, p.y, p.z);
      snd('discover', { vol: 0.5 });
      ui('msg', 'ふっと景色が切り替わった。飛行艇の甲板だ（燃料 -' + cost + 'L・今日あと' + homeLeft(st) + '回）', 'good');
    });
  }
})(SKY);

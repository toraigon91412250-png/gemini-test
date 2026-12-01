/* ==== 84_isekai_konosuba_pack.js ====
 * 『このすば』ソロ4大拡張パック：
 *  1) 雪原ステージ（snowfield）: 吹雪・雪精3体討伐で「冬将軍」降臨・［K］キー土下座で見逃し・報酬「氷結刀・吹雪丸」
 *  2) 温泉郷ステージ（onsen）: 湯気＆露天風呂（高速回復＋湯上がりバフ）・しつこい怪しい信者NPC・猛毒スライム幹部ハンス
 *  3) 呪われたお化け屋敷（mansion）: 幽霊・動く鎧・呪いの人形ボス討伐で浄化→「マイホーム拠点」（無料宿泊＆ボストロフィー展示）
 *  4) カズマ流ソロ小細工スキル4種: 真スティール／フリーズ（水濡れ氷結コンボ）／おとり人形／地雷トラップ
 */
(function (S) {
  const { D, IK, K, W, damageEnemy, eye, rand, snd, ui, vdir } = S._ikm;
  if (!D || !IK || !W) return;

  const EX = IK.ex = IK.ex || {};

  // ================= 1. データ定義（武器・スキル・敵/ボス・ステージ・クエスト） =================
  D.WEAPONS.frostblade = {
    name: '氷結刀・吹雪丸', dmg: 52, cd: 0.38, range: 3.3, price: 2100, kind: 'blade',
    critBonus: 0.22, frost: true, slashCol: 0x78f4ff,
    desc: '冬将軍の愛刀。極寒の斬撃が敵を凍えさせ、スロウ＋氷結追加ダメージを与える'
  };
  if (D.SHOP_WEAPONS.indexOf('frostblade') < 0) D.SHOP_WEAPONS.push('frostblade');

  if (D.SKILL.a_steal) {
    D.SKILL.a_steal.name = 'スティール（盗む）';
    D.SKILL.a_steal.cat = 'thief';
    D.SKILL.a_steal.kind = 'ex_steal';
    D.SKILL.a_steal.mp = 8;
    D.SKILL.a_steal.cd = 3.5;
    D.SKILL.a_steal.desc = '目の前の敵から金品や回復薬を盗み取り、攻撃力を大幅に下げて怯ませる。たまに謎の白い布切れが釣れる。';
  }
  const KAZUMA_SKILLS = [
    {
      id: 'm_freeze_combo', name: 'フリーズ', cat: 'magic', tier: '中級', kind: 'ex_freeze',
      mp: 14, cd: 2.5, cost: 2, elem: 'water', power: 44,
      desc: '敵を氷漬けにする冷気魔法。水魔法で濡れた敵に当てると【氷結コンボ】で2.5倍ダメージ＆3秒完全凍結！'
    },
    {
      id: 's_decoy', name: 'おとり人形', cat: 'thief', tier: '小細工', kind: 'ex_decoy',
      mp: 12, cd: 7.0, cost: 2, elem: 'wind', power: 55,
      desc: '自分の身代わり人形を設置し、周囲の敵のターゲットをすべて引きつけたあと自爆する。ソロの切り札。'
    },
    {
      id: 's_mine', name: '魔力地雷', cat: 'thief', tier: '小細工', kind: 'ex_mine',
      mp: 10, cd: 3.0, cost: 2, elem: 'fire', power: 82,
      desc: '足元に光る魔力地雷を仕掛ける（最大5個）。踏んだ敵を大爆発で吹き飛ばす。'
    }
  ];
  for (const sk of KAZUMA_SKILLS) {
    if (!D.SKILL[sk.id]) { D.SKILLS.push(sk); D.SKILL[sk.id] = sk; }
  }

  Object.assign(D.ENEMIES, {
    snow_sprite: {
      name: '雪精', hp: 55, dmg: 8, speed: 6.2, range: 2.0, sight: 24, cd: 2.0, radius: 0.6, height: 1.6, fly: true,
      exp: 36, gold: [25, 45], drops: { ether: [1, 1] }
    },
    boss_winter_shogun: {
      name: '白銀の侍・冬将軍', title: '雪原の支配者 BOSS（［K］で土下座可）', boss: true,
      hp: 1950, dmg: 52, speed: 6.2, range: 4.0, sight: 65, cd: 1.5, radius: 1.4, height: 3.6,
      exp: 900, gold: [1100, 1500], rewardWeapon: 'frostblade', specialCd: 3.8
    },
    toxic_slime: {
      name: '猛毒スライム', hp: 130, dmg: 22, speed: 3.8, range: 2.2, sight: 24, cd: 1.6, radius: 0.95, height: 1.2,
      exp: 52, gold: [35, 55], drops: { potion: [1, 1] }
    },
    boss_hans: {
      name: '猛毒スライム幹部・ヴェノムハンス', title: '温泉郷の魔王軍幹部 BOSS', boss: true,
      hp: 1750, dmg: 40, speed: 4.0, range: 4.5, sight: 50, cd: 2.0, radius: 2.5, height: 4.2,
      exp: 780, gold: [950, 1300], specialCd: 4.2
    },
    ghost: {
      name: '屋敷の怨霊', hp: 95, dmg: 18, speed: 4.8, range: 2.2, sight: 26, cd: 1.6, radius: 0.7, height: 1.9, fly: true, undead: true,
      exp: 44, gold: [28, 44], drops: { ether: [1, 1] }
    },
    living_armor: {
      name: '動く騎士鎧', hp: 195, dmg: 26, speed: 3.8, range: 2.6, sight: 26, cd: 1.8, radius: 0.9, height: 2.4, undead: true,
      exp: 70, gold: [55, 80], drops: { potion: [1, 1] }
    },
    boss_doll: {
      name: '呪いの古城人形・マリオネット', title: 'お化け屋敷の主 BOSS', boss: true, undead: true,
      hp: 1250, dmg: 34, speed: 5.2, range: 3.6, sight: 45, cd: 1.7, radius: 1.3, height: 3.2,
      exp: 520, gold: [650, 900], specialCd: 4.0
    }
  });

  Object.assign(D.EX_STAGES, {
    snowfield: {
      id: 'snowfield', name: '白銀の吹雪雪原', sub: '雪精が舞う極寒の平原。雪精を3体倒すと冬将軍が降臨する',
      weather: '猛吹雪', bound: 130, portalCol: 0xa8f0ff,
      spawn: { x: 0, y: 0, z: 48, yaw: 0 }
    },
    onsen: {
      id: 'onsen', name: '湯けむり温泉郷アルカン', sub: '湯船で全回復＆バフ！ただし怪しい信者と源泉の毒スライムに注意',
      weather: '湯けむり晴れ', bound: 110, portalCol: 0x58e8a8,
      spawn: { x: 0, y: 0, z: 46, yaw: 0 }
    },
    mansion: {
      id: 'mansion', name: '呪われた洋館（マイホーム）', sub: '屋敷の悪霊と主を成仏させれば、自分の豪華マイホーム拠点に！',
      weather: '屋敷の中', bound: 42, portalCol: 0xffc862,
      spawn: { x: 0, y: 0, z: 24, yaw: 0 }
    }
  });

  const NEW_QUESTS = [
    { id: 'q_shogun', name: '【雪原】白銀の冬将軍を討伐せよ', type: 'boss', target: 'boss_winter_shogun', n: 1, reward: 1500, exp: 800, minLv: 1, desc: '雪原で雪精を3体倒すと降臨する冬将軍を撃破（または土下座で生還）せよ！' },
    { id: 'q_hans', name: '【温泉郷】源泉の猛毒スライム幹部討伐', type: 'boss', target: 'boss_hans', n: 1, reward: 1400, exp: 750, minLv: 1, desc: '温泉郷アルカンの源泉を汚す猛毒スライム幹部ヴェノムハンスを倒せ！' },
    { id: 'q_mansion', name: '【屋敷浄化】呪われた洋館をマイホームに！', type: 'boss', target: 'boss_doll', n: 1, reward: 1000, exp: 550, minLv: 1, desc: '呪われた洋館の悪霊と主を成仏させ、格安マイホームを手に入れよう！' }
  ];
  for (const q of NEW_QUESTS) {
    if (!D.QUEST[q.id]) { D.QUESTS.push(q); D.QUEST[q.id] = q; }
  }

  // ================= 2. 地形＆3新ステージ3D構築＋町の第2ポータル群 =================
  const prevGroundAt = W.groundAt;
  W.groundAt = function (x, z) {
    const area = IK.rt && IK.rt.area;
    if (area === 'snowfield') {
      const r = Math.hypot(x, z);
      if (r < 24) return 0.1;
      return Math.sin(x * 0.05) * 1.4 + Math.cos(z * 0.05) * 1.4 + Math.max(0, r - 65) * 0.08;
    }
    if (area === 'onsen') return 0;
    if (area === 'mansion') return 0;
    return prevGroundAt(x, z);
  };

  function makeSign(text, bgCol, borderCol) {
    if (typeof document === 'undefined') return null;
    const cv = document.createElement('canvas');
    cv.width = 420; cv.height = 96;
    const ctx = cv.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = bgCol || 'rgba(12,14,22,0.86)';
    ctx.fillRect(4, 4, 412, 88);
    ctx.strokeStyle = borderCol || '#7cc8ff';
    ctx.lineWidth = 4; ctx.strokeRect(4, 4, 412, 88);
    ctx.fillStyle = '#fff8e8'; ctx.font = 'bold 32px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, 210, 48);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true }));
    sp.scale.set(4.8, 1.1, 1);
    return sp;
  }

  function makePortal(parent, x, y, z, col, label, ry) {
    const g = new THREE.Group();
    g.position.set(x, y, z); if (ry) g.rotation.y = ry;
    const stMat = new THREE.MeshLambertMaterial({ color: 0x3b3f4a, flatShading: true });
    const ringMat = new THREE.MeshPhongMaterial({ color: col, emissive: col, emissiveIntensity: 0.9, shininess: 120, flatShading: true });
    const discMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.5, 0.35, 8), stMat); base.position.y = 0.17; g.add(base);
    for (const sx of [-1.7, 1.7]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.52, 4.3, 0.52), stMat); p.position.set(sx, 2.3, 0); g.add(p);
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), ringMat); c.position.set(sx, 4.7, 0); g.add(c);
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.48, 0.6), stMat); top.position.set(0, 4.45, 0); g.add(top);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.08, 8, 22), ringMat); ring.position.set(0, 2.3, 0); g.add(ring);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.32, 18), discMat); disc.position.set(0, 2.3, 0); g.add(disc);
    const sign = makeSign(label, 'rgba(12,14,22,0.88)', '#' + col.toString(16).padStart(6, '0'));
    if (sign) { sign.position.set(0, 5.6, 0); g.add(sign); }
    parent.add(g);
    EX.anims.push({ kind: 'portal', ring, disc, t0: rand() * 6 });
    return g;
  }

  let packBuilt = false;
  let trophyGroup = null;
  let mansionDarkLights = [];
  let snowPts = null, steamPts = null;

  function buildSnowfield() {
    const g = new THREE.Group(); g.visible = false;
    const snowMat = new THREE.MeshLambertMaterial({ color: 0xeaf4ff, flatShading: true });
    const iceMat = new THREE.MeshPhongMaterial({ color: 0x8ce8ff, emissive: 0x1a78b0, emissiveIntensity: 0.4, shininess: 140, flatShading: true });
    const pineMat = new THREE.MeshLambertMaterial({ color: 0x2a4e46, flatShading: true });
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x4c3626, flatShading: true });

    const ground = new THREE.Mesh(new THREE.CylinderGeometry(140, 150, 4, 24), snowMat);
    ground.position.y = -2.0; g.add(ground);

    // 凍りついた中央の氷結リング
    const rink = new THREE.Mesh(new THREE.CircleGeometry(22, 24), iceMat);
    rink.rotation.x = -Math.PI / 2; rink.position.y = 0.14; g.add(rink);

    // 雪化粧の針葉樹＆巨大氷柱
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      const rad = 32 + (i % 4) * 20;
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      if (Math.abs(x) < 10 && z > 20) continue;
      if (i % 3 === 0) {
        const h = 7 + (i % 4) * 3.5;
        const ic = new THREE.Mesh(new THREE.ConeGeometry(1.6 + (i % 2), h, 5), iceMat);
        ic.position.set(x, h / 2, z); g.add(ic);
      } else {
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 3.2, 6), trunkMat);
        tr.position.set(x, 1.6, z); g.add(tr);
        const lv1 = new THREE.Mesh(new THREE.ConeGeometry(2.6, 5.2, 6), pineMat);
        lv1.position.set(x, 5.0, z); g.add(lv1);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(1.8, 3.0, 6), snowMat);
        cap.position.set(x, 6.8, z); g.add(cap);
      }
    }

    // 吹雪パーティクル
    const cnt = 380, pos = new Float32Array(cnt * 3);
    for (let i = 0; i < cnt; i++) {
      pos[i * 3] = (rand() - 0.5) * 140;
      pos[i * 3 + 1] = rand() * 32;
      pos[i * 3 + 2] = (rand() - 0.5) * 140;
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    snowPts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.55, transparent: true, opacity: 0.85 }));
    g.add(snowPts);

    makePortal(g, 0, 0, 56, 0x70e890, '駆け出しの町へ戻る', 0);
    IK.scene.add(g);
    EX.stages.snowfield = g;
  }

  function buildOnsen() {
    const g = new THREE.Group(); g.visible = false;
    const stone = new THREE.MeshLambertMaterial({ color: 0x7a7672, flatShading: true });
    const wood = new THREE.MeshLambertMaterial({ color: 0x6a4428, flatShading: true });
    const roof = new THREE.MeshLambertMaterial({ color: 0x2e3b52, flatShading: true });
    const hotWater = new THREE.MeshPhongMaterial({ color: 0x62e2e8, emissive: 0x1a8898, emissiveIntensity: 0.45, shininess: 120, flatShading: true });
    const poisonWater = new THREE.MeshPhongMaterial({ color: 0x8028b8, emissive: 0x5c1490, emissiveIntensity: 0.7, flatShading: true });
    const redMat = new THREE.MeshLambertMaterial({ color: 0xc83228, flatShading: true });

    const ground = new THREE.Mesh(new THREE.CylinderGeometry(115, 125, 4, 24), stone);
    ground.position.y = -2.0; g.add(ground);

    // 回復の巨大露天風呂（広場東側 x: 18, z: 6）
    const bathRim = new THREE.Mesh(new THREE.TorusGeometry(11.5, 1.1, 8, 24), stone);
    bathRim.rotation.x = Math.PI / 2; bathRim.position.set(18, 0.5, 6); g.add(bathRim);
    const bath = new THREE.Mesh(new THREE.CircleGeometry(11.2, 24), hotWater);
    bath.rotation.x = -Math.PI / 2; bath.position.set(18, 0.32, 6); g.add(bath);
    const bSign = makeSign('♨ 回復の露天風呂（入ると全回復＋攻撃バフ）', 'rgba(10,36,44,0.88)', '#62f0e8');
    if (bSign) { bSign.position.set(18, 4.2, 6); g.add(bSign); }

    // 汚染された源泉エリア（北側 x: 0, z: -32：猛毒スライム幹部ハンスの居場所）
    const pPool = new THREE.Mesh(new THREE.CircleGeometry(16, 24), poisonWater);
    pPool.rotation.x = -Math.PI / 2; pPool.position.set(0, 0.12, -32); g.add(pPool);
    const pSign = makeSign('☣ 汚染された源泉（ボス：ヴェノムハンス）', 'rgba(34,10,44,0.88)', '#d058ff');
    if (pSign) { pSign.position.set(0, 5.5, -32); g.add(pSign); }

    // 温泉街の和風旅館＆赤い鳥居アーチ
    for (const [hx, hz, ry] of [[-24, 16, 0.3], [-24, -6, 0.1], [34, -14, -0.4]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(11, 6.5, 9), wood); b.position.set(hx, 3.25, hz); b.rotation.y = ry; g.add(b);
      const rf = new THREE.Mesh(new THREE.ConeGeometry(8.8, 3.6, 4), roof); rf.position.set(hx, 8.2, hz); rf.rotation.y = ry + Math.PI / 4; g.add(rf);
    }
    // 鳥居
    for (const sx of [-4.2, 4.2]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 7.2, 8), redMat); p.position.set(sx, 3.6, 26); g.add(p);
    }
    const bar1 = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.65, 0.8), redMat); bar1.position.set(0, 7.2, 26); g.add(bar1);
    const bar2 = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.45, 0.6), redMat); bar2.position.set(0, 5.9, 26); g.add(bar2);

    // しつこい怪しい信者NPC（3Dモデル＋看板）
    const cult = new THREE.Group();
    cult.position.set(-8, 0, 18);
    const robe = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.5, 8), new THREE.MeshLambertMaterial({ color: 0x3b88e8, flatShading: true }));
    robe.position.y = 0.75; cult.add(robe);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), new THREE.MeshLambertMaterial({ color: 0xf4d4b4, flatShading: true }));
    head.position.y = 1.72; cult.add(head);
    const cSign = makeSign('怪しい信者「入信しませんか！［E］」', 'rgba(16,28,54,0.9)', '#78c8ff');
    if (cSign) { cSign.position.set(0, 2.75, 0); cSign.scale.set(3.8, 0.9, 1); cult.add(cSign); }
    g.add(cult);

    // 湯気パーティクル
    const cnt = 220, pos = new Float32Array(cnt * 3);
    for (let i = 0; i < cnt; i++) {
      pos[i * 3] = 18 + (rand() - 0.5) * 24;
      pos[i * 3 + 1] = rand() * 14;
      pos[i * 3 + 2] = 6 + (rand() - 0.5) * 24;
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    steamPts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xe8fbff, size: 1.4, transparent: true, opacity: 0.42 }));
    g.add(steamPts);

    makePortal(g, 0, 0, 54, 0x70e890, '駆け出しの町へ戻る', 0);
    IK.scene.add(g);
    EX.stages.onsen = g;
  }

  function buildMansion() {
    const g = new THREE.Group(); g.visible = false;
    const floorMat = new THREE.MeshLambertMaterial({ color: 0x3a2a24, flatShading: true });
    const wallMat = new THREE.MeshLambertMaterial({ color: 0x4c4246, flatShading: true });
    const carpetMat = new THREE.MeshLambertMaterial({ color: 0x8a1e28, flatShading: true });
    const goldMat = new THREE.MeshPhongMaterial({ color: 0xe6be54, emissive: 0x443008, emissiveIntensity: 0.4, shininess: 110, flatShading: true });

    // 洋館の大広間（幅50 x 奥行60）
    const floor = new THREE.Mesh(new THREE.BoxGeometry(56, 1, 64), floorMat); floor.position.y = -0.5; g.add(floor);
    const carpet = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.08, 48), carpetMat); carpet.position.set(0, 0.04, 0); g.add(carpet);
    // 4面の壁＋天井
    const wallN = new THREE.Mesh(new THREE.BoxGeometry(56, 16, 1.5), wallMat); wallN.position.set(0, 8, -31); g.add(wallN);
    const wallS = new THREE.Mesh(new THREE.BoxGeometry(56, 16, 1.5), wallMat); wallS.position.set(0, 8, 31); g.add(wallS);
    const wallW = new THREE.Mesh(new THREE.BoxGeometry(1.5, 16, 64), wallMat); wallW.position.set(-27.5, 8, 0); g.add(wallW);
    const wallE = new THREE.Mesh(new THREE.BoxGeometry(1.5, 16, 64), wallMat); wallE.position.set(27.5, 8, 0); g.add(wallE);
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(56, 1, 64), new THREE.MeshLambertMaterial({ color: 0x262024 })); ceil.position.y = 16; g.add(ceil);

    // 豪華なシャンデリア
    const chand = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.22, 8, 20), goldMat);
    chand.rotation.x = Math.PI / 2; chand.position.set(0, 12.2, 0); g.add(chand);
    const cLight = new THREE.PointLight(0xffdca0, 1.4, 55);
    cLight.position.set(0, 11.5, 0); g.add(cLight);
    mansionDarkLights.push(cLight);

    // 北側の豪華ベッド＆暖炉（浄化後に無料宿泊＆回復！）
    const bed = new THREE.Mesh(new THREE.BoxGeometry(5.5, 1.4, 7.0), carpetMat); bed.position.set(-16, 0.7, -22); g.add(bed);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.5, 1.4), new THREE.MeshLambertMaterial({ color: 0xf4f0e8 })); pillow.position.set(-16, 1.65, -24.5); g.add(pillow);
    const bedSign = makeSign('🛏 マイホームのベッド（［E］無料全回復＆朝へ）', 'rgba(32,20,16,0.88)', '#ffd470');
    if (bedSign) { bedSign.position.set(-16, 3.6, -22); g.add(bedSign); }

    // ボストロフィー展示ギャラリー（東側）
    trophyGroup = new THREE.Group();
    trophyGroup.position.set(16, 0, -10);
    const tSign = makeSign('🏆 討伐ボストロフィー展示室', 'rgba(26,20,10,0.9)', '#ffe066');
    if (tSign) { tSign.position.set(0, 4.4, 0); trophyGroup.add(tSign); }
    g.add(trophyGroup);

    makePortal(g, 0, 0, 28, 0x70e890, '駆け出しの町へ戻る', 0);
    IK.scene.add(g);
    EX.stages.mansion = g;
  }

  function refreshMansionTrophies() {
    if (!trophyGroup || !S.state || !S.state.isekai) return;
    // 既存トロフィーメッシュをクリア（看板だけ残す）
    for (let i = trophyGroup.children.length - 1; i >= 0; i--) {
      if (trophyGroup.children[i].userData && trophyGroup.children[i].userData.isTrophy) {
        trophyGroup.remove(trophyGroup.children[i]);
      }
    }
    const kills = S.state.isekai.kills || {};
    const BOSS_LIST = [
      ['boss_guardian', 0x62dcff],
      ['boss_dragon', 0xff5220],
      ['boss_demon', 0xb858ff],
      ['boss_dullahan', 0x9a3aff],
      ['boss_destroyer', 0x52f2ff],
      ['boss_winter_shogun', 0xa8f0ff],
      ['boss_hans', 0x90ff62],
      ['boss_doll', 0xffd060]
    ];
    const goldMat = new THREE.MeshPhongMaterial({ color: 0xf2c850, emissive: 0x4a3208, emissiveIntensity: 0.4, shininess: 130, flatShading: true });
    BOSS_LIST.forEach(([bid, col], idx) => {
      const won = (kills[bid] || 0) > 0;
      const z = (idx - 3.5) * 3.8;
      const ped = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.4, 1.8), new THREE.MeshLambertMaterial({ color: won ? 0x605444 : 0x2b282c, flatShading: true }));
      ped.position.set(0, 0.7, z); ped.userData.isTrophy = true; trophyGroup.add(ped);
      if (won) {
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), new THREE.MeshPhongMaterial({ color: col, emissive: col, emissiveIntensity: 0.9, shininess: 140, flatShading: true }));
        orb.position.set(0, 2.35, z); orb.userData.isTrophy = true; trophyGroup.add(orb);
        const crown = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.1, 6, 12), goldMat);
        crown.rotation.x = Math.PI / 2; crown.position.set(0, 1.5, z); crown.userData.isTrophy = true; trophyGroup.add(crown);
      }
    });
  }

  const prevEnsureBuilt = EX.ensureBuilt;
  EX.ensureBuilt = function () {
    if (prevEnsureBuilt) prevEnsureBuilt();
    if (packBuilt || !IK.scene) return;
    packBuilt = true;
    if (W.cols) { W.cols.snowfield = W.cols.snowfield || []; W.cols.onsen = W.cols.onsen || []; W.cols.mansion = W.cols.mansion || []; }
    // 町の広場に第2ポータル群を追加（少し南側の左右＋東）
    if (IK.town) {
      makePortal(IK.town, -22, 0, -4, 0xa8f0ff, '白銀の吹雪雪原', 0.65);
      makePortal(IK.town, 22, 0, -4, 0x58e8a8, '湯けむり温泉郷', -0.65);
      makePortal(IK.town, -22, 0, 10, 0xffc862, '呪われた洋館（マイホーム）', 1.15);
    }
    buildSnowfield();
    buildOnsen();
    buildMansion();
  };

  // ================= 3. ステージ配置・環境光・インタラクト =================
  let snowSpriteKills = 0;
  const prevPopulate = EX.populateStage;
  EX.populateStage = function (area) {
    if (prevPopulate) prevPopulate(area);
    const ik = K();
    if (area === 'snowfield') {
      snowSpriteKills = 0;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        IK.spawnEnemy('snow_sprite', Math.cos(a) * 18, Math.sin(a) * 18 - 6, 'snowfield');
      }
      ui('tip', '雪原に舞う「雪精」を3体倒すと、最強の侍ボス【冬将軍】が降臨します！（ピンチ時は［K］で土下座）');
    } else if (area === 'onsen') {
      IK.spawnEnemy('toxic_slime', -12, -16, 'onsen');
      IK.spawnEnemy('toxic_slime', 12, -16, 'onsen');
      IK.spawnEnemy('toxic_slime', 0, -20, 'onsen');
      IK.spawnEnemy('boss_hans', 0, -32, 'onsen_boss');
    } else if (area === 'mansion') {
      refreshMansionTrophies();
      if (!ik.flags.mansionCleared) {
        IK.spawnEnemy('ghost', -10, -4, 'mansion');
        IK.spawnEnemy('ghost', 10, -4, 'mansion');
        IK.spawnEnemy('living_armor', -8, -14, 'mansion');
        IK.spawnEnemy('living_armor', 8, -14, 'mansion');
        IK.spawnEnemy('boss_doll', 0, -18, 'mansion_boss');
        ui('tip', '屋敷の悪霊とボス人形を倒して成仏させると、この洋館が「マイホーム拠点」になります！');
      } else {
        ui('msg', 'おかえりなさい！ マイホーム拠点（ベッドで無料全回復・ボストロフィー展示中）', 'good');
      }
    }
  };

  const prevEnv = IK.updateEnv;
  IK.updateEnv = function () {
    const rt = IK.rt, sc = IK.scene;
    if (!sc || !rt) return prevEnv();
    if (rt.area === 'snowfield') {
      sc.background.setRGB(0.76, 0.86, 0.96);
      sc.fog.color.setRGB(0.80, 0.89, 0.98);
      sc.fog.near = 25; sc.fog.far = 170;
      IK.hemi.intensity = 0.92; IK.sun.intensity = 0.72;
      return;
    }
    if (rt.area === 'onsen') {
      sc.background.setRGB(0.68, 0.85, 0.95);
      sc.fog.color.setRGB(0.82, 0.92, 0.96);
      sc.fog.near = 45; sc.fog.far = 230;
      IK.hemi.intensity = 0.88; IK.sun.intensity = 0.82;
      return;
    }
    if (rt.area === 'mansion') {
      const clean = !!(S.state && S.state.isekai && S.state.isekai.flags && S.state.isekai.flags.mansionCleared);
      if (clean) {
        sc.background.setRGB(0.24, 0.18, 0.14); sc.fog.color.setRGB(0.24, 0.18, 0.14);
        IK.hemi.intensity = 0.85; IK.sun.intensity = 0.55;
      } else {
        sc.background.setRGB(0.06, 0.04, 0.10); sc.fog.color.setRGB(0.08, 0.05, 0.14);
        IK.hemi.intensity = 0.42; IK.sun.intensity = 0.22;
      }
      sc.fog.near = 18; sc.fog.far = 95;
      return;
    }
    return prevEnv();
  };

  const prevCheckInteract = EX.checkInteract;
  EX.checkInteract = function () {
    const rt = IK.rt, p = IK.p;
    if (rt && p) {
      const spots = [];
      if (rt.area === 'town') {
        spots.push({ x: -22, z: -4, label: '白銀の吹雪雪原へ転移', act: () => EX.goStage('snowfield') });
        spots.push({ x: 22, z: -4, label: '湯けむり温泉郷へ転移', act: () => EX.goStage('onsen') });
        spots.push({ x: -22, z: 10, label: '呪われた洋館（マイホーム）へ転移', act: () => EX.goStage('mansion') });
      } else if (rt.area === 'snowfield') {
        spots.push({ x: 0, z: 56, label: '駆け出しの町へ戻る', act: () => EX.goStage('town') });
      } else if (rt.area === 'onsen') {
        spots.push({ x: 0, z: 54, label: '駆け出しの町へ戻る', act: () => EX.goStage('town') });
        spots.push({ x: -8, z: 18, label: '怪しい信者と話す', act: talkCultist });
      } else if (rt.area === 'mansion') {
        spots.push({ x: 0, z: 28, label: '駆け出しの町へ戻る', act: () => EX.goStage('town') });
        if (K().flags.mansionCleared) {
          spots.push({ x: -16, z: -22, label: 'マイホームのベッドで休む（無料全回復）', act: restAtHome });
        }
      }
      for (const s of spots) {
        if (Math.hypot(s.x - p.x, s.z - p.z) < 5.5) return s;
      }
    }
    return prevCheckInteract ? prevCheckInteract() : null;
  };

  function talkCultist() {
    const ik = K();
    const lines = [
      '「おお旅の方！ 今なら入信するだけで特製石鹸（食べられます）をプレゼント！ ほら、ここにサインを！」',
      '「えっ、いらない？ そんなこと言わずに！ さあ、入信届に名前を書いてくださいよぉ！！」'
    ];
    IK.say('怪しい信者', lines, [
      ['全力で断って逃げる（スタミナ回復）', () => { IK.p.stamina = S.STAMINA_MAX || 150; ui('msg', 'しつこい勧誘を全力ダッシュで振り切った！', 'good'); }],
      ['仕方なく石鹸を10Gで買う', () => {
        if (ik.gold >= 10) { ik.gold -= 10; ik.items.potion = (ik.items.potion || 0) + 1; ui('msg', '謎の石鹸（なぜか回復ポーション相当）を手に入れた！', 'warn'); }
        else ui('msg', '「お金がないなら結構です（真顔）」', 'warn');
      }],
      ['やめる', null, true]
    ]);
  }

  function restAtHome() {
    const ik = K(), st = S.state;
    ik.hp = IK.maxHp(ik); ik.mp = IK.maxMp(ik);
    IK.p.stamina = S.STAMINA_MAX || 150;
    st.day++; st.hour = 7.0;
    snd('upgrade');
    ui('banner', 'マイホームでぐっすり眠った', 'HP・MP・スタミナ全回復！ 無料って最高だ！', false, st.day + '日目の朝');
    IK.save();
  }

  // ================= 4. 新敵＆ボス6種の3Dモデル =================
  const prevMakeEnemy = IK.makeEnemyModel;
  IK.makeEnemyModel = function (type) {
    const M = (c, o) => new THREE.MeshPhongMaterial(Object.assign({ color: c, flatShading: true }, o || {}));
    const mk = () => { const g = new THREE.Group(); g.userData.legs = []; return g; };
    const add = (g, geo, mat, x, y, z, rx, ry, rz, name) => {
      const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0);
      if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
      if (name) m.name = name; g.add(m); return m;
    };

    if (type === 'snow_sprite') {
      const g = mk();
      add(g, new THREE.SphereGeometry(0.42, 8, 8), M(0xffffff, { emissive: 0x90e8ff, emissiveIntensity: 0.7 }), 0, 0, 0);
      add(g, new THREE.OctahedronGeometry(0.22, 0), M(0x70e8ff, { emissive: 0x38c8ff, emissiveIntensity: 1.0 }), 0, 0.55, 0);
      return g;
    }
    if (type === 'boss_winter_shogun') {
      const g = mk();
      const armor = M(0xd8ecff, { shininess: 130 }), blue = M(0x1f3a6e), gold = M(0xf0c858), ice = M(0x78f4ff, { emissive: 0x28c8ff, emissiveIntensity: 1.1 });
      add(g, new THREE.BoxGeometry(1.4, 1.5, 0.85), armor, 0, 1.9, 0);
      add(g, new THREE.BoxGeometry(1.9, 0.45, 0.95), blue, 0, 2.65, 0);
      add(g, new THREE.BoxGeometry(0.75, 0.75, 0.75), armor, 0, 3.25, 0);
      // 侍の三日月前立て兜
      add(g, new THREE.TorusGeometry(0.65, 0.08, 6, 12, Math.PI), gold, 0, 3.65, 0.4, 0, 0, Math.PI);
      // 長大な氷結日本刀
      add(g, new THREE.BoxGeometry(0.14, 3.1, 0.07), ice, 1.15, 2.2, 0.85, 0.55, 0, 0);
      for (const sx of [-0.42, 0.42]) g.userData.legs.push(add(g, new THREE.BoxGeometry(0.44, 1.15, 0.48), blue, sx, 0.58, 0));
      return g;
    }
    if (type === 'toxic_slime' || type === 'boss_hans') {
      const g = mk(), big = type === 'boss_hans', sc = big ? 2.6 : 1.0;
      const body = add(g, new THREE.DodecahedronGeometry(0.85 * sc, 1), M(0x8830c8, { emissive: 0x481078, emissiveIntensity: 0.75 }), 0, 0.75 * sc, 0);
      body.scale.set(1.2, 0.9, 1.2);
      const eyeM = M(0xa0ff40, { emissive: 0x80ff20, emissiveIntensity: 1.2 });
      add(g, new THREE.SphereGeometry(0.15 * sc, 6, 6), eyeM, -0.32 * sc, 1.0 * sc, 0.72 * sc);
      add(g, new THREE.SphereGeometry(0.15 * sc, 6, 6), eyeM, 0.32 * sc, 1.0 * sc, 0.72 * sc);
      if (big) add(g, new THREE.TorusGeometry(2.8, 0.14, 6, 20), eyeM, 0, 0.15, 0, Math.PI / 2, 0, 0, 'HansAura');
      return g;
    }
    if (type === 'ghost') {
      const g = mk();
      add(g, new THREE.ConeGeometry(0.6, 1.6, 8), M(0xd8e4ff, { emissive: 0x6088ff, emissiveIntensity: 0.65, transparent: true, opacity: 0.78 }), 0, 0, 0);
      add(g, new THREE.SphereGeometry(0.38, 8, 8), M(0xffffff, { emissive: 0x88b0ff, emissiveIntensity: 0.8 }), 0, 0.95, 0);
      return g;
    }
    if (type === 'living_armor') {
      const g = mk(), st = M(0x666c7a, { shininess: 110 }), eyeM = M(0xff3850, { emissive: 0xff1030, emissiveIntensity: 1.2 });
      add(g, new THREE.BoxGeometry(1.0, 1.25, 0.65), st, 0, 1.45, 0);
      add(g, new THREE.BoxGeometry(0.6, 0.65, 0.6), st, 0, 2.35, 0);
      add(g, new THREE.BoxGeometry(0.4, 0.1, 0.1), eyeM, 0, 2.4, 0.32);
      add(g, new THREE.BoxGeometry(0.14, 1.8, 0.08), st, 0.8, 1.6, 0.5, 0.4, 0, 0);
      for (const sx of [-0.3, 0.3]) g.userData.legs.push(add(g, new THREE.BoxGeometry(0.32, 0.85, 0.34), st, sx, 0.42, 0));
      return g;
    }
    if (type === 'boss_doll') {
      const g = mk(), dress = M(0x7c1c38), porc = M(0xf8eee4), glow = M(0xff4280, { emissive: 0xff1060, emissiveIntensity: 1.2 });
      add(g, new THREE.ConeGeometry(1.3, 2.2, 8), dress, 0, 1.1, 0);
      add(g, new THREE.SphereGeometry(0.62, 10, 10), porc, 0, 2.6, 0);
      add(g, new THREE.SphereGeometry(0.12, 6, 6), glow, -0.22, 2.65, 0.56);
      add(g, new THREE.SphereGeometry(0.12, 6, 6), glow, 0.22, 2.65, 0.56);
      add(g, new THREE.TorusGeometry(1.6, 0.09, 6, 20), glow, 0, 2.4, -0.4, 0, 0, 0, 'DollHalo');
      return g;
    }
    return prevMakeEnemy(type);
  };

  // ================= 5. カズマ流4スキル・おとり人形・地雷・冬将軍土下座 =================
  const traps = EX.traps = [];

  const prevCastExtra = EX.castExtraSkill;
  EX.castExtraSkill = function (sk) {
    const ik = K(), rt = IK.rt, p = IK.p;
    const e = eye(), d = vdir();
    const mMul = (1 + IK.stat(ik, 'mag') * 0.04) * (IK.weapon().magic || 1);

    if (sk.kind === 'ex_steal') {
      // 真・スティール：一番近い前方の敵から盗む！
      let best = null, bd = 12;
      for (const en of rt.enemies) {
        if (en.dead) continue;
        const dist = Math.hypot(en.x - p.x, en.z - p.z);
        if (dist < bd) { bd = dist; best = en; }
      }
      if (!best) { ui('msg', 'スティール！ ……しかし近くに敵がいなかった', 'warn'); return true; }
      snd('discover', { vol: 0.8 });
      best.stunT = Math.max(best.stunT, 1.8);
      best.weakT = Math.max(best.weakT, 18); // 攻撃力大幅ダウン！
      const roll = rand();
      if (roll < 0.28) {
        ik.items.undies = (ik.items.undies || 0) + 1;
        ui('msg', '「スティールッ！！」 ……謎の白い布切れを盗んでしまった！（敵が恥ずかしさで怯んだ）', 'good');
        EX.spawnDmgNum(best.x, best.y + best.def.height + 0.6, best.z, 'STEAL! 布切れw', 'crit');
      } else {
        const g = Math.round(30 + rand() * 80);
        ik.gold += g;
        ik.items.potion = (ik.items.potion || 0) + 1;
        ui('msg', '「スティールッ！！」 ' + best.def.name + 'から ' + g + 'G と回復薬をぶんどり、武装解除した！', 'good');
        EX.spawnDmgNum(best.x, best.y + best.def.height + 0.6, best.z, 'STEAL! +' + g + 'G', 'crit');
      }
      return true;
    }

    if (sk.kind === 'ex_freeze') {
      // フリーズ：水濡れ敵には氷結コンボ 2.5倍＆3秒完全凍結！
      snd('zap', { vol: 0.8 });
      const tx = p.x + d.x * 9, tz = p.z + d.z * 9;
      let hitAny = false;
      for (const en of rt.enemies) {
        if (en.dead) continue;
        if (Math.hypot(en.x - tx, en.z - tz) < 7.5 + en.def.radius) {
          hitAny = true;
          const wet = en.slowT > 0;
          const dmg = sk.power * mMul * (wet ? 2.5 : 1.0);
          damageEnemy(en, dmg, { slow: 6, stun: wet ? 3.2 : 0.8 });
          EX.spawnDmgNum(en.x, en.y + en.def.height + 0.5, en.z, wet ? '❄氷結コンボ ' + Math.round(dmg) + '!' : Math.round(dmg) + '❄', wet ? 'crit' : 'magic');
          if (wet) ui('msg', '★ 水濡れ×フリーズ【氷結コンボ】炸裂！ 敵が完全に凍りついた！', 'good');
        }
      }
      const rGeo = new THREE.RingGeometry(0.8, 3.0, 24);
      const rMat = new THREE.MeshBasicMaterial({ color: 0x8ef4ff, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
      const rMesh = new THREE.Mesh(rGeo, rMat);
      rMesh.rotation.x = -Math.PI / 2; rMesh.position.set(tx, W.groundAt(tx, tz) + 0.2, tz);
      IK.scene.add(rMesh);
      EX.vfx.push({ mesh: rMesh, mat: rMat, geo: rGeo, kind: 'ring', life: 0.5, max: 0.5, expand: 3.5 });
      return true;
    }

    if (sk.kind === 'ex_decoy') {
      // おとり人形：3Dダミーを前方に設置し敵のタゲを全部集めて6秒後に自爆！
      const dx = p.x + d.x * 4, dz = p.z + d.z * 4;
      const dy = W.groundAt(dx, dz);
      const g = new THREE.Group(); g.position.set(dx, dy, dz);
      const mat = new THREE.MeshPhongMaterial({ color: 0xffe066, emissive: 0xaa7010, emissiveIntensity: 0.6, flatShading: true });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 1.5, 8), mat); body.position.y = 0.75; g.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 8), mat); head.position.y = 1.75; g.add(head);
      IK.scene.add(g);
      traps.push({ kind: 'decoy', mesh: g, x: dx, y: dy, z: dz, life: 6.0, dmg: sk.power * mMul });
      snd('upgrade', { vol: 0.6 });
      ui('msg', 'おとり人形を設置した！ 周囲の敵が人形に引き寄せられる（6秒後に自爆）', 'good');
      return true;
    }

    if (sk.kind === 'ex_mine') {
      // 魔力地雷：足元に光る地雷を設置（最大5個）
      const mines = traps.filter(t => t.kind === 'mine');
      if (mines.length >= 5) { ui('msg', '魔力地雷は同時に5個まで設置できます', 'warn'); return true; }
      const mx = p.x + d.x * 1.5, mz = p.z + d.z * 1.5, my = W.groundAt(mx, mz);
      const geo = new THREE.CylinderGeometry(0.65, 0.75, 0.22, 10);
      const mat = new THREE.MeshPhongMaterial({ color: 0xff4820, emissive: 0xff2800, emissiveIntensity: 1.0, flatShading: true });
      const mesh = new THREE.Mesh(geo, mat); mesh.position.set(mx, my + 0.12, mz);
      IK.scene.add(mesh);
      traps.push({ kind: 'mine', mesh, x: mx, y: my, z: mz, life: 45, dmg: sk.power * mMul });
      snd('click');
      ui('msg', '魔力地雷を仕掛けた！ 敵を誘導して踏ませよう', 'good');
      return true;
    }

    return prevCastExtra ? prevCastExtra(sk) : false;
  };

  // ---- 撃破時の雪精カウント→冬将軍降臨＆屋敷浄化マイホーム化 ----
  const prevKilled = EX.onEnemyKilled;
  EX.onEnemyKilled = function (en) {
    if (prevKilled) prevKilled(en);
    const rt = IK.rt, ik = K();
    if (!en || !rt) return;
    if (rt.area === 'snowfield' && en.type === 'snow_sprite') {
      snowSpriteKills++;
      if (snowSpriteKills === 3 && !rt.enemies.some(e => !e.dead && e.type === 'boss_winter_shogun')) {
        EX.summonBossEvent('shogun');
      } else if (snowSpriteKills < 3) {
        ui('msg', '雪精を倒した（' + snowSpriteKills + ' / 3）……冷気が強まっている…', 'warn');
      }
    }
    if (rt.area === 'mansion' && en.type === 'boss_doll' && !ik.flags.mansionCleared) {
      ik.flags.mansionCleared = 1;
      for (const other of rt.enemies) if (!other.dead) { other.dead = true; other.deadT = 0.6; }
      refreshMansionTrophies();
      ui('banner', '洋館を浄化した！ マイホーム獲得！', '無料ベッドで全回復＆討伐ボスのトロフィーが展示されます！', true, 'MY HOME UNLOCKED');
      snd('upgrade');
      IK.save();
    }
    if (en.def && en.def.boss && rt.area === 'mansion') refreshMansionTrophies();
  };

  // ---- 氷結刀の追加氷結ダメージ ----
  const prevDmg2 = EX.onEnemyDamaged;
  EX.onEnemyDamaged = function (en, dmg, crit) {
    const w = IK.weapon();
    if (w && w.frost && en && !en.dead) {
      en.slowT = Math.max(en.slowT, 4.0);
      en.hp -= dmg * 0.2;
    }
    if (prevDmg2) prevDmg2(en, dmg, crit);
  };

  // ---- 毎フレーム更新：吹雪・湯気・露天風呂回復・罠/おとり・［K］土下座 ----
  let bathTick = 0;
  const prevTick2 = EX.updateStageTick;
  EX.updateStageTick = function (dt) {
    if (prevTick2) prevTick2(dt);
    const rt = IK.rt, p = IK.p, ik = K(), I = S.input;
    if (!rt || !p) return;

    // 吹雪＆湯気パーティクル更新
    if (rt.area === 'snowfield' && snowPts) {
      const attr = snowPts.geometry.attributes.position;
      for (let i = 0; i < attr.count; i++) {
        let y = attr.getY(i) - dt * 5.5;
        let x = attr.getX(i) + dt * 4.0;
        if (y < 0) y = 32; if (x > 70) x = -70;
        attr.setY(i, y); attr.setX(i, x);
      }
      attr.needsUpdate = true;
    }
    if (rt.area === 'onsen' && steamPts) {
      const attr = steamPts.geometry.attributes.position;
      for (let i = 0; i < attr.count; i++) {
        let y = attr.getY(i) + dt * 2.2;
        if (y > 14) y = 0.5;
        attr.setY(i, y);
      }
      attr.needsUpdate = true;
      // 露天風呂に浸かっているとHP/MP高速回復＋湯上がりバフ！
      if (Math.hypot(p.x - 18, p.z - 6) < 11.2) {
        bathTick += dt;
        ik.hp = Math.min(IK.maxHp(ik), ik.hp + dt * 26);
        ik.mp = Math.min(IK.maxMp(ik), ik.mp + dt * 22);
        p.stamina = Math.min(S.STAMINA_MAX || 150, p.stamina + dt * 40);
        if (bathTick > 2.5) {
          bathTick = 0;
          rt.buffs.bless = Math.max(rt.buffs.bless || 0, 60);
          ui('msg', '♨ 露天風呂でポカポカ！ HP/MP回復＆湯上がりバフ（60秒）！', 'good');
        }
      }
    }

    // ［K］キーで土下座（冬将軍が見逃してくれる原作ネタ！）
    if (I.pressed && I.pressed.KeyK && !S.uiBlocking) {
      delete I.pressed.KeyK;
      const shogun = rt.enemies.find(e => !e.dead && e.type === 'boss_winter_shogun');
      if (shogun) {
        shogun.dead = true; shogun.deadT = 0.8;
        snd('discover', { vol: 0.8 });
        ui('banner', '冬将軍に全力で土下座した！', '冬将軍「……潔き謝罪、見事なり。今回は見逃してやろう」', true, 'DOGEZA SURVIVED');
        ui('msg', '冬将軍は満足げに吹雪の中へ消えていった…（土下座で生還！）', 'good');
      } else {
        ui('msg', 'その場で美しく土下座した。……しかし誰も見ていない。', 'warn');
      }
    }

    // おとり人形＆魔力地雷の更新
    for (let i = traps.length - 1; i >= 0; i--) {
      const tr = traps[i];
      tr.life -= dt;
      let explode = false;
      if (tr.kind === 'decoy') {
        tr.mesh.rotation.y += dt * 3;
        // 周囲の敵を全部おとり人形へ引きつける！
        for (const en of rt.enemies) {
          if (en.dead) continue;
          const d = Math.hypot(en.x - tr.x, en.z - tr.z);
          if (d < 24 && d > 1.8) {
            en.x += ((tr.x - en.x) / d) * en.def.speed * dt * 0.85;
            en.z += ((tr.z - en.z) / d) * en.def.speed * dt * 0.85;
          }
        }
        if (tr.life <= 0) explode = true;
      } else if (tr.kind === 'mine') {
        tr.mesh.rotation.y += dt * 2;
        for (const en of rt.enemies) {
          if (!en.dead && Math.hypot(en.x - tr.x, en.z - tr.z) < 2.2 + en.def.radius) { explode = true; break; }
        }
      }
      if (explode) {
        snd('crash', { vol: 0.85 });
        rt.shake = Math.max(rt.shake || 0, 0.55);
        const rGeo = new THREE.RingGeometry(0.8, 2.4, 20);
        const rMat = new THREE.MeshBasicMaterial({ color: 0xff6a20, transparent: true, opacity: 0.92, side: THREE.DoubleSide });
        const rMesh = new THREE.Mesh(rGeo, rMat); rMesh.rotation.x = -Math.PI / 2; rMesh.position.set(tr.x, tr.y + 0.25, tr.z);
        IK.scene.add(rMesh);
        EX.vfx.push({ mesh: rMesh, mat: rMat, geo: rGeo, kind: 'ring', life: 0.45, max: 0.45, expand: 5.5 });
        for (const en of rt.enemies) {
          if (!en.dead && Math.hypot(en.x - tr.x, en.z - tr.z) < 7.5 + en.def.radius) {
            damageEnemy(en, tr.dmg, { stun: 1.0 });
            EX.spawnDmgNum(en.x, en.y + en.def.height + 0.5, en.z, Math.round(tr.dmg) + '💥', 'fire');
          }
        }
        tr.life = 0;
      }
      if (tr.life <= 0) {
        if (tr.mesh && tr.mesh.parent) tr.mesh.parent.remove(tr.mesh);
        traps.splice(i, 1);
      }
    }
  };

  // ---- 新ボス召喚イベント拡張 ----
  const prevSummon = EX.summonBossEvent;
  EX.summonBossEvent = function (which, silent) {
    const rt = IK.rt, p = IK.p;
    if (which === 'shogun') {
      if (!rt || rt.area === 'heaven') return '天界では呼び出せない';
      const en = IK.spawnEnemy('boss_winter_shogun', p.x - Math.sin(p.yaw) * 18, p.z - Math.cos(p.yaw) * 18, 'event_shogun');
      en.state = 'chase'; en.alert = 99;
      ui('banner', '白銀の侍・冬将軍 降臨！', '「雪精を斬ったな……覚悟せよ！」（［K］で土下座すると見逃してくれる）', true, 'WINTER SHOGUN');
      snd('growl', { vol: 0.9 });
      return null;
    }
    if (which === 'hans') {
      if (!rt || rt.area === 'heaven') return '天界では呼び出せない';
      const en = IK.spawnEnemy('boss_hans', p.x - Math.sin(p.yaw) * 20, p.z - Math.cos(p.yaw) * 20, 'event_hans');
      en.state = 'chase'; en.alert = 99;
      ui('banner', '猛毒スライム幹部・ヴェノムハンス 出現！', '温泉郷の源泉を汚す魔王軍幹部が立ちはだかる！', true, 'VENOM HANS');
      snd('growl', { vol: 0.9 });
      return null;
    }
    return prevSummon ? prevSummon(which, silent) : '不明なイベント';
  };
})(SKY);

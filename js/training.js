// مود التدريب: جولة حقيقية ضد عدو ما يهاجم إلا لما الدرس يحتاجه. كل خطوة سطرين، والزر المطلوب ينوّر، وما تكمل إلا إذا سويتها.
// كل الأرقام من القواعد، فإذا تغيّر شي في اللعبة يتغيّر الشرح معه.
import { GAME_RULES as R, TYPES, TYPE_INFO } from './rules.js';
import { store } from './ui.js';

const $ = (id) => document.getElementById(id);
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const q = (s) => [...document.querySelectorAll(s)];
const W = R.WEAPONS, C = R.COSTS, M = R.MAGAZINE;
const weapon = (kind, part) => () => q(`#weapons .weapon:nth-child(${kind === 'MISSILE' ? 1 : 2}) ${part}`);
const upgrade = (panel, n) => () => q(`#${panel} .upg:nth-child(${n}) .btn`);
const cam = (name) => () => q(`#cam-modes [data-name="${name}"]`);
const START = ['MISSILE_LAUNCHER', 'DRONE_PAD', 'RADAR', 'AIR_DEFENSE'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TAB = { attack: 'الهجوم', defense: 'الدفاع', base: 'قاعدتي' };

// أول مرة يلعب: ما تدرّب ولا بدأ جولة من قبل
export const isNew = () => !store.get('7rb.trained') && !store.get('7rb.difficulty') && !store.get('7rb.formation');

function lessons(t) {
  const g = t.game, screen = g.setupScreen, pairs = () => Math.max(...screen.platforms.map((a) => screen.platforms.filter((b) => b === a).length)), S = () => g.state, me = () => S().sides.player, foe = () => S().sides.enemy;
  const level = (what) => S().upgradeInfo('player', what);
  const upgraded = (what, from) => () => level(what)?.price !== from;
  const markers = (ok) => (g.sat ? g.sat.markers.filter((m) => ok(m.target)).map((m) => m.el) : []);
  // الهدف المقصود، ولو تدمّر من قبل (رجع لخطوة سابقة) نعطيه منصة ثانية، ثم خيمة
  const live = (s) => s.status === 'active' || s.status === 'building';
  const aim = (type) => (x) => { const L = foe().slots, i = L.findIndex((s) => s.type === type && live(s)), k = i >= 0 ? i : L.findIndex(live); return k >= 0 ? x.kind === 'slot' && x.index === k : x.kind === 'tent' && !foe().tents[x.index].destroyed; };
  const loaded = (kind, type) => () => { const m = me().mags[kind]; m.restockLeft = 0; m.ammo = Math.max(1, m.ammo); for (const s of S().activeOf('player', type)) s.cooldown = 0; };
  // نفتح الخريطة ثم نختار الهدف، والاثنين في خطوة وحدة عشان لو سكّرها يرجع ينوّر الزر
  const fire = (kind, open, target) => ({
    tab: 'attack', init: kind === 'JET' ? () => t.jetReady() : loaded(kind, kind === 'MISSILE' ? TYPES.MISSILE_LAUNCHER : TYPES.DRONE_PAD), glow: () => (g.sat ? markers(target) : open()),
    hint: () => (g.sat ? (g.sat.selected ? 'الحين اضغط عليه مرة ثانية' : 'اضغط على الهدف اللي ينوّر') : ''),
    done: () => t.saw((e) => e.type === 'launch' && e.proj.owner === 'player' && e.proj.kind === kind),
  });
  const wait = (type) => { const p = S().activeOf('player', type), c = p.length ? Math.min(...p.map((s) => s.cooldown)) : 0; return c > 0 ? `المنصة جاهزة بعد ${c.toFixed(1)} ث` : 'المنصة جاهزة'; };

  return [
    { part: 'البداية', setup: true, title: g.account.me ? `حياك يا ${g.account.me.name}` : 'حياك في حرب القواعد', next: 'يلا نبدأ',
      text: 'هدفك تدمّر خيمة قائد العدو قبل ما يدمّر خيمتك. نعلمك كل شي وأنت تلعب، وما فيه خسارة ولا نقاط هنا.' },
    { part: 'التجهيز', setup: true, title: 'وزّع أسلحتك', glow: () => q('#setup-slots .ss'), next: true,
      text: `قبل كل جولة تعبّي ${R.START_PLATFORMS} خانات: الصواريخ والمسيّرات تهاجم، والرادار يكشف اللي جايك، والدفاع الجوي يصدّه.` },
    { part: 'التجهيز', setup: true, title: `أقصى شي ${R.MAX_PER_TYPE} من كل نوع`, glow: () => q('#setup-slots .ss-opts'), hold: 1600,
      init: () => { screen.platforms = [...START]; screen.render(); }, done: () => pairs() === R.MAX_PER_TYPE,
      hint: () => (pairs() > R.MAX_PER_TYPE ? 'هذي ثلاث من نفس النوع وما تنفع، بدّل وحدة' : 'اضغط رمز ثاني في أي خانة'),
      text: 'جرّب: بدّل خانة لين يصير عندك 2 من نفس النوع. منصتين صواريخ يعني تطلق صاروخين ورا بعض، بس تخسر مكان سلاح ثاني.' },
    { part: 'التجهيز', setup: true, title: `اختر خيمة من ${R.TENTS}`, glow: () => q('#setup-tents button'), hold: 1600,
      init: () => { screen.general = -1; screen.render(); }, done: () => screen.general >= 0, end: () => { if (screen.general < 0) screen.general = 1; screen.render(); if (!me().tents[screen.general].destroyed) me().general = screen.general; },
      text: `عندك ${R.TENTS} خيام، وقائدك يتخبى في وحدة تختارها. العدو يشوفها كلها وما يدري أي وحدة. إذا تدمّرت خيمة القائد خسرت، والباقي تمويه.` },
    { part: 'التجهيز', setup: true, title: 'ابدأ الجولة', glow: () => q('#setup-ready'), done: () => t.ready, init: () => { t.ready = false; },
      text: 'اضغط «جاهز». في التدريب نعطيك وحدة من كل سلاح عشان تجرّبها كلها.' },
    { part: 'البداية', title: 'شوف قاعدة العدو', glow: cam('قاعدة العدو'), done: () => g.director.mode === 'enemy',
      text: 'اضغط زر «قاعدة العدو» اللي ينوّر. وفي الكمبيوتر تقدر تضغط الأرقام من 1 إلى 6.' },
    { part: 'البداية', title: 'زوايا الكاميرا', scene: true, glow: () => q('#cam-modes button'), next: true,
      text: '«حرة» تلفّ فيها بنفسك: اسحب الشاشة، وقرّب بعجلة الماوس أو بإصبعين. و«قاعدتي» و«ساحة المعركة» للمتابعة، و«سينمائي» يصوّر لك الضربات لحاله. جرّبها.' },
    { part: 'البداية', title: 'فلوسك ⚡', glow: () => q('.money'), next: true,
      text: `تزيد لحالها ${R.ECONOMY.INCOME} كل ثانية، وفي آخر الجولة تصير ${R.ECONOMY.INCOME_DOUBLE}. وتكسب زيادة إذا دمّرت منصات العدو أو صديت أسلحته. تصرفها على التعبئة والبناء والترقيات.` },

    { part: 'الهجوم', title: 'أطلق صاروخ', ...fire('MISSILE', weapon('MISSILE', '.w-fire'), aim(TYPES.RADAR)), tick: () => { if (t.okAt && performance.now() - t.okAt > 450) g.speed = 0; }, end: () => { g.speed = 1; },
      text: 'اضغط «إطلاق» وتطلع لك صورة القمر الصناعي. اضغط على رادار العدو مرة تحدده، ومرة ثانية تطلق.' },
    { part: 'الهجوم', title: 'تتبّع سلاحك', hold: 1500, glow: cam('تتبّع سلاحي'), next: true, init: () => { t.count = 0; }, tick: () => { t.again(); if (t.okAt && S().projectiles.some((p) => p.owner === 'player' && p.state === 'flying')) t.okAt = performance.now(); g.speed = t.okAt || g.director.mode === 'follow' ? 1 : 0; }, end: () => { g.speed = 1; }, hint: () => 'الوقت واقف لين تضغطه', done: () => g.director.mode === 'follow',
      text: `اضغط «تتبّع سلاحي» وشف صاروخك وهو طاير. يوصل بعد ${W.MISSILE.flight} ثانية، وضربة وحدة منه تدمّر أي منصة.` },
    { part: 'الهجوم', title: 'الوقت بين الصواريخ', tab: 'attack', glow: weapon('MISSILE', '.w-meta'), next: true, init: () => { for (const p of S().activeOf('player', TYPES.MISSILE_LAUNCHER)) p.cooldown = W.MISSILE.cooldown; }, hint: () => wait(TYPES.MISSILE_LAUNCHER),
      text: `بعد كل صاروخ تحتاج المنصة ${W.MISSILE.cooldown} ثواني عشان تطلق الثاني، والعداد مكتوب لك فوق الزر. إذا عندك منصتين تطلق صاروخين ورا بعض.` },
    { part: 'الهجوم', title: 'أطلق مسيّرة', ...fire('DRONE', weapon('DRONE', '.w-fire'), aim(TYPES.DRONE_PAD)),
      text: `المسيّرة أرخص وتجهز كل ${W.DRONE.cooldown} ثواني، ورادار العدو يكشفها متأخر. بس أبطأ، وتحتاج ضربتين عشان تدمّر منصة.` },
    { part: 'الهجوم', title: 'عبّ الصواريخ', tab: 'attack', need: () => S().refillPrice('player', 'MISSILE'), glow: weapon('MISSILE', '.w-restock'), init: () => { if (!me().mags.MISSILE.restockLeft) me().mags.MISSILE.ammo = 0; },
      done: () => me().mags.MISSILE.restockLeft > 0, text: `خلصت صواريخك. اضغط «تعبئة»، بـ${M.MISSILE.refill[0]}⚡ وتاخذ ${W.MISSILE.restock} ثواني، وما تقدر تطلق صواريخ لين تخلص.` },
    { part: 'الهجوم', title: 'عبّ المسيّرات', tab: 'attack', need: () => S().refillPrice('player', 'DRONE'), glow: weapon('DRONE', '.w-restock'), init: () => { if (!me().mags.DRONE.restockLeft) me().mags.DRONE.ammo = 1; },
      done: () => me().mags.DRONE.restockLeft > 0, text: `نفس الشي للمسيّرات: ${M.DRONE.refill[0]}⚡ و${W.DRONE.restock} ثواني. نصيحة: عبّ قبل ما تخلص كلها، لأن السعر واحد والوقت أهم.` },
    { part: 'الهجوم', title: 'كبّر المخزن', tab: 'attack', need: C.MAGAZINE[1], glow: upgrade('attack-upgrades', 1), done: upgraded('MAG_MISSILE', C.MAGAZINE[1]),
      text: `اضغط ترقية «مخزن الصواريخ»: من ${M.MISSILE.capacity[0]} صواريخ إلى ${M.MISSILE.capacity[1]}. وتقدر توصل ${M.MISSILE.capacity[2]}، ومخزن المسيّرات له ترقية بعد.` },
    { part: 'الهجوم', title: 'إطلاق أسرع', tab: 'attack', need: C.LAUNCH_SPEED, glow: upgrade('attack-upgrades', 3), done: upgraded('LAUNCH_SPEED', C.LAUNCH_SPEED),
      text: `هذي تقصّر الانتظار بين الإطلاقات: الصاروخ من ${W.MISSILE.cooldown} ثواني إلى ${W.MISSILE.cooldown * R.LAUNCH_SPEED_FACTOR}، والمسيّرة من ${W.DRONE.cooldown} إلى ${W.DRONE.cooldown * R.LAUNCH_SPEED_FACTOR}.` },

    { part: 'الدفاع', title: 'رادارك', tab: 'defense', glow: () => q('#radar'), next: true,
      text: `الدائرة الخضراء هي مدى رادارك، ${R.RADAR.RANGE[0]} كم. أي سلاح يدخلها يطلع لك نقطة. والدائرة المنقطة للمسيّرات، لأنها تنكشف متأخر.` },
    { part: 'الدفاع', title: 'صدّ بنفسك', tab: 'defense', glow: () => (t.threat() ? [...q('.threat .btn'), ...q('#radar')] : q('#radar')), spots: () => (t.threat() ? t.ways() : []),
      init: () => { S().autoDefense = false; t.raid(); }, tick: () => t.drill(), end: () => { g.speed = 1; },
      hint: () => (t.threat() ? 'وقّفنا المسيّرة لك، وعندك طريقتين:\n1. اضغط نقطتها على الرادار\n2. أو اضغط «اعتراض» تحت الرادار' : t.missed ? 'وصلت! نجرّب مرة ثانية' : 'مسيّرة جاية من العدو، انتظر تدخل المدى'),
      done: () => t.saw((e) => e.type === 'intercept_hit' && e.itc.owner === 'player'),
      text: 'العدو أطلق عليك مسيّرة. أول ما تدخل مدى رادارك نوقّفها لك عشان تصدّها.' },
    { part: 'الدفاع', title: 'طوّر مدى الرادار', tab: 'defense', need: C.RADAR[1], glow: upgrade('defense-upgrades', 1), done: upgraded('RADAR', C.RADAR[1]),
      text: `اضغط ترقية «الرادار»: المدى من ${R.RADAR.RANGE[0]} إلى ${R.RADAR.RANGE[1]} كم، وتعرف نوع السلاح. مستوى 3 يوصل ${R.RADAR.RANGE[2]} كم ويعلمك وين بيضرب.` },
    { part: 'الدفاع', title: 'صواريخ الاعتراض', tab: 'defense', glow: () => [...q('#batteries'), ...upgrade('defense-upgrades', 2)(), ...upgrade('defense-upgrades', 3)()], next: true,
      text: `البطارية فيها ${R.BATTERY.CAPACITY[0]} صواريخ، وكل ${R.BATTERY.RELOAD[0]} ثانية يرجع لك واحد. تقدر تزيدها إلى ${R.BATTERY.CAPACITY[1]}، أو تسرّع رجوعها. ومو كل اعتراض يصيب.` },
    { part: 'الدفاع', title: 'الدفاع الآلي', tab: 'defense', glow: () => q('#auto-badge'), next: true, init: () => { S().autoDefense = true; t.raid(); },
      text: 'شغّلناه لك: يصد لحاله وأنت تركّز على الهجوم، وتقدر تصد معه. تختار تشغيله أو لا قبل الجولة، ويكون نفس الشي للطرفين.' },

    { part: 'القاعدة', title: 'ابنِ منصة', tab: 'base', need: C.BUILD,  glow: () => ($('popover').classList.contains('hidden') ? me().slots.flatMap((s, i) => (s.status === 'empty' ? q('#slots .slot')[i] : [])) : q('#popover .btn:not(:disabled), #popover button:not(:disabled)')),
      done: () => t.saw((e) => e.type === 'build_start' && e.side === 'player') || !me().slots.some((s) => s.status === 'empty'),
      text: `اضغط خانة فاضية واختر وش تبني. البناء بـ${C.BUILD}⚡ وياخذ ${R.BUILD_SECONDS} ثانية، وأقصى شي ${R.MAX_PER_TYPE} من نفس النوع.` },
    { part: 'القاعدة', title: 'سرّع البناء', tab: 'base', need: C.BUILD, init: () => t.building(), hint: () => (t.gift ? 'بدينا لك منصة عشان تجرّب عليها' : ''),
      glow: () => ($('popover').classList.contains('hidden') ? me().slots.flatMap((s, i) => (s.status === 'building' && !s.rushed ? q('#slots .slot')[i] : [])) : q('#popover .btn')),
      done: () => me().slots.some((s) => s.status === 'building' && s.rushed) || !me().slots.some((s) => s.status === 'building'),
      text: `مستعجل؟ اضغط المنصة وهي تنبني وادفع سعرها مرة ثانية، وتصير أسرع ${R.RUSH} مرات. مرة وحدة لكل بناء.` },
    { part: 'القاعدة', title: 'إعادة البناء والتوسيع', tab: 'base', glow: () => q('#slots'), next: true,
      text: `إذا تدمّرت لك منصة تعيد بناءها بـ${C.REBUILD}⚡، ومرة وحدة لكل خانة. والخانة المقفلة تفتحها بـ${C.EXPAND}⚡.` },
    { part: 'القاعدة', title: 'خيمة القائد', tab: 'base', glow: () => [q('#tents .tent')[me().general]].filter(Boolean), next: true,
      text: `اللي عليها النجمة خيمتك، وإذا تدمّرت تخسر على طول. تختارها قبل الجولة من ${R.TENTS} خيام، والعدو ما يعرف أي وحدة هي.` },
    { part: 'القاعدة', title: 'حصّن خيمة', tab: 'base', need: C.FORTIFY[0], glow: () => q('#tents .tent .btn'), done: () => me().tents.some((x) => x.level > 0),
      text: `اضغط «تحصين». مستوى 1 يصمد قدام مسيّرة، ومستوى 2 يصمد قدام صاروخ. تقدر تحصّن ${R.MAX_FORTIFIED_TENTS} خيام، والعدو ما يشوف التحصين، فحصّن وحدة فاضية تخدعه.` },

    { part: 'الطيران', title: 'ابنِ المطار', tab: 'attack', need: R.AIR.PRICE, glow: () => q('.weapon.jet .btn'), init: () => { S().time = Math.max(S().time, R.AIR.OPEN_AT + 1); },
      done: () => me().air.status !== 'none', text: `المطار بـ${R.AIR.PRICE}⚡، وما ينفتح في الجولة إلا بعد أول دقيقة. ينبني ورا قاعدتك في ${R.AIR.BUILD} ثانية ومعه طيارة.` },
    { part: 'الطيران', title: 'المطار ينبني', tab: 'attack', need: R.AIR.PRICE, glow: () => ($('popover').classList.contains('hidden') ? (me().air.rushed ? [] : q('.weapon.jet .btn')) : q('#popover .btn')),
      hint: () => (me().air.status === 'building' ? `باقي ${Math.ceil(S().rushInfo('player', 'air')?.left ?? 0)} ث` : ''), done: () => me().air.status === 'active',
      text: 'تقدر تسرّعه مثل المنصات: اضغط «سرّع». أو انتظر العمال يخلصون.' },
    { part: 'الطيران', title: 'أطلق الطيارة', need: R.AIR.SORTIE, ...fire('JET', () => q('.weapon.jet .btn'), (x) => x.kind === 'tent' && !foe().tents[x.index].destroyed), hold: 1500, tick: () => t.ride(), watch: 'شف طيارتك وهي رايحة تقصف',
      text: `الطلعة بـ${R.AIR.SORTIE}⚡. قنبلتها أقوى شي في اللعبة وتهد أي خيمة حتى لو محصّنة. اختر خيمة من خيام العدو.` },
    { part: 'الطيران', title: 'انتبه لطيارتك', tab: 'attack', glow: () => q('.weapon.jet'), next: true,
      text: `بعد كل طلعة تتجهز ${R.AIR.PREP} ثانية. إذا انصابت تتصلح ${R.AIR.REPAIR} ثانية، وإذا سقطت تشتري بدالها بـ${R.AIR.NEW_JET}⚡. رادارك يشوف طيارة العدو من بعيد، بس دفاعك ما يوصلها إلا إذا قربت.` },

    { part: 'الفوز', title: 'المعنويات', glow: () => q('.morale .ours, .morale .theirs'), next: true,
      text: 'تنزل إذا تدمّرت لك منصة أو خيمة، وترتفع إذا صديت صاروخ. إذا خلص الوقت والقائدين سالمين، يفوز اللي معنوياته أعلى. ولو تساوت تماماً يصير تعادل.' },
    { part: 'الفوز', title: 'دوّر على القائد!', tab: 'attack', glow: () => (g.sat ? markers((x) => x.kind === 'tent' && !foe().tents[x.index].destroyed) : [...weapon('MISSILE', '.w-fire:not(:disabled)')(), ...weapon('DRONE', '.w-fire:not(:disabled)')()]),
      init: () => t.finale(), end: () => { foe().general = -1; }, dim: () => !!g.sat, tick: () => t.supply(), done: () => false,
      text: 'آخر خطوة: قائد العدو في وحدة من خيامه وما تدري أي وحدة. اضربها لين تلقاه وتفوز!' },
  ];
}

export class Training {
  constructor(game, after) {
    this.game = game; this.after = after || null; this.i = -1; this.events = []; this.count = 0; this.lit = new Set();
    const card = this.card = el('section'); card.id = 'coach'; card.setAttribute('aria-live', 'polite');
    this.part = el('span', 'c-part'); this.title = el('h3'); this.text = el('p'); this.hint = el('p', 'c-hint'); this.bar = el('i', 'c-bar'); this.bar.append(el('u'));
    this.go = el('button', 'btn', 'التالي'); this.back = el('button', 'btn', 'السابق'); this.dim = document.createElementNS(NS, 'svg'); this.dim.id = 'coach-dim'; this.hole = document.createElementNS(NS, 'path'); this.dim.append(this.hole); this.line = document.createElementNS(NS, 'path'); this.line.id = 'coach-line'; this.head = document.createElementNS(NS, 'path'); this.head.id = 'coach-head'; this.dim.append(this.line, this.head); this.quitBtn = el('button', 'btn small', 'تخطَّ التدريب');
    this.go.onclick = () => this.move(1); this.back.onclick = () => this.move(-1); this.quitBtn.onclick = () => this.quit();
    const head = el('div', 'c-head'), foot = el('div', 'c-foot'); head.append(this.part, this.quitBtn); foot.append(this.back, this.go);
    card.append(head, this.bar, this.title, this.text, this.hint, foot); document.body.append(this.dim, card); document.body.classList.add('training');
  }

  // العدو بدون دفاع ولا بوت، وخيمة قائده ما تتحدد إلا في الآخر عشان ما يخلص الدرس بدري
  begin() {
    const g = this.game, S = g.state, screen = g.setupScreen;
    // شاشة التجهيز الحقيقية، بس في الدرس ما تضغط إلا الخانات والخيام و«جاهز»، وتشكيلتك المحفوظة ترجع مثل ما كانت
    this.mine = { platforms: [...screen.platforms], general: screen.general };
    this.guard = (e) => {
      const at = (s) => e.target.closest(s); if (at('#setup-ready')) this.ready = true; else if (this.step?.done && (at('#setup-slots .coach-glow') || at('#setup-tents .coach-glow'))) return;
      e.stopPropagation(); e.preventDefault();
    };
    $('setup').addEventListener('click', this.guard, true);
    S.setMinutes(R.MAX_MINUTES); S.autoDefense = false;
    g.net.dispatch('player', { type: 'SETUP', platforms: START, general: 1 });
    g.net.dispatch('enemy', { type: 'SETUP', platforms: ['MISSILE_LAUNCHER', 'DRONE_PAD', 'RADAR', 'DRONE_PAD'], general: 0 });
    S.sides.enemy.general = -1; S.startBattle();
    this.steps = lessons(this); this.move(1);
  }

  get step() { return this.steps?.[this.i]; }
  saw(test) { return this.events.some(test); }
  threat() { return this.game.state.threatsFor('player').find((p) => !p.engaged); }

  move(d) {
    if (this.over || !this.steps[this.i + d]) return;
    this.step?.end?.(); this.i += d; this.events = []; this.okAt = 0; this.missed = false; this.rode = false;
    const s = this.step; this.stage(!!s.setup); s.init?.();
    this.part.textContent = `${s.part} · ${this.i + 1} من ${this.steps.length}`; this.bar.firstChild.style.width = `${((this.i + 1) / this.steps.length) * 100}%`;
    this.title.textContent = s.title; this.text.textContent = s.text;
    // سواها من قبل لحاله؟ يقرأ الشرح ويضغط التالي
    const ready = !!s.done && s.done(); this.manual = !!s.next || ready;
    this.go.textContent = typeof s.next === 'string' ? s.next : 'التالي'; this.go.classList.toggle('primary', this.manual); this.go.classList.toggle('hidden', this.i === this.steps.length - 1); this.back.disabled = this.i === 0;
    this.card.classList.remove('ok', 'in'); void this.card.offsetWidth; this.card.classList.add('in');
    this.scrolled = false; this.game.closeSatellite(); this.game.hud.closePopover();
  }

  // شاشة التجهيز فوق الجولة، والوقت واقف لين يضغط «جاهز»
  stage(on) {
    if (on === this.staged) return; this.staged = on; const g = this.game;
    $('setup').classList.toggle('hidden', !on); $('hud').classList.toggle('hidden', on); g.speed = on ? 0 : 1; if (!on) g.director.playIntro(2.5);
  }

  event(e) {
    this.events.push(e);
    if (e.type === 'intercept_launch' && e.itc.owner === 'player') e.itc.willHit = true; // في الدرس كل اعتراض يصيب
  }

  update() {
    const s = this.step, g = this.game, S = g.state; if (!s || this.over) return;
    const me = S.sides.player;
    const need = typeof s.need === 'function' ? s.need() : s.need; if (need && me.money < need) me.money = need;
    s.tick?.();
    if (!this.manual || s.done) {
      if (!this.okAt && s.done?.() && !(this.manual && !s.next)) { this.okAt = performance.now(); this.card.classList.add('ok'); g.audio.buildDone(); }
      if (this.okAt && performance.now() - this.okAt > (this.step.hold || 900)) { this.move(1); return; }
    }
    const hint = this.okAt ? s.watch || 'ممتاز!' : s.hint?.() || ''; if (this.hint.textContent !== hint) this.hint.textContent = hint;
    this.light(this.okAt ? [] : this.target(s)); this.place(); this.focus(s);
  }

  // في الجوال اللوحات بتبويبات: إذا الزر في تبويب ثاني ننوّر التبويب أول
  target(s) {
    const hud = $('hud');
    if (s.tab && !this.game.sat && hud.classList.contains('port') && hud.dataset.tab !== s.tab) { this.hint.textContent = `افتح «${TAB[s.tab]}» من تحت`; return q(`#tabs [data-tab="${s.tab}"]`); }
    return s.glow?.() || [];
  }
  light(list) {
    const now = new Set(list);
    for (const e of this.lit) if (!now.has(e)) e.classList.remove('coach-glow');
    for (const e of now) if (!e.classList.contains('coach-glow')) { e.classList.add('coach-glow'); if (!this.scrolled && e.closest('.panel, #setup')) { e.scrollIntoView({ block: 'nearest' }); this.scrolled = true; } }
    this.lit = now;
  }
  // نعتّم الشاشة كلها ونترك فتحة على الشي المقصود بس. الضغط يعدّي من التعتيم عادي
  focus(s) {
    const W = innerWidth, H = innerHeight, holes = new Set([...this.lit].map((e) => e.closest('#popover, .upg, .tent') || e)), on = holes.size > 0 && s.dim?.() !== false;
    document.body.classList.toggle('coach-scene', !!s.scene || !!(s.hold && this.okAt)); // خطوات الكاميرا: المشهد واضح واللوحات هي اللي تخفت
    this.dim.classList.toggle('on', on && !s.scene); if (!on || s.scene) { this.mark([]); return; }
    let d = `M0 0H${W}V${H}H0Z`;
    for (const e of holes) { const r = e.getBoundingClientRect(); if (!r.width) continue; const p = this.staged ? 4 : 7, x = r.left - p, y = r.top - p, w = r.width + p * 2, h = r.height + p * 2, c = e.id === 'radar' ? h / 2 : 11; d += `M${x + c} ${y}h${w - 2 * c}a${c} ${c} 0 0 1 ${c} ${c}v${h - 2 * c}a${c} ${c} 0 0 1 ${-c} ${c}h${2 * c - w}a${c} ${c} 0 0 1 ${-c} ${-c}v${2 * c - h}a${c} ${c} 0 0 1 ${c} ${-c}Z`; }
    if (d !== this.cut) { this.cut = d; this.hole.setAttribute('d', d); }
    const spots = this.okAt ? [] : s.spots?.() || []; this.mark(spots); this.point(spots.length ? spots : [...holes], spots.length > 1);
  }
  // سهم من البطاقة لأقرب شي مقصود، أو سهم لكل واحد إذا فيه أكثر من طريقة
  point(list, all) {
    const c = this.card.getBoundingClientRect(), cx = c.left + c.width / 2, cy = c.top + c.height / 2, ways = [];
    for (const e of list) {
      const r = e.getBoundingClientRect ? e.getBoundingClientRect() : e, p = 9; if (!r.width) continue;
      let x = clamp(cx, r.left - p, r.right + p), y = clamp(cy, r.top - p, r.bottom + p);
      if (r.ring) { const mx = (r.left + r.right) / 2, my = (r.top + r.bottom) / 2, a = Math.atan2(clamp(my, c.top, c.bottom) - my, clamp(mx, c.left, c.right) - mx), k = r.width / 2 + 7; x = mx + Math.cos(a) * k; y = my + Math.sin(a) * k; }
      const far = Math.hypot(x - clamp(x, c.left, c.right), y - clamp(y, c.top, c.bottom));
      ways.push({ x, y, sx: clamp(x, c.left + 18, c.right - 18), sy: clamp(y, c.top + 18, c.bottom - 18), far });
    }
    ways.sort((a, b) => a.far - b.far); let line = '', head = '';
    for (const { x, y, sx, sy, far } of this.game.sat ? [] : all ? ways : ways.slice(0, 1)) {
      if (far <= 14) continue;
      const a = Math.atan2(y - sy, x - sx), at = (d, n) => `${x - Math.cos(a) * d - Math.sin(a) * n} ${y - Math.sin(a) * d + Math.cos(a) * n}`;
      line += `M${sx} ${sy}L${x} ${y}`; head += `M${x} ${y}L${at(13, 7)}L${at(13, -7)}Z`;
    }
    this.line.setAttribute('d', line); this.head.setAttribute('d', head);
  }
  // البطاقة تمشي لجهة الشي اللي تشرحه، وتبقى في المكان الفاضي بين اللوحات فما تغطي شي. وتنزل تحت إذا انفتحت الخريطة
  place() {
    const box = (id) => $(id).getBoundingClientRect(), set = !!this.staged, card = this.card, W = innerWidth, H = innerHeight; let port = $('hud').classList.contains('port'), F;
    if (set) {
      const col = document.querySelector('#setup .setup-col:last-child').getBoundingClientRect(), foot = box('setup-ready').top - 22; port = !col.width;
      F = port ? { l: 10, r: W - 10, t: box('setup-tents').bottom + 16, b: foot } : { l: col.left, r: col.right, t: col.top, b: foot };
    } else if (port) F = { l: box('cam-modes').right + 10, r: W - 8, t: box('topbar').bottom + 8, b: Math.min(...['attack-panel', 'defense-panel', 'base-panel'].map((id) => box(id)).filter((r) => r.width).map((r) => r.top)) - 10 };
    else { const a = box('attack-panel'); F = { l: box('defense-panel').right + 14, r: a.left - 14, t: a.top, b: box('base-panel').top - 14 }; }
    card.classList.toggle('port', port); const mini = !!this.game.sat || (!set && !!this.okAt && !!this.step.hold); card.classList.toggle('sat', mini); card.classList.toggle('set', set); document.body.classList.toggle('coach-set', set);
    if (mini) return;
    const w = port ? F.r - F.l : Math.min(390, F.r - F.l), h = card.offsetHeight; card.style.width = `${Math.round(w)}px`;
    let l = 1e9, t = 1e9, r = -1e9, b = -1e9; for (const e of this.lit) { const k = e.getBoundingClientRect(); if (k.width) { l = Math.min(l, k.left); r = Math.max(r, k.right); t = Math.min(t, k.top); b = Math.max(b, k.bottom); } }
    const pop = $('popover').getBoundingClientRect(); if (!pop.width) card.classList.remove('tight');
    if (pop.width) { const at = this.avoid(pop, w, h, F); if (at.hit) card.classList.add('tight'); card.style.left = `${Math.round(at.l)}px`; card.style.top = `${Math.round(at.t)}px`; return; }
    const aim = r > l ? [(l + r) / 2, (t + b) / 2] : this.aim || [(F.l + F.r) / 2, F.t]; this.aim = aim;
    card.style.left = `${Math.round(clamp(aim[0] - w / 2, F.l, Math.max(F.l, F.r - w)))}px`; card.style.top = `${Math.round(clamp(aim[1] - h / 2, F.t, Math.max(F.t, F.b - h)))}px`;
  }

  // تخطى البناء؟ نبدأ له منصة عشان يلقى شي يسرّعه
  building() {
    const S = this.game.state, me = S.sides.player, on = me.slots.find((x) => x.status === 'building' && !x.rushed); this.gift = false;
    if (on) { on.buildLeft = R.BUILD_SECONDS; return; }
    const slot = me.slots.findIndex((x) => x.status === 'empty'), type = Object.keys(TYPE_INFO).find((k) => S.countType('player', k) < R.MAX_PER_TYPE); if (slot < 0 || !type || me.slots.some((x) => x.status === 'building')) return;
    me.money = Math.max(me.money, C.BUILD); this.gift = this.game.net.dispatch('player', { type: 'BUILD', slot, platform: type }).ok;
  }
  // قائمة مفتوحة (بناء أو تسريع)؟ البطاقة تبعد عنها لأقرب جهة فاضية، ولو ضاق المكان نخفي الشرح ونخلي العنوان
  avoid(o, w, h, F) {
    const W = innerWidth, H = innerHeight, g = 14, cx = (o.left + o.right) / 2 - w / 2, cy = (o.top + o.bottom) / 2 - h / 2; let best = null;
    for (const [x, y] of [[o.right + g, cy], [o.left - g - w, cy], [cx, o.top - g - h], [cx, o.bottom + g]]) {
      const l = clamp(x, 8, Math.max(8, W - w - 8)), t = clamp(y, 8, Math.max(8, H - h - 8));
      const hit = Math.max(0, Math.min(l + w, o.right + 6) - Math.max(l, o.left - 6)) * Math.max(0, Math.min(t + h, o.bottom + 6) - Math.max(t, o.top - 6));
      const out = Math.max(0, F.l - l) + Math.max(0, l + w - F.r) + Math.max(0, F.t - t) + Math.max(0, t + h - F.b), cost = hit * 100 + out;
      if (!best || cost < best.cost) best = { l, t, hit, cost };
    }
    return best;
  }

  // لو تخطى خطوة المطار أو رجع بعد الطلعة، تكون الطيارة جاهزة
  jetReady() { const a = this.game.state.sides.player.air; if (a.jet === 'flying' && a.status === 'active') return; Object.assign(a, { status: 'active', hp: R.AIR.HP, buildLeft: 0, jet: 'ready', left: 0, rushed: false }); }

  // ---------- عدو الدرس ----------
  raid() {
    const S = this.game.state, e = S.sides.enemy, slot = S.sides.player.slots.findIndex((s) => s.type === TYPES.DRONE_PAD && s.status === 'active');
    for (const s of S.activeOf('player', TYPES.AIR_DEFENSE)) s.ready = Math.max(3, s.ready);
    let pad = e.slots.find((s) => s.type === TYPES.DRONE_PAD && s.status === 'active');
    if (!pad) { pad = e.slots.find((s) => s.type === TYPES.DRONE_PAD); Object.assign(pad, { status: 'active', hp: R.PLATFORM_HP, destroyed: false }); }
    pad.cooldown = 0; e.mags.DRONE.ammo = 5; e.mags.DRONE.restockLeft = 0;
    for (const s of S.sides.player.slots) if (s.status === 'active') s.hp = R.PLATFORM_HP;
    this.game.net.dispatch('enemy', { type: 'LAUNCH', kind: 'DRONE', target: { kind: 'slot', index: Math.max(0, slot) } });
  }
  drill() {
    const S = this.game.state, coming = S.projectiles.some((p) => p.owner === 'enemy' && p.state === 'flying');
    this.game.speed = this.threat() && !this.okAt ? 0 : coming && !this.threat() && !S.projectiles.some((p) => p.engaged) ? 1.6 : 1;
    if (!coming && !this.okAt && !S.interceptors.some((i) => !i.done)) { this.missed = true; this.raid(); }
  }
  // الكاميرا تركب مع طيارته من أول ما تقلع لين تقصف
  ride() {
    const g = this.game; if (!this.okAt) return;
    const jet = g.state.projectiles.find((p) => p.owner === 'player' && p.kind === 'JET' && p.state === 'flying');
    if (g.director.mode !== 'follow' && !this.rode && g.director.followList.length) { g.director.cycleFollow(); this.rode = true; }
    if (jet && !jet.leaveAt && jet.t * jet.dur < R.WEAPONS.JET.strikeAt + 1) this.okAt = performance.now();
  }
  // الطريقتين اللي يصد فيهم: نقطة المسيّرة على الرادار، والزر تحته
  ways() {
    const hud = $('hud'); if (hud.classList.contains('port') && hud.dataset.tab !== 'defense') return [];
    const c = $('radar'), r = c.getBoundingClientRect(), id = this.threat().id, hit = this.game.hud.radarHit?.find((x) => x.id === id), b = q('.threat .btn')[0]?.getBoundingClientRect(), out = [];
    if (hit) { const x = r.left + hit.x * r.width / c.width, y = r.top + hit.y * r.height / c.height, k = 15; out.push({ left: x - k, right: x + k, top: y - k, bottom: y + k, width: 2 * k, ring: true }); }
    if (b) out.push(b);
    return out;
  }
  // أرقام على الشاشة جنب كل طريقة
  mark(list) {
    this.marks ||= []; while (this.marks.length < list.length) { const m = el('i', 'coach-spot', String(this.marks.length + 1)); document.body.append(m); this.marks.push(m); }
    this.marks.forEach((m, i) => { const r = list[i]; m.style.display = r ? '' : 'none'; if (!r) return; m.classList.toggle('ring', !!r.ring); Object.assign(m.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.right - r.left}px`, height: `${r.bottom - r.top}px` }); });
  }
  // ما لحق يتتبّع؟ نطلق له صاروخ ثاني
  again() {
    const S = this.game.state, me = S.sides.player, pad = S.activeOf('player', TYPES.MISSILE_LAUNCHER)[0];
    if (this.okAt || this.count >= 4 || !pad || S.projectiles.some((p) => p.owner === 'player' && p.state === 'flying')) return;
    this.count++; pad.cooldown = 0; me.mags.MISSILE.ammo = Math.max(2, me.mags.MISSILE.ammo);
    this.game.net.dispatch('player', { type: 'LAUNCH', kind: 'MISSILE', target: { kind: 'slot', index: 0 } });
  }
  finale() {
    const e = this.game.state.sides.enemy; let alive = e.tents.map((x, i) => (x.destroyed ? -1 : i)).filter((i) => i >= 0);
    if (!alive.length) { Object.assign(e.tents[1], { destroyed: false, hp: 1, damaged: false }); alive = [1]; }
    e.general = alive[Math.floor(Math.random() * alive.length)]; this.supply();
  }
  supply() { const m = this.game.state.sides.player.mags; for (const k of ['MISSILE', 'DRONE']) if (m[k].ammo < 1 && !m[k].restockLeft) m[k].ammo = 2; }

  // ---------- النهاية ----------
  end(won) {
    if (!won) { this.quit(); return; }
    this.stop();
    const done = el('div', 'screen'); done.id = 'coach-end';
    const box = el('div', 'confirm-card'), play = el('button', 'btn primary big', this.after === 'random' ? 'العب عشوائي' : this.after === 'online' ? 'العب مع صديق' : 'العب ضد البوت'), home = el('button', 'btn big', 'القائمة الرئيسية');
    box.append(el('h3', '', 'خلصت التدريب!'), el('p', '', 'لقيت القائد وعرفت كل شي. في الجولات الحقيقية العدو يهاجم ويدافع، فلا تنسى رادارك ودفاعك. وتقدر ترجع للتدريب أي وقت من الرئيسية.'), play, home);
    done.append(box); document.body.append(done); this.game.audio.victory();
    play.onclick = () => { done.remove(); this.game.endTraining(this.after || 'bot'); }; home.onclick = () => { done.remove(); this.game.endTraining(); };
    play.focus();
  }
  quit() { this.stop(); this.game.endTraining(this.after); }
  stop() { if (this.over) return; this.over = true; this.light([]); $('setup').removeEventListener('click', this.guard, true); Object.assign(this.game.setupScreen, this.mine); $('setup').classList.add('hidden'); this.card.remove(); this.dim.remove(); this.mark([]); for (const m of this.marks) m.remove(); document.body.classList.remove('training', 'coach-scene', 'coach-set'); this.game.speed = 1; store.set('7rb.trained', 'on'); }
}

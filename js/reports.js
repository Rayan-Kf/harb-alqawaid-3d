// أخبار الضربات: وش أصبت ووش أصابك.
// e: حدث الضربة من state.js (النتيجة ونوع المنصة ورقم الخانة أو الخيمة)
// H: الواجهة اللي تكتب الخبر، وaudio: صوت الفلوس إذا كسبت، وU: شاشة التجهيز عشان لقب الخصم.
// طلعت من main.js لأن الملف كبر، والكلام نفسه ما تغيّر.
// أنواع الخبر: good أخضر (ضربتك نجحت)، وbad أحمر (انضربت)، وwarn برتقالي (صمدت)، وinfo عادي.
// ضربة خيمتك أنت لها مشهدها من داخل الخيمة، فما توصل هنا.
import { GAME_RULES as R, TYPE_INFO } from './rules.js';
import { esc, TENT_NAMES } from './ui.js';

export function reportImpact(e, H, audio, U, S) {
  const mine = e.proj.owner === 'player';
  const tn = e.tent !== undefined ? TENT_NAMES[e.tent] : '';
  const pn = e.ptype ? TYPE_INFO[e.ptype].name : '';
  if (mine) {
    switch (e.result) {
      case 'platform': H.report(`💥 إصابة مباشرة! تم تدمير ${pn} للعدو (+${TYPE_INFO[e.ptype].bounty}⚡)`, 'good'); audio.cash(); break;
      case 'platform_damaged': H.report(`🔥 تمت إصابة ${pn} للعدو وتضررت`, 'good'); break;
      case 'air': H.report(`💥 تم تدمير مطار العدو${e.jetLost ? ' والطائرة اللي فيه' : ''} (+${R.AIR.BOUNTY}⚡)`, 'good'); audio.cash(); break;
      case 'air_damaged': H.report('🔥 تمت إصابة مطار العدو وتضرر', 'good'); break;
      case 'tent_empty': H.report(`💥 تم تدمير ${tn}، وطلعت فاضية (+${R.BOUNTY.EMPTY_TENT}⚡)`, 'good'); break;
      case 'tent_survived': H.report(`🛡 ${tn} صمدت! شكلها محصّنة`, 'warn'); break;
      case 'general': H.report(`🎯 تمت إصابة خيمة ${esc(U.foeTitle())}!`, 'good'); break;
      case 'ruins': H.report('الهدف كان مدمّر من قبل', 'info'); break;
    }
  } else {
    switch (e.result) {
      case 'platform': H.report(`💥 انضربت ${pn} حقتنا في الخانة ${e.slot + 1}`, 'bad'); if (e.ptype === 'RADAR' && !S.hasRadar('player')) H.report('📡 تم استهداف رادارنا! شف السما، واضغط على شاشته الخضراء قدّام الهدف عشان تصيده', 'warn'); break;
      case 'platform_damaged': H.report(`🔥 تضررت ${pn} حقتنا في الخانة ${e.slot + 1}`, 'bad'); break;
      case 'air': H.report(`💥 تدمّر مطارنا${e.jetLost ? ' والطائرة بداخله' : ''}`, 'bad'); break;
      case 'air_damaged': H.report('🔥 تضرر مطارنا', 'bad'); break;
      case 'tent_empty': H.report(`💥 انهدت ${tn}، ولكن بحمد الله لم يتضرر أحد`, 'bad'); break;
      case 'tent_survived': H.report(`🛡 ${tn} صمدت بفضل التحصين`, 'warn'); break;
      case 'general': H.report('☠ انضربت خيمتك!', 'bad'); break;
    }
    if ((e.result === 'platform' || e.result === 'air') && S.standing('player') === 1) H.report('⚠ باقي لنا شي واحد واقف! ابنِ بسرعة، إذا صارت قاعدتنا كلها ركام نخسر', 'bad');
  }
}

// صاروخ اعتراض انفجر بدون ما يصيب. الصيد بالعين يعلمك إذا كنت قريب، عشان تعدّل اللي بعدها
export function reportMiss(e, H, quiet) {
  const i = e.itc; if (!i || i.owner !== 'player') return;
  if (i.spot && !i.targetId) { H.report(i.near ? '❌ قريبة! عدّل شوي' : '❌ انفجر وما حوله هدف', 'warn'); return; }
  if (e.proj && e.proj.state === 'flying' && !quiet()) H.report('❌ صاروخ الاعتراض أخطأ، ما زال هناك تهديد!', 'warn');
}

// قواعد اللعبة: كل الأرقام في مكان واحد، وكل النصوص في الواجهة تقرأ منها.
import { DUO } from './layout.js';
// أيقونات مرسومة بدل الإيموجي، شكلها واحد على كل الأجهزة
const I = (d, extra = '') => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/>${extra}</svg>`;
const F = 'fill="currentColor" stroke="none"';
export const ICONS = {
  missile: I('M2 17h15l3-3h-6M4 20h12', `<circle cx="5.5" cy="20" r="1.6" ${F}/><circle cx="14.5" cy="20" r="1.6" ${F}/><path ${F} d="M5 14 15.5 5.2c1.6-1.3 4-2 5.5-2-.2 1.6-1.2 3.6-2.7 4.900L8 16.800z"/>`),
  drone: I('M12 21v-3M9.5 21h5', `<path ${F} d="M12 2.5 21.5 16v2.500L12 16.5 2.5 18.500V16z"/>`),
  radar: I('M4 5c0 8 6 13 14 13M4 5l14 13M11 11.5 16 6.500M9 21h9M13 17.500V21', `<circle cx="16.5" cy="6" r="1.7" ${F}/><path d="M16.5 2.500a3.5 3.5 0 0 1 3.5 3.5"/>`),
  shield: I('M3 18h18M5 18v2.500M19 18v2.500M6 15l2.5 3h7', `<path ${F} d="m6 13 9-8 1.8 2-9 8zM9.5 16.500l9-8 1.8 2-7 6.200z"/>`),
  jet: I('M12 2v0', `<path ${F} d="M12 1.8c.9 1.3 1.3 3 1.3 5v2.600l8 5.200v2.200l-8-2.300-.5 4 2.700 1.900v1.400L12 20.900l-3.500.9v-1.400l2.700-1.900-.5-4-8 2.300v-2.200l8-5.200V6.800c0-2 .4-3.700 1.300-5z"/>`),
  plus: I('M12 6v12M6 12h12'), lock: I('M7 11V8a5 5 0 0 1 10 0v3M5.5 11h13v9h-13z'),
  build: I('M5 21V7M19 21V7M5 8h14M5 14h14M5 14l14-6M5 21l14-7'),
  ruin: I('M3 20h18M5 20l2-6 3 2 2-7 3 5 2-2 2 8', '<path d="M10 5c-1-1 0-2 1-2.500M15 6c1-1 .5-2 0-3"/>'),
  free: I('M3 7h11v10H3zM14 11l6-3v8l-6-3'), home: I('M12 4 2.5 19h19zM12 4v0M9.5 19l2.5-5 2.5 5'),
  target: I('M12 2v5M12 17v5M2 12h5M17 12h5', '<circle cx="12" cy="12" r="6.5"/>'),
  map: I('m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14'), cine: I('M3 9h18v11H3zM3 9l1-4.5 17 0L21 9M8 4.5 7 9M13.5 4.500l-1 4.500M19 4.5 18 9'),
};

// ألوان الأعلام. نفس اللون ما يتكرر بين اللاعبين
export const FLAG_COLORS = [
  { id: 'blue', name: 'أزرق', hex: 0x2f74d8 }, { id: 'red', name: 'أحمر', hex: 0xd13a2a },
  { id: 'green', name: 'أخضر', hex: 0x2f9e4f }, { id: 'yellow', name: 'أصفر', hex: 0xe8c22e },
  { id: 'orange', name: 'برتقالي', hex: 0xe5781e }, { id: 'purple', name: 'بنفسجي', hex: 0x8445c9 },
  { id: 'white', name: 'أبيض', hex: 0xe9e9e4 }, { id: 'black', name: 'أسود', hex: 0x1c1d20 },
];

export const SIDES = ['player', 'enemy'];

export const TYPES = {
  MISSILE_LAUNCHER: 'MISSILE_LAUNCHER',
  DRONE_PAD: 'DRONE_PAD',
  RADAR: 'RADAR',
  AIR_DEFENSE: 'AIR_DEFENSE',
};

export const TYPE_INFO = {
  MISSILE_LAUNCHER: { name: 'منصة صواريخ', short: 'صواريخ', icon: ICONS.missile, bounty: 30, morale: 5 },
  DRONE_PAD: { name: 'منصة مسيّرات', short: 'مسيّرات', icon: ICONS.drone, bounty: 20, morale: 3 },
  RADAR: { name: 'رادار', short: 'رادار', icon: ICONS.radar, bounty: 25, morale: 4 },
  AIR_DEFENSE: { name: 'بطارية دفاع جوي', short: 'دفاع جوي', icon: ICONS.shield, bounty: 30, morale: 5 },
};

export const GAME_RULES = {
  MIN_MINUTES: 1, MAX_MINUTES: 30, // اللاعب يختار أي مدة بينهم
  DEFAULT_MINUTES: 8,
  DOUBLE_INCOME_LAST: 180,      // آخر 3 دقايق الدخل مضاعف، وفي الجولات القصيرة يبدأ أبدر شوي
  BATTLEFIELD_KM: 260,

  SLOTS: DUO ? 12 : 6,                     // خانات القاعدة
  EXPANSION_SLOTS: DUO ? 0 : 1,           // الخانة السابعة بالتوسيع
  START_PLATFORMS: DUO ? 6 : 4, // في 2 ضد 2 لكل قائد
  MAX_PER_TYPE: DUO ? 6 : 2, // في 2 ضد 2: ثلاث لكل قائد
  TENTS: DUO ? 5 : 3,
  MAX_FORTIFIED_TENTS: DUO ? 3 : 2,

  ECONOMY: {
    START: 160,
    INCOME: 4,
    INCOME_DOUBLE: 8,
    CAP: 999,
  },

  BOUNTY: {
    EMPTY_TENT: 10,
    INTERCEPT_DRONE: 5,
    INTERCEPT_MISSILE: 10,
    DAMAGE_JET: 10,
    SHOOT_JET: 25,
  },

  MORALE: {
    START: 100,
    EMPTY_TENT: 2,
    FORTIFIED_SURVIVED: 1,
    SHOOT_JET: 3,
    INTERCEPT_MISSILE: 1,       // صد صاروخ يرفع، وصد المسيّرة ما يغيّر
  },

  COSTS: {
    BUILD: 120,
    REBUILD: 80,                // إعادة بناء الركام أرخص من منصة جديدة
    EXPAND: 150,
    FORTIFY: [40, 60],          // مستوى 1، مستوى 2
    RADAR: [0, 85, 135],        // سعر الوصول لكل مستوى
    BATTERY_CAPACITY: 100,
    BATTERY_RELOAD: 100,
    LAUNCH_SPEED: 100,
    MAGAZINE: [0, 100, 150],
  },

  BUILD_SECONDS: 20,
  RUSH: 3,                      // التسريع: تدفع نفس السعر مرة ثانية ويصير البناء أو التصليح أسرع 3 مرات، ومرة وحدة لكل عملية

  WEAPONS: {
    MISSILE: { flight: 6.5, cooldown: 10.0, restock: 10, apex: 70, damage: 2, interceptChance: 0.55, highAltitude: true },
    DRONE: { flight: 14.0, cooldown: 6.0, restock: 8, altitude: 5, damage: 1, interceptChance: 0.75, highAltitude: false },
    JET: { interceptChance: 0.28, strikeAt: 12, damage: 0 },   // الطيارة نفسها ما تضر، قنبلتها هي اللي تضر
    BOMB: { flight: 1.1, damage: 3 },
  },
  // المطار الحربي: خلف القاعدة، ما ياخذ خانة، وفيه طيارة وحدة
  AIR: {
    OPEN_AT: 60,                // ما ينفتح إلا بعد أول دقيقة
    PRICE: 200, BUILD: 30, REBUILD: 120, HP: 3, BOUNTY: 40, MORALE: 6,
    SORTIE: 50,                 // سعر الطلعة
    PREP: 35,                   // تجهيز بعد كل طلعة سليمة
    REPAIR: 45,                 // تصليح إذا انعطبت
    NEW_JET: 120, NEW_JET_WAIT: 60,
    JET_HP: 2,                  // الإصابة الأولى تعطبها فترجع، والثانية تسقطها
  },
  LAUNCH_SPEED_FACTOR: 0.75,    // تطوير منصة الإطلاق يقلل الوقت بين الإطلاقات

  // في 2 ضد 2 المخزن مشترك بين اثنين، فأكبر، وسعر الحبة قريب من العادي
  MAGAZINE: DUO ? {
    START: { MISSILE: 6, DRONE: 8 },
    MISSILE: { capacity: [6, 9, 12], refill: [115, 160, 205] },
    DRONE: { capacity: [8, 12, 16], refill: [80, 113, 146] },
  } : {
    START: { MISSILE: 4, DRONE: 6 }, // ذخيرة البداية
    MISSILE: { capacity: [4, 6, 8], refill: [80, 110, 140] },
    DRONE: { capacity: [6, 9, 12], refill: [60, 85, 110] },
  },

  BATTERY: {
    CAPACITY: [6, 8],
    RELOAD: [4.5, 3.2],         // ثانية لكل صاروخ اعتراض
    INTERCEPTOR_FLIGHT: 1.3,
    JET_CHASE_SPEED: 60,        // كم بالثانية وهو يلحق الطيارة، فكل ما كانت أبعد تأخر
    DOUBLE_TAP_MIN: 3,          // الآلي يطلق صاروخين على البالستي إذا عنده 3 جاهزة أو أكثر
    MISS_OFFSET: [8, 12],
  },

  // الصيد بالعين: إذا راح الرادار تضغط على شاشته قدّام الهدف، والصاروخ ينفجر في المكان اللي ضغطته
  AIM: {
    REACH: 130,                 // كم من وسط القاعدة
    RADIUS: { MISSILE: 26, DRONE: 14, JET: 20 }, // كم تقدر تغلط، والأسرع له مساحة أكبر
    BEST: 0.95, EDGE: 0.5,      // نسبة الإصابة في وسط الدائرة وعلى طرفها
    JET: 0.5,                   // الطيارة تراوغ، فالنسبة تنزل للنص
    EYE: { MISSILE: 215, DRONE: 125, JET: 130 }, // من كم كيلو يلمحه الروبوت في السما
    LOCK: 0.6,                  // بعد كم من رحلته يدوّر على هدف حوله
  },

  RADAR: {
    RANGE: [115, 190, 270],     // كم حسب المستوى
    SECOND_BONUS: 1.25,         // رادارين شغالين يزيدون المدى 25%
    JET_LEAVES: 33,             // الطيارة تنكشف من نفس مدى الرادار حسب مستواه، وأبدر شي بعد ما تعدي حد قاعدتها (مستوى 3)
    JET_RANGE: [95, 115, 135], // بس الدفاع ما يوصلها إلا من هالمدى لأنها سريعة، والتطوير يفيد شوي
    JET_SECOND: 1.08,           // ورادار ثاني يزيدها بسيط
    OPTICAL_RANGE: 60,          // إذا انضربت كل الرادارات
    DRONE_FACTOR: 0.6,          // المسيّرة تنكشف متأخر
  },

  TENT_HP: [1, 2, 3],           // عادية، محصّنة 1، محصّنة 2
  PLATFORM_HP: 2,               // المسيّرة تضرّ المنصة، والصاروخ يدمّرها

  // spot: كم مرة ينتبه للي جاي عليه وراداره طايح. miss: كم يغلط بالكيلو وهو يصيد بالعين
  // hand: كم ثانية تاخذ الضغطة. look: كم ياخذ يفتح القمر الصناعي ويختار الهدف. read: كم مرة يعرف السلاح من سرعته بدون رادار متطور. drop: كم مرة يترك هجمته عشان يدافع
  BOT: {
    training: { name: 'تدريب', reaction: [2, 3], fooled: 0.5, salvo: 0, fakeFortify: 0, adapt: false, think: [3.5, 5.5], hand: [1, 1.7], look: [2.6, 4], read: 0.5, drop: 0.2, spot: 0.5, miss: 34 },
    field: { name: 'ميداني', reaction: [1, 2], fooled: 0.25, salvo: 0.5, fakeFortify: 0.5, adapt: false, think: [2.5, 4.0], hand: [0.6, 1.1], look: [1.7, 2.6], read: 0.75, drop: 0.55, spot: 0.75, miss: 32 },
    elite: { name: 'نخبة', reaction: [0.5, 1], fooled: 0.1, salvo: 1, fakeFortify: 1, adapt: true, think: [1.6, 2.8], hand: [0.4, 0.75], look: [1.1, 1.8], read: 0.9, drop: 0.85, spot: 0.85, miss: 24 },
  },
};

export function fmtTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export const toArabicDigits = (v) => String(v);

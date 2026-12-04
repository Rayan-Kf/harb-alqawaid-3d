// قواعد اللعبة: كل الأرقام في مكان واحد، وكل النصوص في الواجهة تقرأ منها.
export const SIDES = ['player', 'enemy'];

export const TYPES = {
  MISSILE_LAUNCHER: 'MISSILE_LAUNCHER',
  DRONE_PAD: 'DRONE_PAD',
  RADAR: 'RADAR',
  AIR_DEFENSE: 'AIR_DEFENSE',
};

export const TYPE_INFO = {
  MISSILE_LAUNCHER: { name: 'منصة صواريخ', short: 'صواريخ', icon: '🚀', bounty: 30, morale: 5 },
  DRONE_PAD: { name: 'منصة مسيّرات', short: 'مسيّرات', icon: '✈', bounty: 20, morale: 3 },
  RADAR: { name: 'رادار', short: 'رادار', icon: '📡', bounty: 25, morale: 4 },
  AIR_DEFENSE: { name: 'بطارية دفاع جوي', short: 'دفاع جوي', icon: '🛡', bounty: 30, morale: 5 },
};

export const GAME_RULES = {
  MATCH_SECONDS: 480,           // 8 دقايق
  DOUBLE_INCOME_AT: 300,        // آخر 3 دقايق الدخل مضاعف
  SETUP_SECONDS: 60,            // مؤقت شاشة التجهيز
  BATTLEFIELD_KM: 260,

  SLOTS: 6,                     // خانات القاعدة
  EXPANSION_SLOTS: 1,           // الخانة السابعة بالتوسيع
  START_PLATFORMS: 4,
  MAX_PER_TYPE: 2,
  TENTS: 5,
  MAX_FORTIFIED_TENTS: 3,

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
  },

  MORALE: {
    START: 100,
    EMPTY_TENT: 2,
    FORTIFIED_SURVIVED: 1,
    INTERCEPT_MISSILE: 1,       // صد صاروخ يرفع، وصد المسيّرة ما يغيّر
  },

  COSTS: {
    BUILD: 120,
    EXPAND: 150,
    FORTIFY: [40, 60],          // مستوى 1، مستوى 2
    RADAR: [0, 85, 135],        // سعر الوصول لكل مستوى
    BATTERY_CAPACITY: 100,
    BATTERY_RELOAD: 100,
    LAUNCH_SPEED: 100,
    MAGAZINE: [0, 100, 150],
  },

  BUILD_SECONDS: 20,

  WEAPONS: {
    MISSILE: { flight: 6.5, cooldown: 10.0, restock: 10, apex: 62, damage: 2, interceptChance: 0.65, highAltitude: true },
    DRONE: { flight: 14.0, cooldown: 6.0, restock: 8, altitude: 5, damage: 1, interceptChance: 0.85, highAltitude: false },
  },
  LAUNCH_SPEED_FACTOR: 0.75,    // تطوير منصة الإطلاق يقلل الوقت بين الإطلاقات

  MAGAZINE: {
    START: { MISSILE: 4, DRONE: 6 }, // ذخيرة البداية
    MISSILE: { capacity: [4, 6, 8], refill: [80, 110, 140] },
    DRONE: { capacity: [6, 9, 12], refill: [60, 85, 110] },
  },

  BATTERY: {
    CAPACITY: [6, 8],
    RELOAD: [3.5, 2.5],         // ثانية لكل صاروخ اعتراض
    INTERCEPTOR_FLIGHT: 1.3,
    DOUBLE_TAP_MIN: 3,          // الآلي يطلق صاروخين على البالستي إذا عنده 3 جاهزة أو أكثر
    MISS_OFFSET: [8, 12],
  },

  RADAR: {
    RANGE: [115, 190, 270],     // كم حسب المستوى
    OPTICAL_RANGE: 40,          // إذا انضربت كل الرادارات
    DRONE_FACTOR: 0.6,          // المسيّرة تنكشف متأخر
  },

  TENT_HP: [1, 2, 3],           // عادية، محصّنة 1، محصّنة 2
  PLATFORM_HP: 2,               // المسيّرة تضرّ المنصة، والصاروخ يدمّرها

  BOT: {
    training: { name: 'تدريب', reaction: [2, 3], fooled: 0.5, salvo: 0, fakeFortify: 0, adapt: false, think: [3.5, 5.5] },
    field: { name: 'ميداني', reaction: [1, 2], fooled: 0.25, salvo: 0.5, fakeFortify: 0.5, adapt: false, think: [2.5, 4.0] },
    elite: { name: 'نخبة', reaction: [0.5, 1], fooled: 0.1, salvo: 1, fakeFortify: 1, adapt: true, think: [1.6, 2.8] },
  },
};

export function fmtTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export const toArabicDigits = (v) => String(v);

// كل أمر في اللعبة يمر من هنا. اليوم ينفّذ محلياً ضد البوت،
// وفي مرحلة الأونلاين يتحول الإرسال للسيرفر بدون ما نغيّر باقي الكود.
export const ACTION_TYPES = {
  SETUP: 'SETUP',
  LAUNCH: 'LAUNCH',
  RESTOCK: 'RESTOCK',
  BUILD: 'BUILD',
  EXPAND: 'EXPAND',
  UPGRADE: 'UPGRADE',
  FORTIFY: 'FORTIFY',
  INTERCEPT: 'INTERCEPT',
  AIM: 'AIM',
  AIRFIELD: 'AIRFIELD',
  BUY_JET: 'BUY_JET',
  RUSH: 'RUSH',
  SURRENDER: 'SURRENDER',
  // 2 ضد 2
  REVIVE: 'REVIVE',
  TENT: 'TENT',
  GIVE: 'GIVE',
  PING: 'PING',
};

export class NetworkSyncManager {
  constructor(state, { mode = 'local' } = {}) {
    this.state = state;
    this.mode = mode;
    this.listeners = [];
    this.log = [];
  }

  onResult(fn) { this.listeners.push(fn); }

  // who: أي قائد في الفريق، في 2 ضد 2 بس
  dispatch(side, action, who) {
    if (!ACTION_TYPES[action.type]) return { ok: false, reason: 'أمر غير معروف' };
    // الوضع المحلي: الجهاز نفسه يحكم. في الأونلاين: السيرفر يحكم ويرسل النتيجة للطرفين.
    const result = this.state.apply(side, action, who);
    this.log.push({ t: this.state.time, side, action, ok: result.ok });
    for (const fn of this.listeners) fn(side, action, result, who);
    return result;
  }
}

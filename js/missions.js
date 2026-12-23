// المهام اليومية: السيرفر يختار ثلاث كل يوم ويحسب التقدم، وهنا الكلام والشكل بس.
// نفس الأرقام في دالة app.missions في supabase/accounts.sql، ولو ضفت مهمة هناك اكتب كلامها هنا.
// اليوم يبدأ من نص الليل بتوقيت السعودية، وكل يوم وحدة من كل نوع: فوز ولعب، ثم هجوم، ثم دفاع.
// الجائزة تنضاف لحالها أول ما تكمل المهمة، فما فيه زر استلام. والجولة اللي أقل من نص دقيقة ما تنحسب.
// goal الهدف، وhave كم سويت منه اليوم، وreward العملات.
// اللاعب اللي بدون حساب يشوف مثال ثابت، لأن ما فيه مكان نحفظ فيه تقدمه.
// رسمة العملة هنا وحدة، وتستخدمها صفحة القاعدة وشاشة النتيجة بعد.
const TEXT = {
  win1: 'اربح جولة وحدة', win2: 'اربح جولتين', play3: 'العب 3 جولات', plat3: 'دمّر 3 منصات للعدو', plat6: 'دمّر 6 منصات للعدو', tent2: 'دمّر خيمتين للعدو',
  stop5: 'صدّ 5 صواريخ أو مسيّرات', stop12: 'صدّ 12 صاروخ أو مسيّرة', jet1: 'أصب طيارة للعدو',
};
export const missionText = (id) => TEXT[id] || 'مهمة اليوم';
export const money = (n) => Number(n || 0).toLocaleString('en-US');
export const COIN = '<svg class="coin gold" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11"/><circle cx="12" cy="12" r="8.4"/><path d="m12 5.6 1.8 3.9 4.3.5-3.2 2.9.9 4.2-3.8-2.1-3.8 2.1.9-4.2-3.2-2.9 4.3-.5z"/></svg>';
const SHOWN = [{ id: 'win1', goal: 1, have: 0, reward: 2000 }, { id: 'plat3', goal: 3, have: 0, reward: 1000 }, { id: 'stop5', goal: 5, have: 0, reward: 500 }]; // بدون حساب: مثال

export function renderMissions(box, list) {
  box.replaceChildren(...(list || SHOWN).map((m) => {
    const li = document.createElement('li'), done = m.have >= m.goal; li.className = done ? 'done' : '';
    li.innerHTML = `<span>${missionText(m.id)}</span><small>${done ? 'خلصت' : `${m.have}/${m.goal}`}</small><b>${COIN}+${money(m.reward)}</b><i style="width:${(m.have / m.goal) * 100}%"></i>`;
    return li;
  }));
}

// في شاشة النتيجة: عملات الجولة، والمهام اللي خلصت فيها
export function renderEarned(box, r) {
  const rows = r?.coins ? [['عملات الجولة', r.coins], ...(r.done || []).map((m) => [`خلصت مهمة: ${missionText(m.id)}`, m.reward])] : [];
  box.classList.toggle('hidden', !rows.length);
  box.replaceChildren(...rows.map(([text, n], i) => { const p = document.createElement('p'); p.className = i ? 'task' : ''; p.innerHTML = `<span>${text}</span><b>${COIN}+${money(n)}</b>`; return p; }));
}

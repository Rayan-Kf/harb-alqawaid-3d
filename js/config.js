// إعدادات السيرفر. رابط المشروع والمفتاح العام (anon أو publishable) من Supabase.
// المفتاح العام مصمم يكون مكشوف في الكود. لا تحط هنا المفتاح السري (service_role) أبداً.
export const ONLINE = {
  supabaseUrl: 'https://mduhlkvyubdjidhatjgh.supabase.co',
  supabaseKey: 'sb_publishable_gAT4dj2akL1Wae-7qqYVmA_m3-m5g4W',
};

export const hasServer = () => !!(ONLINE.supabaseUrl && ONLINE.supabaseKey);

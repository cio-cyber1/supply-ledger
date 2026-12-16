/* ===== Bulut baglanti ayarlari =====
   Bu dosya acik kaynak depoda tutulur; gercek bir Supabase adresi ya da
   anahtari BURAYA YAZILMAZ. Kendi projeniz icin asagidaki iki alani doldurun:
     - url: Supabase proje adresi (Project Settings > API)
     - anonAnahtar: "anon" (public) anahtar. service_role anahtari ASLA yazilmaz.
   Iki alan da bossa uygulama yalnizca yerel modda calisir; bulut ozellikleri
   "bu surumde ayarli degil" mesaji verir ve hicbir ag istegi yapilmaz.

   Veriyi koruyan sey anon anahtar degil, veritabanindaki satir duzeyi
   guvenlik (RLS) kurallaridir.                                              */

export const BULUT_AYAR = {
  url: '',
  anonAnahtar: '',
  gorselKovasi: 'urun-gorselleri'
};

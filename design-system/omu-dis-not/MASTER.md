# OMÜ Diş Not — tasarım sistemi

Kaynak: https://github.com/nextlevelbuilder/ui-ux-pro-max-skill

## Araştırma
- `student grade calculator minimal dashboard --design-system`: Minimalism & Swiss Style; net tipografik hiyerarşi, ızgara, hafif etkileşimler.
- `education learning --domain color`: LMS eğitim paleti; turkuaz vurgular.
- `forms client components --stack nextjs`: etkileşimli hesaplayıcı ayrı client component.
- Rehberin erişilebilirlik, mobil düzen, odak görünürlüğü ve azaltılmış hareket kuralları uygulandı.

## Projeye uyarlama
- Kullanıcı isteği: sayfa arka planı aynı kalır (açık: `bg-zinc-50`, koyu: `bg-black`).
- Inter fontu ve metadata korunur. Yeni font/animasyon kütüphanesi eklenmez.
- Masaüstü: ders paneli + sağ sonuç paneli. Mobil: tek sütun.
- Renkler: nötr yüzeyler, turkuaz etkileşimler, koyu yeşil sonuç kartı, açık yeşil final hedefi.
- Hesaplama ve depolama kuralları `src/lib/ders-bloklari.ts` üzerinden devam eder.
- Renk tokenları ve responsive kurallar: `src/components/GradeCalculator.module.css`.
- Minimum 44 px kontroller; etiketli not alanları; 0–100 aralığı; görünür klavye odağı.
- Henüz not yokken sonuçlar `—`; kısmi girişte açıklayıcı durum metni.
- Footer resmî araç olmadığı bilgisini içerir.

## Geri dönüş
Önceki tasarım: `backup/tasarim-yenileme-oncesi` dalı, `41ab2df` commit'i.

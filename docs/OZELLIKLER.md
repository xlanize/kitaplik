# Kitap Takip Uygulamaları – Özellik Notları

Literatürdeki/piyasadaki yaygın kitap takip uygulamalarının incelenmesi ve bu projeye alınan özellikler.

## İncelenen uygulamalar

| Uygulama | Öne çıkan özellikler |
|---|---|
| **Goodreads** | Raflar (Okunacak / Okunuyor / Okundu + özel raflar), 5 yıldız puan, inceleme, yıllık okuma hedefi (Reading Challenge), ilerleme güncellemesi (sayfa/%), alıntılar, "Year in Books" özeti, CSV dışa aktarma |
| **The StoryGraph** | Yarım/çeyrek yıldız, ruh hali (mood) ve tempo etiketleri, içerik uyarıları, DNF (yarım bırakıldı) durumu, detaylı istatistik grafikleri (tür, sayfa, ay), okuma günlüğü (journal), Goodreads içe aktarma |
| **Bookly** | Okuma seansı zamanlayıcısı, okuma hızı (sayfa/saat), günlük seri (streak), takvim, alıntı/düşünce kaydı, aylık-yıllık raporlar |
| **Libib / BookBuddy / Handy Library** | ISBN barkod tarama, kişisel envanter (sahip olunan kitaplar), ödünç verme takibi (kime, ne zaman), konum/raf, format (basılı/e-kitap/sesli) |
| **Literal / Fable** | Görsel kitaplık, alıntı paylaşımı, favoriler, liste/kitap kulübü |
| **Otium Library / Marked Hours (referans görseller)** | Sanal raf görünümü (kapak / sırt), raf başına gruplama (puan, tür, format, ruh hali, "spice", tropes), dekorlu raflar, üst istatistik şeridi, yıllık "Wrap-Up" panosu, okuma serisi takvimi |
| **Google Sheets şablonları (referans)** | Kitap veritabanı tablosu, alışkanlık takibi, alıntı sayfası, ay/yıl grafikleri |

## Bu projede uygulananlar

- [x] Durumlar: Okunacak, Okunuyor, Okundu, Yarım Bırakıldı (DNF), İstek Listesi
- [x] Yarım yıldız puanlama, inceleme, favori, "spice" (🌶) puanı
- [x] Tür, etiket/özel raf (trope, ruh hali vb.), format, dil, seri + seri no, yayınevi, yıl
- [x] Sanal kitaplık: **kapak** ve **sırt** görünümü, S/M/L boyut, her raf için gruplama seçimi (durum, tür, puan, format, yazar, etiket, ruh hali, yıl, dil)
- [x] Üst istatistik şeridi (toplam, okunma %, şu an okunan, okunacak, favori, tür sayısı)
- [x] Google Books + Open Library ile arama, ISBN barkod tarama (kamera), elle ekleme, kapak fotoğrafı çekme
- [x] İlerleme takibi (sayfa / %), okuma seansları (sayfa + dakika), **okuma zamanlayıcısı**
- [x] Okuma serisi takvimi (o gün okunan kitabın kapağı), mevcut / en iyi seri
- [x] Yıllık okuma hedefi ve ilerleme halkası
- [x] Yıllık özet: biten kitap, sayfa, ortalama puan, okuma süresi, aylara göre, puan dağılımı, durum dağılımı, en çok okunan tür/yazar/ay/format, tür rafı
- [x] Alıntılar (sayfa no ile), alıntı arama
- [x] Ödünç verme takibi (kime / tarih)
- [x] Tablo (veritabanı) görünümü: arama, filtre, sıralama
- [x] Temalar: Gece (lacivert), Pembe, Bordo
- [x] Çevrimdışı çalışma (cihazda IndexedDB), Google Sheets ile ortak senkronizasyon
- [x] JSON yedek al/geri yükle, Goodreads CSV içe aktarma, CSV dışa aktarma
- [x] PWA: telefona "uygulama olarak" kurulabilir

## İleride eklenebilecekler

- Kitap kulübü / çoklu kullanıcı profilleri
- Okuma önerileri (benzer tür/yazar)
- Bildirim ile günlük okuma hatırlatıcısı

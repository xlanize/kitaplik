# 📚 Kitaplık

Kişisel kitaplık ve okuma takip uygulaması. Sunucu gerektirmez: PC'de ve telefonda tarayıcıda çalışır,
telefona uygulama gibi kurulabilir (PWA), verileri **Google Sheets** üzerinden cihazlar arasında ortak tutar.

Özellik listesi ve incelenen uygulamalar: [docs/OZELLIKLER.md](docs/OZELLIKLER.md)

## Hızlı başlangıç

```bash
npm start            # http://localhost:5173  (bağımlılık yok, npm install gerekmez)
```

Konsolda bir de **"Ağ (telefon)"** adresi çıkar (ör. `http://192.168.1.20:5173`). Aynı Wi-Fi'deki telefondan
bu adresi açabilirsiniz. Node bile istemezseniz `index.html` dosyasına çift tıklamak da yeterlidir
(bu durumda çevrimdışı önbellek ve kamera ile barkod tarama çalışmaz).

İlk denemede **Ayarlar → Örnek kitaplar ekle** ile uygulamayı dolu hâliyle görebilirsiniz.

## Google Sheets ile ortak kayıt

Veriler her cihazda yerel olarak (IndexedDB) tutulur; bir Google Sheet'e bağlandığınızda tüm cihazlar aynı
veriyi paylaşır. Çevrimdışıyken yapılan değişiklikler bağlantı gelince gönderilir. Çakışmada en son düzenleme kazanır.

1. Google Drive'da yeni bir **Google E-Tablo** oluşturun.
2. **Uzantılar → Apps Komut Dosyası**'nı açın, içeriği silip [`apps-script/Code.gs`](apps-script/Code.gs) dosyasını yapıştırın, kaydedin.
3. **Dağıt → Yeni dağıtım → Web uygulaması**
   - Şu kullanıcı olarak çalıştır: **Ben**
   - Erişimi olanlar: **Herkes**
4. İzinleri onaylayın, verilen `https://script.google.com/macros/s/.../exec` URL'sini kopyalayın.
5. Uygulamada **Ayarlar → Google Sheets** bölümüne yapıştırıp "Kaydet ve eşitle"ye basın. Her cihazda aynısını yapın.
6. (Önerilir) `Code.gs` içindeki `SECRET` değerine bir parola yazın, **Dağıtımları yönet → Düzenle → Yeni sürüm** ile
   yeniden dağıtın ve aynı parolayı Ayarlar'a girin. URL'yi bilen biri parola olmadan verilere erişemez.

Sheet'te `books`, `sessions`, `quotes`, `settings` sayfaları otomatik oluşur; her kitap bir satırdır.
Tabloyu doğrudan Sheets'te de okuyabilir/filtreleyebilirsiniz (elle düzenlerken `updatedAt` değerini büyütmeyi unutmayın,
yoksa cihazlardaki daha yeni sürüm üstüne yazar).

## Ücretsiz yayınlama (önerilen)

Uygulama tamamen statik dosyalardan oluştuğu için ücretsiz hosting'lere doğrudan konabilir. HTTPS ile
yayınlamak telefonda **kamera ile barkod tarama**, **"Ana ekrana ekle"** ve **çevrimdışı çalışma** özelliklerini açar.

| Seçenek | Nasıl | Not |
|---|---|---|
| **GitHub Pages** (önerilen) | Repo oluştur → dosyaları yükle → Settings → Pages → Branch: `main` / root | Ücretsiz, HTTPS, `kullanici.github.io/kitaplik` |
| **Cloudflare Pages** | Repo bağla ya da klasörü sürükle-bırak, build komutu yok | Ücretsiz, hızlı CDN |
| **Netlify** | app.netlify.com/drop sayfasına klasörü sürükle-bırak | En hızlı kurulum |
| **Vercel** | Repo bağla, framework: "Other" | Ücretsiz hobi planı |

Veri sitede değil Google Sheet'inizde durduğu için, siteyi herkes açsa bile Sheets URL'nizi ve parolanızı
bilmeyen kimse kitaplığınızı göremez (her ziyaretçi kendi tarayıcısında boş kitaplıkla başlar).

### Alternatif veri tabanları

Google Sheets en basit yoldur. Daha fazlası gerekirse ücretsiz katmanlı seçenekler:
**Firebase Firestore** (gerçek zamanlı senkron, Google ile giriş), **Supabase** (PostgreSQL + kimlik doğrulama).
Senkronizasyon kodu `js/store.js` içindeki `sync()` fonksiyonunda toplandığından arka uç değiştirmek kolaydır.

## Dosya yapısı

```
index.html             Uygulama kabuğu
css/style.css          Stil ve temalar (Gece, Pembe, Bordo, Adaçayı)
js/util.js             Yardımcılar, ikonlar, modal
js/store.js            Yerel veri (IndexedDB) + Sheets senkronizasyonu
js/api.js              Google Books / Open Library araması, barkod tarayıcı
js/book.js             Kitap detayı, formlar, zamanlayıcı
js/views.js            Sayfalar: Kitaplık, Liste, Takvim, Özet, Alıntılar, Ayarlar
js/app.js              Yönlendirme ve başlatma
apps-script/Code.gs    Google Sheets arka ucu
server.js              Bağımlılıksız yerel sunucu (npm start)
sw.js, manifest        PWA (çevrimdışı + kurulabilir)
```

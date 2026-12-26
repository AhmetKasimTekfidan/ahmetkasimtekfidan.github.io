<div align="center">

# Iconium

**Ahmet Kasım Tekfidan'ın oynanabilir piksel portfolyosu**

[**Siteyi aç → ahmetkasimtekfidan.github.io**](https://ahmetkasimtekfidan.github.io)

![Ateş, yıldırım ve barut büyüleri altından yapılmış Iconium yazısına çarpıyor](gorseller/giris.gif)

</div>

Burası bir portfolyo: projeler, ödüller, sertifikalar ve bağlantılar normal bir web sayfasındaki gibi okunur. Arkasında ise her pikseli yanan, akan ve yıkılan bir dünya var. Yazılı kartlar o dünyanın katı parçalarıdır; kum üstlerinde birikir, su kenarlarından akar, patlama onları sarsar.

- **Bağımlılık yok.** Oyun motoru, kütüphane ve derleme adımı kullanılmadı: HTML, CSS, JavaScript ve WebGL2.
- **Oyun zorunlu değil.** Bütün bilgilere oynamadan ulaşılır.
- **Kalıcı hasar yok.** Yıkılan dünya bir süre sonra kendini onarır.

## Nasıl oynanır?

| Tuş | Ne yapar? |
|---|---|
| <kbd>A</kbd> <kbd>D</kbd> | Yürür, araçtayken sürer |
| <kbd>W</kbd> | Uçar, araçtayken zıplar |
| <kbd>1</kbd> – <kbd>8</kbd> | Büyü seçer |
| Fare tıklaması | Büyüyü imlece doğru yapar |
| <kbd>E</kbd> | Mum yakar, araca biner ve iner |
| <kbd>P</kbd> | Oyunu duraklatır |

Telefonda boş bir yere dokunmak yeterli. Amaç altı bölümdeki altı mumu yakmak.

| Büyü | Etkisi |
|---|---|
| Ateş | Ahşabı ve petrolü tutuşturur, buzu eritir |
| Su | Yangını söndürür, erimiş metali taşlaştırır |
| Yıldırım | Altın devrelerden ilerler, araçları şarj eder |
| Petrol | Akar, birikir ve kolayca tutuşur |
| Barut | Taşı deler, çevresini sarsar |
| Lidar | Yüzeyleri nokta nokta çizer, saklananları gösterir |
| Buz | Suyu üstünde yürünen buza çevirir |
| Çekim | Tozu ve sıvıyı toplar, bırakınca fırlatır |

## Dünya

Sayfa aşağı kaydıkça bir katedralin avlusundan Zonguldak'ın kömür madenine, oradan da dökümhaneye inilir.

| Bölüm | Mekân | Orada ne var? |
|---|---|---|
| Giriş | Avlu | Altın piksellerden yazılmış başlık |
| Hakkımda | Nef | Vitray ve ahşap sıralar |
| Projeler | Maden atölyesi | Sürülebilen The Gaca, kendi giden O Gaca |
| Ödüller | Altar | Altın retablo |
| Sertifikalar | Sarnıç | Su |
| İletişim | Dökümhane | Erimiş metal ve Cüruf Golemi |

<table>
<tr>
<td width="50%"><img src="gorseller/maden.jpg" alt="Maden bölümünde proje kartının altında The Gaca ve O Gaca araçları"></td>
<td width="50%"><img src="gorseller/dokumhane.jpg" alt="Dökümhanede iletişim kartlarının altında uyanmış Cüruf Golemi"></td>
</tr>
<tr>
<td align="center"><b>Maden:</b> The Gaca ve O Gaca</td>
<td align="center"><b>Dökümhane:</b> Cüruf Golemi</td>
</tr>
</table>

## Nasıl çalışıyor?

```mermaid
flowchart TD
    A["<b>1. HTML sayfası</b><br/>kartlar, yazılar, bağlantılar"] -->|"konum ve boyutlar"| B["<b>2. Dünya kurucusu</b><br/>world.js"]
    B -->|"duvarlar, zeminler, eşyalar"| C["<b>3. Piksel simülasyonu</b><br/>sim.js, saniyede 60 adım"]
    D["Fare, klavye, dokunma"] -->|"büyü ve hareket"| C
    C --> E["<b>4. WebGL2 çizimi</b><br/>render.js"]
    C --> F["<b>5. Kartların tepkisi</b><br/>ısınma, elektrik, sarsıntı"]
```

### 1. Sayfa okunur, dünya etrafına kurulur

Site önce sıradan bir HTML sayfasıdır. Açılınca her bölümün ve kartın yeri ölçülür; duvarlar, zeminler ve zincirler bu ölçülere göre çizilir. Pencere boyutu değişince dünya yeniden kurulur. Bu yüzden telefonda ve bilgisayarda farklı bir dünya görürsün.

### 2. Her piksel bir malzemedir

Dünya, küçük karelerden oluşan büyük bir ızgaradır. Her kare 21 malzemeden birini tutar ve saniyede 60 kez komşularına bakıp ne yapacağına karar verir. Bu yönteme *hücresel otomat* denir.

| Tür | Malzemeler | Davranış |
|---|---|---|
| Katı | taş, altın, ahşap, yosun, cam, kart, buz, pas | Yerinde durur |
| Toz | kum, kömür, kül, moloz, köz | Düşer, yığılır |
| Sıvı | su, petrol, kan, lav | Düşer, yana yayılır |
| Gaz | ateş, duman, buhar | Yükselir, zamanla söner |

Büyük olaylar bu küçük kurallardan doğar. Lav suya değince moloz ve buhar çıkar. Elektrik altından geçip mumu yakar. Pas Böceği devreyi kemirirse elektrik karşıya ulaşamaz.

### 3. Yalnızca hareket eden yer hesaplanır

Izgara 32×32'lik parçalara bölünür. İçinde bir şey olmayan parça uyur ve hesaplanmaz; yanında bir hareket olunca uyanır. Hesap da ekranın çevresiyle sınırlıdır. Cihaz yine de yavaş kalırsa site pikselleri büyütüp işi azaltır.

### 4. Işık ve renk ekran kartında birleşir

Ateş, mum ve lav çevresine ışık yayar. Işık, dünyanın dörtte biri çözünürlükte hesaplanır ve WebGL2 ile dünyanın üstüne işlenir. Son adımda renkler azaltılıp noktalı bir dokuyla karıştırılır; eski oyunlara benzeyen görüntü buradan gelir.

### 5. Kartlar gerçek HTML olarak kalır

Kartlar simülasyonda kırılmaz bir cisimdir ama yazıları resim değildir. Seçilebilir, aranabilir ve ekran okuyucuyla okunabilir.

- Sistemde animasyonlar kapalıysa oyun duraklatılmış açılır.
- WebGL2 yoksa site oyunsuz, düz sayfa olarak çalışır.
- Ses kapalı başlar. Bütün sesler kodla üretilir, ses dosyası yoktur.

## Dosyalar

```text
index.html        bütün içerik
css/style.css     görünüm
fonts/            Jacquard 24 ve Jersey 15
gorseller/        bu sayfadaki görseller
src/
  main.js         oyun döngüsü, büyüler, tuşlar, ışık
  sim.js          piksel simülasyonu
  world.js        sayfadan dünyayı kurar
  render.js       WebGL2 çizimi
  art.js          palet ve mimari çizimleri
  audio.js        kodla üretilen sesler
  player.js       Lambacı (oyuncu)
  cars.js         The Gaca ve O Gaca
  lidar.js        Lidar büyüsü
  cekim.js        Çekim büyüsü
  kurum.js        Kurum: mumları söndürür
  bocek.js        Pas Böceği: devreyi kemirir
  golem.js        Cüruf Golemi: son düşman
tests/            otomatik testler
serve.mjs         yerel sunucu
```

## Kendi bilgisayarında çalıştır

[Node.js](https://nodejs.org) yeterli, paket kurmak gerekmez.

```bash
git clone https://github.com/AhmetKasimTekfidan/ahmetkasimtekfidan.github.io.git
cd ahmetkasimtekfidan.github.io
npm start
```

Sonra `http://localhost:4173` adresini aç. Testler için:

```bash
npm test
```

48 test; maddenin kaybolmadığını, elektriğin yolunu, araçların fiziğini ve düşmanların davranışını tarayıcı açmadan dener.

<details>
<summary><b>Siteye yeni bir kart nasıl eklenir?</b></summary>

`index.html` içinde ilgili bölüme bir kart yaz. `data-solid` işareti kartı oyunda katı cisim yapar, başka ayar gerekmez:

```html
<li class="kart" data-solid>
  <p class="tarih">TARİH</p>
  <h3>AD</h3>
  <p>KURUM</p>
</li>
```

`main` dalına gönderilen her değişiklik GitHub Pages tarafından otomatik yayınlanır.

</details>

## Notlar

- Görünüşte *Blasphemous*, piksel fiziğinde *Noita* oyunlarından esinlenildi. O oyunlardan görsel, ses veya kod kullanılmadı.
- Yazı tipleri SIL Open Font License 1.1 ile dağıtılır; lisans metinleri [`fonts/`](fonts) klasöründedir.

<div align="center">

[LinkedIn](https://www.linkedin.com/in/ahmetkas%C4%B1m/) · [GitHub](https://github.com/AhmetKasimTekfidan) · [Instagram](https://www.instagram.com/kasimpati_42)

</div>

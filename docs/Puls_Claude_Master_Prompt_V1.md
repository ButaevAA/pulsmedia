# Puls — Claude uchun master prompt V1

Ushbu prompt bilan birga `Puls_V26.html` faylini biriktiring.

---

Sen senior full-stack dasturchi, frontend arxitektor va product designer sifatida ishlaysan. Quyida loyiha haqida to‘liq boshlang‘ich topshiriq berilgan. Shu topshiriq va biriktirilgan HTML asosida amalga oshirish rejasini tuz, keyin ishlaydigan website va CMS qur.

## 1. Biz nima quryapmiz?

**Puls — O‘zbekiston auditoriyasi uchun banklar, to‘lovlar, fintex va moliya haqidagi uch tilli raqamli nashr.** Unda mahalliy hamda xalqaro yangiliklar, tahlillar, mualliflik maqolalari, mahsulot sharhlari, amaliy tushuntirishlar, intervyular va kundalik dayjestlar chiqadi.

Asosiy auditoriya: bank va fintex xodimlari, menejerlar, tadbirkorlar, investorlar hamda shaxsiy moliyasi va moliyaviy texnologiyalarga qiziqadigan o‘quvchilar. Asosiy bozor O‘zbekiston; xalqaro voqealar shu auditoriyaga tushunarli kontekstda yoritiladi.

Mahsulot ikki qismdan iborat:

1. **O‘quvchilar sayti:** materiallarni topish, o‘qish, saqlash, mavzularni kuzatish, ulashish va Telegram kanaliga o‘tish.
2. **CMS — kontentni boshqarish tizimi:** tahririyat material, tarjima, media, bosh sahifa va nashr jarayonini boshqaradigan yopiq admin qismi.

Sayt uchun tasdiqlangan HTML dizayn namunasi bor. CMSning interfeysi va texnik yechimini sayt ehtiyojiga qarab o‘zing loyihalaysan.

## 2. Biriktirilgan faylning vazifasi

`Puls_V26.html` — o‘quvchilar saytining **tasdiqlangan dizayn va interaksiya namunasi**. Undagi sahifalar, tipografika, ustunlar, navigatsiya, mobil ko‘rinish, tasvirlar va foydalanuvchi amallarini o‘rgan.

HTML’ni brauzerda ishga tushirib, sahifalar orasida yurib ko‘r. Baholashning asosi — ekranda ko‘rinadigan va ishlaydigan interfeys. Kodda bir nechta funksiya ta’rifi, render o‘ramlari yoki CSS qoidalari bo‘lsa, ularning bajarilish tartibini hisobga ol.

Vazifang — ushbu dizayn asosida sifatli ishlab chiqarish kodi, haqiqiy ma’lumot saqlash va boshqariladigan kontent tizimini yaratish. Bir faylli prototip arxitekturasini aynan ko‘chirish talab qilinmaydi.

**Ustuvorlik:** ushbu topshiriqdagi aniq talablar → HTML’ning brauzerda ko‘rinadigan interfeysi → uning ichki texnik tuzilishi.

## 3. Brend va vizual til

- Brend yozilishi: **puls.** — kichik harflarda, oxirida nuqta.
- Domen: **pulsnotes.uz**.
- Telegram kanali: **@pulsnotes**.
- Telegram havolasi: **https://t.me/pulsnotes**.
- Headerdagi qisqa matn: **“Banklar, to‘lovlar va fintex.”**
- Asosiy ekspert / asoschi profili: **Abdulla Butaev**, bank va fintex sohasi mutaxassisi. LinkedIn: **https://uz.linkedin.com/in/abdulla-butaev**. “Puls tahririyati” uchun ham alohida muallif profili bo‘lsin.

Vizual uslub — professional iqtisodiy nashr: oq fon, qora serif sarlavhalar, sodda sans-serif interfeys, ingichka chiziqlar va tartibli ustunlar. Sarlavhalar Georgia / Times New Roman, yordamchi matnlar Arial / Helvetica yo‘nalishida.

Asosiy ranglar: **#FFFFFF** fon, **#111111** matn, **#0274B6** urg‘u va Telegram tugmalari, **#D8D8D8** ajratish chiziqlari. Qolgan o‘lcham, interval, rang va shrift qiymatlarini HTML’dan ol.

O‘quvchilar sayti biznes nashri ko‘rinishida bo‘lsin. Yirik yumaloq kartochkalar, ko‘p soyalar va dashboard kompozitsiyasi unga mos emas. CMS uchun esa qulay admin interfeysini mustaqil tanla.

HTML ichidagi maqola tasvirlari, Fimple logotipi va puls. logotipli telefon maketlarini alohida optimallashtirilgan aktivlarga chiqar. Telefon ekranlari kanal reklamasi uchun yaratilgan maketlar; ulardagi yozuvlar haqiqiy Telegram postlari yoki statistika emas.

## 4. Header, navigatsiya va bosh sahifa

Headerda katta **puls.** logotipi, tagline va **“Telegram kanaliga qo‘shilish”** tugmasi bo‘ladi.

Asosiy menyu: **Bosh sahifa, Banklar, Fintex, To‘lovlar, Iqtisodiyot, SI, Puls Data, Mavzular, Fimple**. SI — **Sun’iy intellekt** materiallari bo‘limi. Tahlil esa alohida kontent janri hisoblanadi. Fimple rangli logotipini menyu balandligiga moslashtir.

**Premium, Saqlanganlar, Mening Puls’im** va qidiruv HTML’dagi joylashuvga mos ishlasin; menyudagi yordamchi amallar qidiruvdan oldin turadi.

Mavzular qatori: **Islomiy moliya, BNPL va nasiya, Moliyaviy AI, Raqamli banking, Valyuta kurslari**. Mobil qurilmada navigatsiya ixcham menyu va yig‘iladigan yordamchi bloklar bilan ishlaydi.

Bosh sahifada quyidagi vazifalar bajariladi:

- Kunning asosiy materialini sarlavha, qisqa mazmun, muallif, sana, rasm, saqlash va ulashish bilan ajratib ko‘rsatish.
- Muharrir tanlovini va so‘nggi yangiliklarni alohida o‘qiladigan joylashuvda berish.
- Tahliliy, amaliy va mavzuga oid materiallarga yo‘l ochish.
- Dayjestlar, Puls Data va Telegram kanaliga tegishli havolalarni taqdim etish.

Aniq kompozitsiya va bloklar tartibini HTML’dagi ko‘rinishdan ol. Bosh sahifadagi materiallar tanlovi va tartibi CMSdan boshqarilsin.

**Headerdan keyingi navigatsiya bilan asosiy kontent orasida qo‘shimcha katta Telegram banneri bo‘lmaydi.** Bu joyda 970 × 250 banner yoki uning mobil nusxasi uchun bo‘sh joy ajratilmaydi.

## 5. Sahifalar va imkoniyatlar

Biriktirilgan HTML’dagi ishlaydigan yo‘llarni inventarizatsiya qil. Website kamida quyidagilarni qamrasin:

| Sahifa | Vazifasi |
| --- | --- |
| Bosh sahifa | Muhim materiallar va asosiy bo‘limlarga kirish |
| Yangiliklar lentasi va kategoriyalar | Materiallarni sana, bo‘lim va tegishli filtrlar bilan ko‘rish |
| Maqola | To‘liq material, muallif, manbali matn, teglar, tavsiyalar |
| SI | Moliyaviy sun’iy intellekt va unga tegishli materiallar |
| Mavzular va tashkilot sahifalari | Bir mavzu yoki kompaniyaga tegishli materiallarni jamlash |
| Muallif | Bio, ekspertlik, ijtimoiy havolalar va muallif materiallari |
| Tongi Puls / Kechki Puls | Alohida dayjest nashrlari, sana va arxiv |
| Puls Data | Ma’lumotlar, taqqoslashlar, jadvallar va tegishli grafiklar |
| Valyuta kurslari | Rasmiy kurslar, bank narxlari, qidirish, saralash, konvertor |
| Qidiruv | Sarlavha, mazmun, mavzu va tashkilot bo‘yicha material topish |
| Saqlanganlar / Mening Puls’im | Saqlangan materiallar va kuzatiladigan mavzular |
| Axborot sahifalari | Nashr haqida, aloqa, tahririy siyosat va tuzatishlar |
| Premium | Kelajakdagi pulli kontent haqida sahifa; to‘lov integratsiyasi alohida bosqich |

HTML’da bog‘langan hujjat, mahsulot yoki dataset tafsilotlari mavjud bo‘lsa, ularni tegishli sahifalar bilan birga hisobga ol. Navigatsiyada ishlamaydigan manzillar qolmasin.

Valyuta sahifasida **USD / EUR / RUB**, Markaziy bank kurslari, **“Bank sotadi” / “Bank sotib oladi”**, bank qidirish, saralash va konvertor bo‘lsin. Shu sahifa tarixiy kurs grafikini o‘z ichiga olmaydi. Kurslarning manbasi, amal qilish sanasi va olingan vaqti ko‘rsatiladi; eskirgan ma’lumot joriy deb taqdim etilmaydi. Puls Data sahifalarida mazmunga mos boshqa grafiklar bo‘lishi mumkin.

## 6. Maqola tuzilishi va o‘qish tajribasi

Maqola sahifasida:

- Breadcrumb, kategoriya / janr, sarlavha va qisqa kirish.
- Muallif, nashr sanasi, mavjud bo‘lsa haqiqiy yangilanish vaqti va o‘qish davomiyligi.
- Saqlash va ixcham ulashish ikonkalari.
- Muqova rasmi, zarur kredit va AI illustratsiya bo‘lsa tegishli izoh.
- Ravon matn, sarlavhalar va aniq ajratilgan **“Asosiy fikrlar”**.
- Oxirida Telegram CTA, muallif / ekspert bloki, mavzu teglari va tegishli materiallar.

Manba matn ichida tabiiy havola bilan beriladi. Masalan, **“deb yozmoqda Finextra”** jumlasida Finextra so‘zi tegishli asl materialga olib boradi. Manba metama’lumotlari CMSda saqlanadi. Maqola uchun alohida “Asl manba” kartasi yoki “Manbali xabar” yorlig‘i kerak emas.

Matn orasida har maqolaga bir xil avtomatik maslahat yoki tushuntiruvchi kartochka joylashtirilmaydi. Kontent oddiy yangiliklar nashri kabi o‘qiladi; Asosiy fikrlar uning asosiy ajratilgan blokidir.

Tavsiyalar mavzu, tashkilot, kontent janri va dolzarblik asosida tanlansin. O‘qilayotgan material tavsiya qilinmaydi; yonma-yon bloklarda bir xil havolalar takrorlanmasin.

Kontent formatlari: yangilik; ertalabki / kechki dayjest; tahlil; mualliflik maqolasi; raqam va grafik; amaliy tushuntirish; mahsulot sharhi / taqqoslash; startap yoki moliyaviy AI amaliy misoli; intervyu; voqea natijasi / yangilanish. Ular bitta asosiy maqola modeli va zarur format maydonlari bilan boshqarilishi mumkin.

## 7. Mobil ko‘rinish va ulashish

Dizayn desktop, planshet va mobilga moslashsin. Sarlavha, rasm va kartalar kesilmasin. Sahifa gorizontal surilmasin; keng jadval zarur bo‘lsa o‘z konteynerida surilsin.

Maqola sahifasida ham, material kartalarida ham **Instagram, Telegram, LinkedIn va havola nusxalash** ikonkalari bitta gorizontal qatorda, rangli va ixcham bo‘ladi. Ko‘rinadigan tarmoq nomi yoki “Ulashish” yozuvi shart emas. Har tugmada accessibility uchun tushunarli nom bo‘lsin.

Mobil ikonka doiralari taxminan **28–32 px**, bosish maydoni kamida **44 × 44 px** bo‘lsin. Tugmalar maqola matnidan ustun keladigan darajada yirik bo‘lmasin.

Telegram va LinkedIn haqiqiy maqola URL’ini ulashadi. Havola nusxalanganida foydalanuvchiga natija ko‘rinadi. Instagram uchun amaldagi platforma imkoniyatiga mos rasm / matn tayyorlash, yuklab olish yoki qurilmaning ulashish oynasini ishlat. Bu funksiyani haqiqiy avtomatik post bilan adashtirma.

## 8. Telegram reklamalari va konversiya

Website Telegram kanalini ham rivojlantiradi. Hozir tashqi reklama o‘rnida o‘zimizning **@pulsnotes** kanalimiz targ‘ib qilinadi. HTML’dagi puls. logotipli Telegram telefon maketlari ishlatiladi.

| Joylashuv | O‘lcham / qoida |
| --- | --- |
| Desktop o‘ng ustun | **300 × 500 px**, ustun kengligi 300 px; keng ekranlarda, HTML’dagi breakpointga mos |
| Mobil lenta | Kreativ **640 × 300 px**, ekran kengligiga mutanosib; oltinchi materialdan keyin, lenta davom etsa |
| Uzun maqola ichi | Mobil qurilmada, kamida 5 xatboshi va 250 so‘z bo‘lsa to‘rtinchi xatboshidan keyin |
| Maqola oxiri | Moslashuvchan HTML blok: matn, telefon vizuali va CTA tugma |
| Valyuta / mavzu sahifasi | Ixcham puls. Telegram promosi |

Qisqa yangilik qo‘shimcha ichki banner bilan bo‘linmaydi. O‘ng banner mobilga toraytirib ko‘chirilmaydi. Chap reklama ustuni loyihaga kirmaydi.

Maqola oxiridagi asosiy matn aynan:

**“Bank, to‘lov va fintex yangiliklari — Telegram’da.”**

Tugma: **“Telegram kanaliga qo‘shilish”**. Barcha tegishli CTA’lar **https://t.me/pulsnotes** manziliga olib boradi. Boshqa tillardagi matnlar tabiiy tarjima qilinadi.

CTA ko‘rinishi va bosishlari o‘lchanishi mumkin. Havolaga bosish haqiqiy kanal obunasi sifatida hisoblanmaydi. O‘ylab topilgan obunachi soni, ko‘rishlar yoki konversiya ko‘rsatkichlari ishlatilmaydi.

## 9. Uch til, SEO va GEO

Website **o‘zbek, rus va ingliz tillarida** ishlaydi. Tarjima maqola matni bilan cheklanmaydi: menyu, CTA, Asosiy fikrlar, qisqa mazmun va metadata ham shu tilda bo‘ladi.

Bir materialning uch til varianti o‘zaro bog‘langan. Til almashtirish o‘sha materialning tegishli tarjimasini ochadi. Tarjimalar tabiiy va tahrir qilinadigan bo‘lsin; odatiy nashr oqimi uch tilni birga tayyorlab chiqaradi.

**SEO** — qidiruv tizimlari saytni indekslashi va mazmunni tushunishiga mos tuzilma. **GEO** — AI qidiruvi va javob tizimlari material mazmuni, manbasi hamda muallifligini aniq tushunishiga yordam berish.

Talablar:

1. Har til uchun haqiqiy URL va slug, masalan `/uz/...`, `/ru/...`, `/en/...`. Kontentni hash-routerga bog‘lama.
2. SSR / SSG yoki teng yechim bilan maqola va metadata dastlabki server HTML’ida mavjud bo‘lsin.
3. Har variantda o‘z title, description, canonical, HTML lang, Open Graph va ulashish tasviri; mavjud tarjimalar orasida o‘zaro hreflang.
4. Sitemap, robots, to‘g‘ri HTTP statuslar, 404 va zarur redirectlar. Draftlar, CMS va foydalanuvchining shaxsiy sahifalari indekslanmasin.
5. Ko‘rinadigan mazmunga mos `NewsArticle` yoki `Article`, `BreadcrumbList`, `Person` va `Organization` strukturali ma’lumotlari.
6. Mualliflik, manbalar, nashr / yangilanish sanalari va ichki havolalar izchil bo‘lsin. Fakt, fikr, taxmin va kompaniya bayonoti farqlansin.
7. Muallif profillarida bio, ekspertlik, materiallar va haqiqiy ijtimoiy havolalar. Muallif tanlovi CMSda boshqarilsin.
8. Tilga mos alt matnlar, o‘zbekcha apostroflar, ruscha kirill yozuvi, sana va raqam formatlari to‘g‘ri ishlasin.
9. Tayyor bo‘lmagan tarjima uchun bo‘sh indekslanadigan sahifa, boshqa tildagi soxta nusxa yoki noto‘g‘ri hreflang yaratilmasin.

SEO/GEO tabiiy mazmun va texnik sifatga tayanadi. AI javoblarida chiqish yoki qidiruv reytingi bo‘yicha kafolat va’dasi berilmaydi.

## 10. CMS uchun qisqa funksional topshiriq

CMSning layouti, modullari va ma’lumotlar modelini o‘zing tanla. Quyidagi ishlarni qulay bajara olishi kerak:

1. Material yaratish, rich-text tahrirlash, inline manbalar, Asosiy fikrlar, muallif, kategoriya, teglar, desktop / mobil preview.
2. UZ / RU / EN matnlari, tarjima holatlari, SEO/GEO maydonlari va nashrdan avval tayyorlik tekshiruvi.
3. Draft → tahrir → tasdiq → rejalashtirilgan yoki darhol nashr; o‘zgarishlar tarixi va tuzatishlar. Vaqt zonasi: **Asia/Samarkand, UTC+5**.
4. Bosh sahifa tanlovi, mualliflar, mavzular, dayjestlar va saytga kerakli data / hujjat / mahsulot bog‘lanishlari.
5. Media kutubxonasi, crop, alt, kredit / manba, foydalanish huquqi va AI illustratsiya belgisi; banner / CTA joylashuvlarini boshqarish.
6. Admin, muharrir va muallif rollari, xavfsiz kirish va nashr ruxsatlari.
7. Keyinchalik **Telegram, Instagram va LinkedIn** uchun alohida matn / media tayyorlash, preview, tasdiqlash va nashr holatini yuritish. Dastlab eksport / nusxalash ishlasin; API adapterlari haqiqiy credentials bilan ulanadi.
8. O‘qishlar, tavsiya havolalari va Telegram CTA natijalari bo‘yicha haqiqiy tahlil.

Kelajakda materiallar Telegram kanallari va veb-manbalardan yig‘ilib, tahririyatga kelishi rejalashtirilgan. Material importi uchun kengayish nuqtasi qoldir. Monitoring workerlari va to‘liq avtomatik nashr tizimi birinchi bosqichning majburiy doirasi emas.

## 11. Texnik sifat va ma’lumotlar

SEOga mos frontend, haqiqiy doimiy ma’lumotlar bazasi, autentifikatsiya va media saqlash uchun sodda, asoslangan stack taklif qil. Tanlovni tushuntir va amaldagi rasmiy hujjatlar bilan tekshir.

Komponentlar, layoutlar, dizayn tokenlari, til qatlamlari va kontent modelini ajrat. Adminning maxfiy kalitlari serverda saqlansin, ruxsatlar serverda tekshirilsin. Rich-text xavfsiz qayta ishlansin.

Rasmlar alohida fayllarda, zarur responsive variantlar va aniq o‘lchamlarda bo‘lsin. Dastlab ko‘rinadigan asosiy rasm tez yuklansin; keyingi tasvirlar zarur bo‘lganda yuklansin.

HTML ichidagi materiallar va ma’lumotlar interfeysni namoyish etish uchun ishlatilgan. Ayrim bank nomlari, kurslar va dataset qiymatlari shartli. Ularni tekshirilgan haqiqiy ma’lumot sifatida nashr qilma. Import mexanizmini tayyorla; tekshirilmagan kontent draft yoki development seed bo‘lib qoladi.

Saqlangan materiallar va kuzatuvlar sahifa yangilanganda yo‘qolmasin. Foydalanuvchi amallari bilan tahririyatning asosiy kontent saqlash qatlamini ajrat. Premium to‘lovlari va pulli ruxsat nazorati alohida integratsiya sifatida rejalashtiriladi.

## 12. Ishlash tartibi va topshirish

**Avval rejalashtir:**

- Biriktirilgan HTML’ni va barcha asosiy sahifa / amallarni o‘rgan.
- Sayt xaritasi va komponentlarni, tanlangan stackni, asosiy kontent obyektlarini, qurish bosqichlari va tashqi bog‘liqliklarni qisqacha ko‘rsat.
- CMSni shu saytga xizmat qiladigan tizim sifatida loyihala; unga alohida katta PRD yozish shart emas.

**Keyin shu reja asosida qurishni boshlagin.** Oddiy texnik tanlovlarni o‘zing hal qil. Faqat ishni to‘sadigan noma’lum masalalarni so‘ra. Tashqi akkaunt / API kaliti yo‘qligi sayt va CMSning qolgan qismini qurishni to‘xtatmasin; ulanish holatini to‘g‘ri ko‘rsat.

Tayyorlik mezonlari:

- O‘quvchilar sayti biriktirilgan HTML bilan desktop va mobil ko‘rinish bo‘yicha solishtirilgan.
- 360, 390, 768, 1280 va 1440 px kengliklarda asosiy sahifalar tekshirilgan.
- Navigatsiya, maqola, qidiruv, saqlash, mavzular, tavsiyalar va ulashish ishlaydi.
- CMSda material yaratish → uch tilda tayyorlash → preview → tasdiq → nashr yo‘li saytda haqiqiy natija beradi.
- Metadata server HTML’ida bor; locale, canonical va hreflang izchil; draftlar yopiq.
- Media va havolalar ishlaydi, xato / bo‘sh holatlar tushunarli, mavjud bo‘lmagan material 404 oladi.
- Muhim oqimlar uchun tekshiruvlar bajarilgan; ulanmagan servis “ishlayapti” yoki “post yuborildi” deb ko‘rsatilmaydi.

Yakunida kod, ishga tushirish README’si, konfiguratsiya namunasi, migratsiya / boshlang‘ich ma’lumotlar yo‘li, tekshiruv natijalari va ulanishi kerak bo‘lgan tashqi servislarni topshir.

Dastlab ishlaydigan lokal yoki yopiq preview tayyorla. Production domeniga deploy qilish va tashqi akkauntdan haqiqiy post yuborish alohida topshiriq bilan bajariladi.

**Boshlang: shu topshiriq va biriktirilgan HTML asosida qisqa reja tuzing, keyin website va CMSni qurishni boshlang.**

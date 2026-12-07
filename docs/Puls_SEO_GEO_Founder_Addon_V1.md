# Puls — CMS, website va asoschi uchun SEO/GEO qo‘shimcha prompt V1

Quyidagi topshiriqni Claude’ga website va CMSni qurish topshirig‘i bilan birga bering. U public dizaynni almashtirmasdan SEO/GEO imkoniyatlarini batafsillashtiradi.

---

Sen ushbu vazifada SEO arxitektor, CMS product architect va full-stack dasturchi sifatida ishlaysan. **puls.** — O‘zbekiston auditoriyasi uchun banklar, to‘lovlar, fintex va moliya haqidagi nashr. Domen **pulsnotes.uz**; kontent **o‘zbek, rus va ingliz tillarida** chiqadi. Asoschi — **Abdulla Butaev**, bank va fintex sohasi eksperti. Nashrning Telegram kanali **https://t.me/pulsnotes**.

Website va CMSga quyidagi talablarni amalga oshir. Tasdiqlangan public maketni saqla; mavjud maqola, muallif va nashr bloklarini kerakli ma’lumot bilan boyit. CMSning ichki layouti va texnik modelini tanlangan stackka mos o‘zing loyihala.

## 1. Maqsad

Tizim material yaratilayotgan paytdan uning mazmuni, manbasi, tili, muallifligi va indekslanishini boshqarsin. SEO faqat title / description yoziladigan tab bo‘lib qolmasin.

Uch yo‘nalishni birga qur:

1. **Material SEO/GEO:** har bir maqola to‘g‘ri topilishi, o‘qilishi va uning faktlari tushunilishi uchun mazmun va texnik tuzilma.
2. **Nashr SEO/GEO:** puls.ning ishonchli, izchil identifikatsiyasi, sahifalararo bog‘lanish va tahririy shaffoflik.
3. **Asoschi SEO/GEO:** Abdulla Butaevning haqiqiy profili, ekspertligi, mualliflik faoliyati va Puls bilan aloqasini aniq ko‘rsatish.

Bu yerda GEO — generativ AI qidiruvi va javob tizimlari mazmunni tushunishiga yordam beruvchi sifatli kontent, manba va texnik tuzilma. Qidiruv reytingi, Knowledge Panel yoki AI javobida tilga olinish kafolatlanmaydi. `llms.txt` yoki maxsus “GEO schema”ni Google uchun majburiy shart deb qabul qilma.

## 2. Muallif, asoschi va nashrni alohida modellashtir

| Obyekt | Mazmuni | Bog‘lanish |
| --- | --- | --- |
| `Person` | Abdulla Butaev va boshqa haqiqiy mualliflar | Materialning haqiqiy muallifi / muharriri |
| `NewsMediaOrganization` | puls. nashri | Materialning publisher’i; asoschisi Abdulla Butaev |
| `ProfilePage` | Bitta muallif haqidagi sahifa | `mainEntity` tegishli shaxsga bog‘lanadi |
| `NewsArticle` / `Article` | Muayyan tildagi material | Muallif, nashr va o‘z sahifasiga bog‘lanadi |
| `WebSite` / `WebPage` | Sayt va uning alohida sahifasi | Nashr va tegishli kontent bilan bog‘lanadi |

Asoschi bo‘lish har bir maqolaning muallifi bo‘lish bilan teng emas. CMSda muallif, muharrir va nashrga tasdiqlagan shaxs alohida qayd etilsin. Abdulla mualliflik mas’uliyatini qabul qilgan materialda muallif sifatida ko‘rsatiladi; tahrir qilganida tegishli muharrir roli bilan beriladi. Ko‘rinadigan byline va JSON-LD bir-biriga mos bo‘lsin.

“Puls tahririyati” nomidan nashr imkoniyati ham bo‘lsin. Faqat SEO uchun o‘ylab topilgan muallif yoki tekshiruvchi yaratilmaydi.

## 3. CMS: sayt darajasidagi SEO sozlamalari

Markazlashgan sozlamalar ekranini qur:

- Asosiy domen va yagona HTTPS / host / trailing-slash siyosati.
- Brend nomi, nashr tavsifi, logotip, favicon, rasmiy ijtimoiy havolalar va asoschi bog‘lanishi.
- Har til uchun bosh sahifa title / description hamda kategoriya, mavzu va muallif sahifalari uchun tahrir qilinadigan shablonlar.
- Standart ulashish tasviri, robots siyosati va sitemap holati.
- Nashr haqida, tahririy siyosat, tuzatishlar, aloqa va muallif sahifalariga havolalar.
- Google Search Console kabi xizmatlarga ulanish / tasdiqlash konfiguratsiyasi; maxfiy API kalitlari serverda saqlansin.

Nashrga tegishli Telegram va ijtimoiy profillar nashrga bog‘lanadi. Shaxsiy LinkedIn esa Abdullaning `Person` profiliga tegishli. Soxta yuridik nom, tashkil etilgan sana, mukofot yoki litsenziya to‘ldirma.

## 4. CMS: har bir materialning SEO maydonlari

Uch tilga bog‘langan umumiy material va har til uchun alohida variant bo‘lsin.

| Qatlam | Maydonlar |
| --- | --- |
| Umumiy material | ID, janr, kategoriya, mavzular, tashkilotlar, muallif / muharrir, manbalar, tahririy holat |
| Til varianti | Til, slug, sarlavha, lead, to‘liq matn, Asosiy fikrlar, tarjima / tekshiruv holati |
| Qidiruv ko‘rinishi | SEO title, meta description, avtomatik canonical va asoslangan tahrir imkoniyati |
| Ulashish | OG title / description / image, zarur muqobil social metadata |
| Media | Muqova, o‘lcham, lokal alt, caption, kredit / manba, foydalanish huquqi, AI illustratsiya belgisi |
| Sana | Rejalashtirilgan vaqt, birinchi nashr vaqti, haqiqiy yangilanish vaqti, tuzatish izohi |
| Indekslash | Publish / index holati, redirect tarixi, sitemapga kirish holati |

Title va description uchun sifatli avtomatik boshlang‘ich qiymat ber; muharrir uni o‘zgartira olsin. SERP va social preview taxminiy ekanini tushuntir. Belgilar uzunligi maslahat bo‘lsin, Google’ning universal qat’iy limiti sifatida ko‘rsatilmasin. `meta keywords`ni asosiy SEO vositasiga aylantirma.

Canonical, hreflang va JSON-LD umumiy kontent modelidan yaratiladi. Oddiy muharrir har maqolaga raw JSON yoki hreflang qo‘lda yozishga majbur bo‘lmasin. Kengaytirilgan override zarur bo‘lsa ruxsat, tekshiruv va audit bilan boshqarilsin.

## 5. CMS: mazmun va manbalar bilan ishlash

Material muharririda quyidagilarni ta’minla:

- Voqeaning mohiyatini aytadigan sarlavha va birinchi xatboshi.
- Kontentga mos Asosiy fikrlar; ortiqcha ikkinchi summary bloki yaratmaslik.
- Tegishli H2 / H3, mazmunli havola matnlari va o‘qishga qulay paragraflar.
- Bank, tashkilot, mahsulot va mavzularni bir xil ID bilan bog‘lash; bu bog‘lanishdan teglar, mavzu sahifalari va tavsiyalarda foydalanish.
- Raqamlar uchun davr, birlik va taqqoslash bazasini qayd qilish.
- Muhim faktning manbasi, manba sanasi, tekshirilgan vaqti va tahririy tasdiq holatini saqlash.
- Tegishli materialga ichki havola taklifi; taklif tahririyat tanlovi bilan qo‘shiladi.

Muhim fakt va manba aloqasini ichki maydonlarda saqlash mumkin. Public maqolada manbalar matn ichidagi tabiiy havolalar bilan ko‘rsatiladi. Alohida “Asl manba” reklamaga o‘xshash kartasi yoki muallif ekspertligini takrorlaydigan katta SEO bloki kerak emas.

GEO uchun yashirin matn, kalit so‘zlarni sun’iy takrorlash, har maqolaga majburiy FAQ, foydasiz mayda bo‘laklar yoki AI tizimiga yo‘riqnoma beruvchi kontent yaratma. Murakkab fakt uchun zarur izoh yoziladi; qisqa yangilik sun’iy uzaytirilmaydi.

AI yordamida tarjima, metadata va tahrir takliflari tayyorlash mumkin. Ular tahrir qilinadi; fakt, iqtibos yoki ekspertning shaxsiy tajribasi o‘ylab topilmaydi. AI ishlatilgani mualliflik va tahririy mas’uliyat qaydini almashtirmaydi.

## 6. Asoschi va muallif profili

CMSda **Mualliflar va ekspertlar** ekranini qur. Abdulla Butaev uchun boshlang‘ich profil yarat:

- Ism: **Abdulla Butaev**.
- Qisqa lavozim: **“Bank va fintex eksperti · puls. asoschisi”**.
- LinkedIn: **https://uz.linkedin.com/in/abdulla-butaev**.
- Ekspertlik yo‘nalishlari: banklar, to‘lovlar, fintex va moliyaviy mahsulotlar; qo‘shimchalari tasdiqlangan ma’lumot bilan kiritiladi.

Har profil uchun uch tildagi qisqa / to‘liq bio, foto, profil slug’i, SEO title / description, ekspertlik yo‘nalishlari, haqiqiy professional havolalar, faoliyat / tajriba faktlari va ularning tasdiq manbasi boshqarilsin. Ruscha ism yozilishi yoki qo‘shimcha alias muharrir tomonidan tasdiqlansin. Yetishmagan faktlar bo‘sh qolsin; ular AI tomonidan to‘ldirilmasin.

Profil sahifasi uch tilda, masalan `/{locale}/authors/abdulla-butaev/` manzilida ochilsin. Bir tilda bir nechta raqobat qiladigan bio sahifasi yaratma. Alohida “asoschi” havolasi shu profilga yoki uning tegishli bo‘limiga olib borishi mumkin.

Public profilda bio, ekspertlik, haqiqiy professional tajriba / havolalar, tanlangan va so‘nggi materiallar bo‘lsin. Barcha tashkilotlarda ishlash davri, lavozim yoki natijalar faqat tasdiqlangan ma’lumotdan olinadi. Foto berilmagan bo‘lsa, tasdiqlangan haqiqiy fotosurat o‘rniga sun’iy inson portreti ishlatilmasin.

Maqolada mavjud byline va muallif blokini ishlat: ism profilga olib borsin, qisqa bio va LinkedIn havolasi kerakli joyda ko‘rinsin. Profil yangilanganda umumiy bio / foto barcha tegishli joylarda yangilansin; maqolaning tarixiy muallifligi o‘zgarmasin.

Nashr haqida sahifasida puls.ning maqsadi, yoritish doirasi, asoschi, tahririy mas’uliyat va aloqa ko‘rsatiladi. Tashqi ekspert bahosi, professional tajriba yoki tahririy tekshiruv haqiqatan mavjud bo‘lsa qayd etiladi. “Eng yaxshi”, “№1” yoki mustaqil tasdiqlanmagan obro‘ da’volari qo‘shilmaydi.

## 7. Uch tilda yagona identifikatsiya

Abdulla Butaev uch tilda uch xil shaxs sifatida, puls. esa uch xil tashkilot sifatida yaratilmasin. Barqaror IDlar ishlat:

| Obyekt | Tavsiya etilgan global JSON-LD `@id` |
| --- | --- |
| Nashr | `https://pulsnotes.uz/#organization` |
| Asoschi | `https://pulsnotes.uz/#person-abdulla-butaev` |
| Sayt | `https://pulsnotes.uz/#website` |

Har tilning profil / maqola sahifasi o‘z URL’i, metama’lumotlari va sahifa ID’siga ega. Shaxsning global ID’si o‘zgarmaydi. JSON-LDdagi entity fragment ID bilan sahifaning fragmentsiz canonical URL’ini adashtirma.

Tarjimalar bir materialga bog‘lansin; har tilda to‘liq matn, lokal metadata, alt va tegishli muallif bio varianti bo‘lsin. Har indekslanadigan til sahifasi o‘ziga canonical beradi; uch tilni bir o‘zbekcha URL’ga canonical qilish kerak emas. Hreflang o‘zini ham, mavjud boshqa tarjimalarni ham o‘zaro ko‘rsatsin. `x-default` ishlatilsa haqiqiy fallback yo‘li tanlansin.

Odatiy oqim — uch tilda birga nashr. Bir til tayyor bo‘lmasa CMS buni ko‘rsatadi va odatiy nashrni to‘xtatadi. Zarur tahririy istisno vakolatli muharrir tomonidan sabab bilan qayd etilishi mumkin; bunday holatda faqat haqiqiy nashr qilingan variantlar URL / hreflang / sitemapda qatnashadi.

## 8. Website: avtomatik strukturali ma’lumotlar

Serverdan render qilinadigan JSON-LD generator qur. Har maydon ko‘rinadigan mazmun yoki tasdiqlangan profilga mos bo‘lsin.

- Bosh / nashr haqida sahifalarida tegishli `NewsMediaOrganization` va `WebSite` ma’lumotlari.
- Muallif sahifasida `ProfilePage`, uning `mainEntity`si tegishli `Person`.
- Materialda janrga mos `NewsArticle` yoki `Article`, sarlavha, tavsif, til, muqova, haqiqiy sanalar, muallif va publisher.
- Maqola `author`i bylinedagi haqiqiy shaxs / tahririyatga; `publisher` esa puls. tashkilotiga bog‘lanadi.
- `author.name`, `@type` va profil `url`i bilan shaxsni aniq identifikatsiya qil. Graphdan havola qilingan zarur node’lar sahifada mos ravishda ta’riflansin.
- Nashr `founder`i Abdullaning barqaror `Person` ID’siga bog‘lanadi. `sameAs` faqat haqiqiy mos tashqi profillar uchun ishlatiladi.
- `BreadcrumbList` navigatsiyaga mos bo‘lsin. Qo‘shimcha schema maydonlarini ruxsat etilgan tip va mazmunga qarab qo‘lla.

Quyidagi bog‘lanish namunasini modelga moslashtir; URL konvensiyasi o‘zgarsa ham entity ID izchilligini saqla:

```json
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "NewsMediaOrganization",
      "@id": "https://pulsnotes.uz/#organization",
      "name": "puls.",
      "url": "https://pulsnotes.uz/",
      "sameAs": ["https://t.me/pulsnotes"],
      "founder": {"@id": "https://pulsnotes.uz/#person-abdulla-butaev"}
    },
    {
      "@type": "Person",
      "@id": "https://pulsnotes.uz/#person-abdulla-butaev",
      "name": "Abdulla Butaev",
      "url": "https://pulsnotes.uz/uz/authors/abdulla-butaev/",
      "sameAs": ["https://uz.linkedin.com/in/abdulla-butaev"]
    }
  ]
}
```

CMSdagi ichki tekshiruv rollarini xohlagan schema maydoniga ko‘chirib yozma; muayyan tipda qo‘llab-quvvatlanadigan semantik maydonlarni tekshir. Schema validator’dan o‘tish avtomatik rich result yoki Knowledge Panel kafolati emas.

## 9. Nashrdan oldingi tekshiruv va CMS interfeysi

Material muharririda oddiy tab / panellar bo‘lsin: **Kontent, Tillar, SEO va ulashish, Muallif va manbalar, Nashrga tayyorlik**. Aniq layoutni o‘zing tanla. Nashrdan avval qaysi til yoki maydonda muammo borligi va uni tuzatish yo‘li ko‘rinsin.

**To‘suvchi xatolar:** bo‘sh sarlavha / matn / zarur metadata, slug to‘qnashuvi, noma’lum muallif, noto‘g‘ri canonical, buzilgan JSON-LD, mavjud bo‘lmagan tarjimaga hreflang, tasdiqlanmagan zarur tahririy holat yoki nashr ruxsati.

**Ogohlantirishlar:** haddan tashqari umumiy description, juda uzun preview, takror title, yo‘q yoki sifatsiz alt, zaif ichki bog‘lanish, eskirgan manba yoxud uzoq tekshirilmagan ekspert bio.

Qoidalar bizning mahsulot va tahririyat talablarimiz sifatida belgilansin. Ularni barchasi Google’ning majburiy talabi yoki reyting formulasi deb ko‘rsatma. Muharrirga har bir natijaning sababi ko‘rinsin. “SEO 100/100” yoki “GEO tayyor — AI tavsiya qiladi” kabi asossiz ball o‘rniga aniq **Tayyor / Tuzatish kerak / Tekshirish kerak** holatlari bo‘lsin.

Nashrga tayyorlik faqat frontendda emas, serverdagi publish amali va rejalashtirilgan nashrda ham tekshirilsin.

## 10. Texnik SEO va nashrdan keyingi yangilanish

Maqola, muallif bio, asosiy havolalar, metadata va JSON-LD dastlabki server HTML’ida mavjud bo‘lsin. Cookie roziligi, login yoki faqat brauzer JavaScripti ochiq maqolani o‘qishning sharti bo‘lmasin. Botlarga alohida yashirin mazmun berilmasin.

CMSdan nashr / yangilanish kelganda tegishli sahifa, tarjima, muallif ro‘yxati, kategoriya, sitemap va cache muvofiq yangilansin. Slug o‘zgarsa permanent redirect va ichki havolalar yangilanishi boshqarilsin.

Sitemapga faqat amaldagi indekslanadigan canonical URL’lar kirsin. `lastmod` maqolaning mazmunli yangilanishini aks ettirsin; banner yoki bosish soni o‘zgarishi maqola yangilangandek ko‘rsatilmasin. Xuddi shunday `dateModified` ham har renderda yangilanmaydi.

Draft / preview va admin sahifalari autentifikatsiya bilan himoyalansin; `noindex` xavfsizlik o‘rnini bosa olmaydi. Nashr qilingan sahifa uchun tasodifiy `noindex` yoki robots blokini aniqlaydigan tekshiruv bo‘lsin. Canonical, redirect va noindex turli vazifalarni bajaradi; ularni bir-birining o‘rnida ishlatma.

Muqova / OG rasmlari ochiq va to‘g‘ri yuklansin; mavjud foto kreditlari saqlansin. Mobil o‘qish, rasm o‘lchamlari, layout siljishi va yuklanish sifati tekshirilsin. GEO talablari o‘qishni og‘irlashtiradigan yangi public bloklar kiritishni talab qilmaydi.

## 11. Natijani o‘lchash

CMSda SEO holati bo‘yicha ish ro‘yxati bo‘lsin: yetishmayotgan tarjimalar, singan havolalar, profil / metadata muammolari, noindex / canonical xatolari va tekshirishga muhtoj eski materiallar.

Search Console ulanganda mavjud API / hisobot imkoniyati doirasida sahifa, til va so‘rovlar bo‘yicha impressions, clicks, CTR va position ko‘rsatilsin. Brendga oid so‘rovlar va asoschi ismiga oid so‘rovlar alohida kuzatilishi mumkin. Ma’lumot bo‘lmasa “ulanmagan” yoki “yetarli ma’lumot yo‘q” deb ko‘rsat; taxminiy son yaratma.

AI xizmatlaridan kelgan ochiq referral trafikni alohida ko‘rish mumkin, lekin u AI ichidagi barcha tilga olishlarni o‘lchamaydi. Search Console’da AIga oid ma’lumot mavjud bo‘lsa faqat real qaytgan maydonlardan foydalan. Qo‘lda AI javoblarini kuzatish alohida usul va cheklov bilan qayd etilishi mumkin. “Barcha AI tizimlari ko‘rishlari” degan to‘liq statistikani va’da qilma.

Ulanishlar tayyor bo‘lmasa sozlama va import / ulash imkoniyatini qoldir; tashqi API yo‘qligi publish validatsiyasi va server metadata generatorini qurishga to‘sqinlik qilmasin.

## 12. Qabul qilish mezonlari

Quyidagi oqimlarni tekshir va natijasini topshir:

1. Bitta maqola uch tilda yaratiladi va nashr qilinadi; matn, metadata, canonical, hreflang va JSON-LD har tilda to‘g‘ri chiqadi.
2. Abdulla muallif bo‘lgan material uning profiliga bog‘lanadi. Boshqa muallif materiali avtomatik Abdullaga yozilmaydi; puls.ning founder aloqasi saqlanadi.
3. Founder profilining uch til varianti bitta `Person` ID’sini ishlatadi; publisher ID ham tillar bo‘yicha izchil.
4. Byline, profil bio va JSON-LDdagi ma’lumotlar mos. LinkedIn shaxsga, Telegram nashrga bog‘langan.
5. Bir tarjima yo‘q bo‘lsa odatiy uch tilli publish to‘xtaydi; qayd etilgan istisnoda soxta til URL’i chiqmaydi.
6. Slug o‘zgarsa eski URL yangi URL’ga permanent redirect beradi; canonical, sitemap va ichki havolalar moslashadi.
7. Profil tahriri tegishli bio / ro‘yxatlarda ko‘rinadi; maqolaning haqiqiy nashr vaqti o‘zgarmaydi.
8. Draft tashqaridan ochilmaydi va sitemapda yo‘q; ochiq maqolaning mazmuni JavaScriptsiz server javobida bor.
9. Schema.org validator bilan tip / maydonlar tekshiriladi; Google Rich Results Test orqali qo‘llab-quvvatlanadigan markup tekshiriladi. Tashqi vositani ishlatish imkoni bo‘lmasa bu tekshiruv “bajarilmagan” deb qayd etiladi.
10. Asosiy public maket, mobil ulashish va Telegram CTA saqlangan; ortiqcha muallif / SEO kartalari qo‘shilmagan.

Avval tanlangan stackka mos qisqa reja va kontent / profil / schema bog‘lanishini ko‘rsat. Keyin shu talablarni ishlaydigan CMS va website funksiyalariga aylantir. Qo‘lda har maqola kodini tahrirlash talab qilinmasin. Yakunda konfiguratsiya, bajarilgan tekshiruvlar, tashqi ulanishlar va cheklovlarni tushuntir. Production nashr va tashqi akkauntdan post yuborish alohida topshiriq bilan amalga oshiriladi.

---

## Amalga oshirishda foydalaniladigan rasmiy manbalar

Talablarni qo‘llashda amaldagi hujjatlarni tekshir. Google tomonidan qo‘llab-quvvatlanadigan rich result bilan umumiy Schema.org semantikasini farqla.

- [Google — generativ AI qidiruvi uchun yo‘riqnoma](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide)
- [Google — Article va muallif markup’i](https://developers.google.com/search/docs/appearance/structured-data/article)
- [Google — ProfilePage](https://developers.google.com/search/docs/appearance/structured-data/profile-page)
- [Google — Organization](https://developers.google.com/search/docs/appearance/structured-data/organization)
- [Google — til variantlari va hreflang](https://developers.google.com/search/docs/specialty/international/localized-versions)
- [Google — canonical URL](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls)
- [Google — sahifa tajribasi](https://developers.google.com/search/docs/appearance/page-experience)
- [Schema.org — founder](https://schema.org/founder), [Person](https://schema.org/Person), [NewsMediaOrganization](https://schema.org/NewsMediaOrganization)

import type { Locale } from "@/lib/i18n";
import type { PresetId } from "./presets";

export interface Question {
  id: string;
  q: string;
  /** Plain text: the page and the structured data for search engines show exactly the same words. */
  a: string;
  /** The section of the guide that shows it with an example. */
  guide?: PresetId;
}

export interface Topic {
  id: string;
  title: string;
  questions: Question[];
}

interface Faq {
  title: string;
  lead: string;
  topics: Topic[];
}

/** `shortLinks`: whether this site stores shared receipts, which changes one answer on privacy. */
export const faq = (locale: Locale, shortLinks: boolean): Faq =>
  locale === "id"
    ? {
        title: "Pertanyaan umum tentang split bill",
        lead: "Di sini dijelaskan cara menghitung pajak restoran, membagi menu sharing, membulatkan angka, dan ke mana data tagihan Anda disimpan.",
        topics: [
          {
            id: "data",
            title: "Data dan privasi",
            questions: [
              {
                id: "gratis",
                q: "Apakah AlbaTab gratis dan perlu login?",
                a: "Gratis dan tanpa akun. Kalkulatornya langsung terbuka di halaman utama, jadi Anda dapat mulai mengisi tagihan selagi masih duduk di restoran.",
              },
              {
                id: "penyimpanan",
                q: "Data tagihan saya disimpan di mana?",
                a: "Di browser pada perangkat Anda sendiri. Nama dan nomor rekening yang Anda ketik tidak dikirim ke server, sehingga tagihan yang dibuat di HP juga tidak akan muncul di laptop. Tagihan itu ikut hilang ketika data browser dihapus, atau ketika jendela penyamaran (incognito) ditutup.",
              },
              {
                id: "48-jam",
                q: "Kenapa tagihan terhapus setelah 48 jam?",
                a: "Supaya nama dan nomor rekening teman Anda tidak tertinggal terus di perangkat. Waktunya dihitung dari terakhir kali Anda mengetuk atau mengetik, jadi tagihan yang masih dipakai tidak akan terhapus di tengah jalan. Jika Anda butuh catatan yang lebih awet, simpan struknya sebagai gambar.",
              },
              {
                id: "tautan",
                q: "Siapa yang bisa membuka tautan struk?",
                a: `Siapa pun yang menerima tautannya. Isi tagihan ikut terbawa, termasuk nomor rekening jika Anda mengisinya, jadi kirimkan hanya ke orang yang ikut patungan. Struknya tidak dapat diubah oleh penerima dan tidak dimunculkan di mesin pencari. ${
                  shortLinks
                    ? "Setelah 48 jam, tautan itu terhapus dari server dan tidak dapat dibuka lagi."
                    : "Server hanya membaca tautan itu untuk menampilkan struknya dan tidak menyimpannya di basis data."
                }`,
              },
            ],
          },
          {
            id: "pajak",
            title: "Pajak, service, dan diskon",
            questions: [
              {
                id: "pb1",
                q: "Apa bedanya PB1, PPN, dan service charge?",
                a: "PB1 adalah pajak restoran yang dipungut oleh pemerintah daerah, dengan tarif paling tinggi 10%. Nama resminya sekarang PBJT atas makanan dan/atau minuman, meskipun di struk masih sering tertulis PB1. Service charge adalah biaya layanan yang besarnya ditentukan oleh restoran. Makanan di restoran umumnya tidak kena PPN karena sudah menjadi objek pajak daerah, tetapi jika struk Anda mencantumkan 11%, pilih saja 11% di kalkulator.",
              },
              {
                id: "urutan-pajak",
                q: "Mana yang dihitung dulu, PB1 atau service charge?",
                a: "Service charge dulu. Dalam contoh Bapenda DKI Jakarta, service 5% ditambahkan ke harga makanan, baru PB1 10% dihitung dari jumlahnya. Jadi, makan Rp200.000 menjadi Rp210.000 setelah service, lalu kena PB1 Rp21.000 sehingga totalnya Rp231.000. Kalau 15% langsung ditambahkan, hasilnya hanya Rp230.000.",
                guide: "items",
              },
              {
                id: "beda-struk",
                q: "Kenapa totalnya tidak sama dengan struk restoran?",
                a: "Biasanya karena urutan hitungnya berbeda. Ada restoran yang mengambil service dari harga sebelum diskon, dan ada juga yang mengenakan pajak pada harga menu saja. Pilihannya tersedia di “Urutan hitung pajak”, yang muncul setelah persen pajak diisi. Kalau hanya butuh pembagian yang cepat, pakai Bagi Rata lalu isi total akhir yang tertulis di struk.",
              },
              {
                id: "termasuk-pajak",
                q: "Bagaimana jika harga menu sudah termasuk pajak?",
                a: "Biarkan service dan pajaknya di 0%, karena harga di menu sudah menjadi harga akhir. Sebaliknya, tanda ++ di daftar menu artinya pajak dan service belum termasuk, jadi keduanya perlu Anda isi.",
              },
              {
                id: "diskon",
                q: "Diskon dibagi rata atau mengikuti pesanan?",
                a: "Mengikuti pesanan. Teman yang memesan Rp100.000 mendapat potongan dua kali lipat teman yang memesan Rp50.000. Untuk promo seperti “30% maks. Rp50.000”, isi juga batasnya di “Maksimal potongan”. Ongkir dan parkir dicatat terpisah di “Biaya lain” dan dapat dibagi merata.",
                guide: "discount",
              },
            ],
          },
          {
            id: "cara",
            title: "Cara membagi tagihan",
            questions: [
              {
                id: "menu-bareng",
                q: "Bagaimana membagi menu yang dimakan bareng?",
                a: "Pilih mode Per Menu, lalu ketuk nama orang yang ikut memakan menu itu supaya harganya dibagi ke mereka saja. Jika tidak ada nama yang dipilih, menu itu dibagi ke semua orang. Porsi yang tidak sama dapat diatur lewat “Porsinya beda”, misalnya 2 banding 1.",
                guide: "items",
              },
              {
                id: "alkohol",
                q: "Ada yang tidak minum alkohol. Apakah tetap ikut membayar?",
                a: "Tidak perlu. Di mode Per Menu, buka “Ada yang tidak ikut minuman atau alkohol?”, lalu ketuk Alkohol di sebelah namanya sampai tidak aktif. Bir yang dipesan untuk semeja kemudian hanya dibagi ke yang lain. Jenis menu ditebak dari namanya, jadi periksa lagi jika nama minumannya tidak umum.",
              },
              {
                id: "bobot",
                q: "Apa itu mode Bobot atau beban berat?",
                a: "Mode ini membagi tagihan menurut perbandingan porsi. Orang dengan bobot 2x membayar dua kali lipat orang dengan bobot 1x, sehingga tagihan Rp300.000 untuk dua orang menjadi Rp200.000 dan Rp100.000. Biasanya dipakai untuk teman yang porsinya jauh lebih banyak atau datang membawa keluarga.",
                guide: "weight",
              },
              {
                id: "kunci-persen",
                q: "Bisakah persentase seseorang dikunci?",
                a: "Bisa, dengan mengetuk gembok di sebelah angkanya. Selama terkunci, angka itu tidak akan berubah walaupun persentase orang lain digeser. Sisanya dibagi ulang ke orang yang tidak terkunci supaya jumlahnya tetap 100%.",
                guide: "percent",
              },
              {
                id: "traktir-sebagian",
                q: "Bagaimana kalau ada yang mau mentraktir sebagian?",
                a: "Pakai mode Traktir Sebagian, lalu isi nominal atau persen di nama yang mentraktir. Misalnya dari tagihan Rp780.000, yang ulang tahun menanggung Rp300.000 dan empat temannya membayar Rp120.000 per orang. Yang mentraktir boleh ikut membagi sisanya, dan jumlahnya boleh lebih dari satu orang.",
                guide: "treat",
              },
              {
                id: "talangan",
                q: "Dua orang sudah membayar di kasir. Siapa harus transfer ke siapa?",
                a: "Buka “Siapa yang sudah bayar di kasir?” dan isi jumlah yang sudah dibayar oleh tiap orang. Setelah itu muncul daftar transfer yang dibuat sesedikit mungkin. Tagihan Rp480.000 untuk empat orang yang ditalangi oleh dua orang, misalnya, lunas dengan tiga transfer.",
                guide: "settle",
              },
              {
                id: "pasangan",
                q: "Bisakah saya membayar sekalian untuk pasangan atau anak?",
                a: "Bisa. Buka “Bayar sekalian untuk pasangan atau keluarga”, lalu pilih siapa yang membayarkan. Tagihannya digabung menjadi satu di struk, sedangkan rincian tiap orang tetap tercantum di bawahnya.",
              },
            ],
          },
          {
            id: "pembulatan",
            title: "Pembulatan",
            questions: [
              {
                id: "selisih-rupiah",
                q: "Kenapa ada yang membayar Rp1 lebih banyak?",
                a: "Karena Rp100.000 memang tidak habis dibagi tiga. Kalau semua orang membayar Rp33.333, masih kurang Rp1 dari struk, sehingga rupiah terakhir itu ditambahkan ke satu orang. Dengan begitu, Rp33.334 ditambah dua kali Rp33.333 tepat menjadi Rp100.000.",
                guide: "equal",
              },
              {
                id: "bulatkan",
                q: "Bisakah bagiannya dibulatkan ke ratusan atau ribuan?",
                a: "Bisa, lewat “Pembulatan” di bagian pajak, service, dan diskon. Untuk rupiah tersedia kelipatan Rp100, Rp500, dan Rp1.000. Pilih “Ke atas” jika lebihnya akan dipakai untuk tip. Kalau memilih “Terdekat”, jumlahnya dapat sedikit kurang dari tagihan dan kekurangan itu ditanggung oleh yang menalangi. Selisihnya selalu ditulis di struk.",
              },
            ],
          },
          {
            id: "berbagi",
            title: "Berbagi dan pasang di HP",
            questions: [
              {
                id: "whatsapp",
                q: "Bagaimana mengirim hasil bagi bon ke grup WhatsApp?",
                a: "Ketuk “Salin untuk WhatsApp”, lalu tempel di grup. Teksnya sudah memuat bagian tiap orang beserta nomor rekening jika Anda mengisinya. Struknya juga dapat disimpan sebagai gambar atau dikirim sebagai tautan.",
              },
              {
                id: "pasang",
                q: "Bagaimana memasang AlbaTab di layar utama HP?",
                a: "Tidak ada yang perlu diunduh dari toko aplikasi. Di Chrome Android, buka menu titik tiga lalu pilih “Tambahkan ke layar utama”. Kalau memakai iPhone, buka Safari, ketuk tombol Bagikan, lalu tambahkan halamannya ke Layar Utama (Add to Home Screen). Setelah itu AlbaTab terbuka seperti aplikasi biasa, tetapi tetap memerlukan koneksi internet.",
              },
              {
                id: "batas",
                q: "Berapa orang dan mata uang apa saja yang didukung?",
                a: "Satu tagihan dapat memuat sampai 60 orang. Selain rupiah, ada 153 mata uang lain yang dapat dipilih saat makan di luar negeri, dan daftarnya dapat dicari dengan nama negara. Kursnya tidak dikonversi, jadi semua angka dalam satu tagihan memakai mata uang yang sama.",
              },
            ],
          },
        ],
      }
    : {
        title: "Common questions about splitting a bill",
        lead: "How restaurant tax is worked out in Indonesia, how to split shared dishes, how rounding works, and where your bill is stored.",
        topics: [
          {
            id: "data",
            title: "Data and privacy",
            questions: [
              {
                id: "gratis",
                q: "Is AlbaTab free, and do I need an account?",
                a: "It is free and there is no account. The calculator opens right on the home page, so you can start on the bill while you are still at the table.",
              },
              {
                id: "penyimpanan",
                q: "Where is my bill stored?",
                a: "In the browser on your own device. The names and account numbers you type are not sent to a server, which also means a bill you made on your phone will not show up on your laptop. It disappears when you clear your browser data or close an incognito window.",
              },
              {
                id: "48-jam",
                q: "Why is a bill deleted after 48 hours?",
                a: "So your friends' names and account numbers do not stay on the device forever. The clock restarts every time you tap or type, so a bill you are still using will not vanish halfway. If you need a longer record, save the receipt as an image.",
              },
              {
                id: "tautan",
                q: "Who can open a receipt link?",
                a: `Anyone who has it. The link carries the whole bill, including your account number if you filled it in, so only send it to people who are splitting with you. They cannot change your receipt, and it is kept out of search engines. ${
                  shortLinks
                    ? "After 48 hours the link is deleted from the server and stops working."
                    : "The server reads the link to show the receipt and does not keep it in a database."
                }`,
              },
            ],
          },
          {
            id: "pajak",
            title: "Tax, service and discounts",
            questions: [
              {
                id: "pb1",
                q: "What is the difference between PB1, PPN and a service charge?",
                a: "PB1 is Indonesia's restaurant tax. It is collected by the regional government and is capped at 10%. Its official name is now PBJT on food and drinks, although many receipts still say PB1. The service charge is a fee set by the restaurant itself. Restaurant food is generally exempt from PPN, the national VAT, because it is already taxed by the region. If your receipt does list 11%, just pick 11% in the calculator.",
              },
              {
                id: "urutan-pajak",
                q: "Which comes first, PB1 or the service charge?",
                a: "The service charge. In an example from the Jakarta tax office, 5% service is added to the food first and 10% PB1 is charged on that sum. A Rp200.000 meal becomes Rp210.000 with service, then PB1 adds Rp21.000 for a total of Rp231.000. Adding 15% in one go would only give Rp230.000.",
                guide: "items",
              },
              {
                id: "beda-struk",
                q: "Why does my total differ from the restaurant's receipt?",
                a: "Usually because the restaurant used a different order. Some charge service on the price before the discount, and some tax the menu price only. You can pick the order under “Order of tax and discount”, which appears once a tax percentage is set. If you only need a quick split, use Equal and enter the final total from the receipt.",
              },
              {
                id: "termasuk-pajak",
                q: "What if menu prices already include tax?",
                a: "Leave service and tax at 0%, because the price on the menu is the final one. A menu that says ++ means the opposite: tax and service come on top, so fill in both.",
              },
              {
                id: "diskon",
                q: "Is a discount split evenly or by order?",
                a: "By order. A friend who ordered Rp100.000 gets twice the discount of someone who ordered Rp50.000. For a promo such as “30% off, max Rp50.000”, fill in “Maximum discount” as well. Delivery and parking go under “Other costs”, where you can split them equally.",
                guide: "discount",
              },
            ],
          },
          {
            id: "cara",
            title: "Ways to split",
            questions: [
              {
                id: "menu-bareng",
                q: "How do I split dishes we shared?",
                a: "Choose By Item and tap the names of everyone who had the dish. Its price is then split between those people only. If nobody is selected, the dish is shared by the whole table. Uneven portions, say 2 to 1, are set under “Uneven portions”.",
                guide: "items",
              },
              {
                id: "alkohol",
                q: "Someone does not drink alcohol. Do they still pay for it?",
                a: "No. In By Item, open “Is anyone skipping drinks or alcohol?” and tap Alcohol next to their name to switch it off. A round of beers for the table is then split between the others. The type of each dish is guessed from its name, so check it if the drink has an unusual one.",
              },
              {
                id: "bobot",
                q: "What does Weighted mean?",
                a: "It splits the bill by portion size. Someone at 2x pays twice as much as someone at 1x, so a Rp300.000 bill for two becomes Rp200.000 and Rp100.000. It suits a friend who ate a lot more or brought their family along.",
                guide: "weight",
              },
              {
                id: "kunci-persen",
                q: "Can I lock someone's percentage?",
                a: "Yes, tap the lock next to the number. While it is locked, moving anyone else's percentage leaves it alone. The remainder is shared again between the people who are not locked, so the total stays at 100%.",
                guide: "percent",
              },
              {
                id: "traktir-sebagian",
                q: "What if someone wants to treat us to part of the bill?",
                a: "Use Partial Treat and enter an amount or a percentage next to the host's name. On a Rp780.000 bill, for instance, the birthday host covers Rp300.000 and four friends pay Rp120.000 each. Hosts can also share the rest, and there can be more than one.",
                guide: "treat",
              },
              {
                id: "talangan",
                q: "Two people already paid at the counter. Who owes whom?",
                a: "Open “Who already paid at the counter?” and enter what each person paid. You get a list of transfers that is kept as short as possible. A Rp480.000 bill for four that was paid by two people, for example, is settled with three transfers.",
                guide: "settle",
              },
              {
                id: "pasangan",
                q: "Can I pay for my partner or kids as well?",
                a: "Yes. Open “Pay for a partner or family” and choose who is paying for whom. The receipt merges it into one amount and still lists each person's share underneath.",
              },
            ],
          },
          {
            id: "pembulatan",
            title: "Rounding",
            questions: [
              {
                id: "selisih-rupiah",
                q: "Why does one person pay Rp1 more?",
                a: "Because Rp100.000 does not divide by three. If everyone paid Rp33.333 the table would be Rp1 short, so that last rupiah goes to one person. Rp33.334 plus two times Rp33.333 is exactly Rp100.000.",
                guide: "equal",
              },
              {
                id: "bulatkan",
                q: "Can shares be rounded to hundreds or thousands?",
                a: "Yes, with “Rounding” in the tax, service and discount section. For rupiah you can round to Rp100, Rp500 or Rp1.000. Choose “Up” if the extra goes to the tip. With “Nearest” the sum can end up slightly below the bill, and whoever paid covers that gap. The receipt always shows the difference.",
              },
            ],
          },
          {
            id: "berbagi",
            title: "Sharing and installing",
            questions: [
              {
                id: "whatsapp",
                q: "How do I send the split to a WhatsApp group?",
                a: "Tap “Copy for WhatsApp” and paste it into the group. The text lists what everyone owes, plus your account number if you filled it in. You can also save the receipt as an image or send it as a link.",
              },
              {
                id: "pasang",
                q: "How do I put AlbaTab on my home screen?",
                a: "There is nothing to download from an app store. In Chrome on Android, open the three-dot menu and choose “Add to Home screen”. On an iPhone, open the page in Safari, tap Share and choose “Add to Home Screen”. AlbaTab then opens like any other app, although it still needs an internet connection.",
              },
              {
                id: "batas",
                q: "How many people and which currencies does it support?",
                a: "One bill holds up to 60 people. Besides rupiah there are 153 other currencies for eating abroad, and you can search the list by country. There is no currency conversion, so every amount on a bill uses the same currency.",
              },
            ],
          },
        ],
      };

import type { Locale } from "@/lib/i18n";
import type { PresetId } from "./presets";

export interface Guide {
  id: PresetId;
  title: string;
  lead: string;
  steps: string[];
  /** What the example shows. Every amount in it is checked against the engine. */
  note: string;
  scenario: string;
}

export interface Tutorial {
  title: string;
  lead: string;
  contents: string;
  basics: { id: string; title: string; steps: { name: string; text: string }[] };
  guides: Guide[];
  end: { title: string; text: string; calculator: string; faq: string };
}

export const tutorial: Record<Locale, Tutorial> = {
  id: {
    title: "Cara split bill, dari bagi rata sampai talangan",
    lead: "Kebanyakan tagihan selesai dengan Bagi Rata. Halaman ini untuk malam yang lebih rumit, misalnya ketika ada yang mentraktir sebagian atau yang bayar di kasir ternyata dua orang. Semua angka pada contoh dapat langsung diubah.",
    contents: "Isi panduan",
    basics: {
      id: "dasar",
      title: "Empat langkah untuk tagihan biasa",
      steps: [
        {
          name: "Isi nama yang ikut",
          text: "Tagihan baru dimulai dengan dua orang. Ketuk namanya untuk mengganti, atau tempel daftar nama dari grup sekaligus.",
        },
        {
          name: "Masukkan total atau menunya",
          text: "Untuk Bagi Rata, total di struk sudah cukup. Jika pesanannya beda jauh, pilih Per Menu lalu isi harga setiap menu.",
        },
        {
          name: "Tambahkan pajak dan service",
          text: "Buka “Pajak, service, dan diskon”, lalu ketuk persennya. Lewati langkah ini jika total yang Anda isi sudah termasuk pajak.",
        },
        {
          name: "Bagikan struknya",
          text: "Salin ringkasannya ke grup WhatsApp, simpan sebagai gambar, atau kirim tautan yang hanya dapat dilihat.",
        },
      ],
    },
    guides: [
      {
        id: "equal",
        title: "Bagi Rata",
        lead: "Cara paling cepat ketika pesanan semua orang kurang lebih sama. Total di struk dibagi sama besar, dan orang yang cuma mampir dapat dikeluarkan dari hitungan.",
        steps: [
          "Isi total yang tertulis di struk.",
          "Ketuk nama yang tidak ikut bayar, lalu bagiannya akan berpindah ke yang lain.",
        ],
        note: "Rp100.000 tidak habis dibagi tiga. Karena itu Andi membayar Rp33.334, sedangkan Budi dan Citra Rp33.333, supaya jumlahnya tetap sama dengan struk.",
        scenario: "Ngopi Berempat, Dewi Cuma Mampir",
      },
      {
        id: "items",
        title: "Per Menu dan menu sharing",
        lead: "Untuk meja yang pesanannya beda jauh. Setiap orang membayar yang dimakannya, sedangkan menu yang dimakan bareng (shared dishes) dibagi ke orang yang ikut saja.",
        steps: [
          "Tulis nama menu, harga satuan, dan jumlahnya.",
          "Ketuk nama yang memakan menu itu. Jika tidak ada yang dipilih, menunya dibagi ke semua orang.",
          "Buka “Porsinya beda” jika pembagiannya tidak rata, misalnya 2 banding 1.",
          "Ketuk persen service dan PB1 di “Pajak, service, dan diskon”. Keduanya mengikuti nilai pesanan tiap orang.",
        ],
        note: "PB1 pada contoh ini 10% dari Rp287.700, yaitu harga menu yang sudah ditambah service. Raka yang memesan nasi goreng membayar Rp65.835, sedangkan Bima dengan sop buntutnya Rp112.035.",
        scenario: "Kafe Sharing Menu + PB1 10% & Service 5%",
      },
      {
        id: "percent",
        title: "Persentase",
        lead: "Dipakai ketika meja sudah sepakat soal persennya, misalnya atasan menanggung 40% dan timnya membagi sisanya.",
        steps: [
          "Geser persen seseorang atau ketik angkanya. Persen orang lain ikut menyesuaikan supaya jumlahnya tetap 100%.",
          "Ketuk gembok di sebelah angka yang sudah disepakati. Angka itu akan tetap walaupun yang lain digeser.",
          "Jika jumlahnya belum 100%, ketuk “Seimbangkan sisa ke 100%”.",
        ],
        note: "Pak Arif terkunci di 40% atau Rp340.000. Coba geser Nadia, dan yang berubah hanya Yoga dan Lia.",
        scenario: "Makan Siang Tim: Pak Arif Dikunci 40%",
      },
      {
        id: "weight",
        title: "Bobot atau beban berat",
        lead: "Cocok untuk porsi yang jelas beda tetapi tidak ada yang mau mencatat menunya. Orang dengan bobot 2x membayar dua kali lipat orang dengan bobot 1x.",
        steps: [
          "Semua orang mulai dari bobot 1x.",
          "Naikkan bobot orang yang makannya lebih banyak atau datang berdua. Angka di luar pilihan dapat diketik sendiri.",
          "Lihat persen di sebelah namanya, karena angka itulah bagiannya dari tagihan.",
        ],
        note: "Bobot Kak Dimas 2x dan ketiga juniornya 1x, jadi Rp500.000 dibagi menjadi lima bagian. Kak Dimas membayar dua bagian atau Rp200.000, dan setiap junior Rp100.000.",
        scenario: "Makan Bareng Senior: Beban Berat Rasio 2:1",
      },
      {
        id: "treat",
        title: "Traktir Sebagian",
        lead: "Ada yang menanggung sebagian dulu, lalu sisanya dibagi ke yang lain. Traktirannya boleh berupa nominal atau persen, dan yang mentraktir boleh lebih dari satu orang.",
        steps: [
          "Isi nominal di nama yang mentraktir, atau ganti satuannya ke persen.",
          "Nyalakan “Ikut membagi sisanya” jika yang mentraktir juga ikut patungan.",
          "Pilih apakah sisanya dibagi rata, memakai persentase, atau memakai bobot.",
        ],
        note: "Sinta menanggung Rp300.000 dari tagihan Rp780.000. Sisanya Rp480.000 dibagi ke empat temannya, masing-masing Rp120.000.",
        scenario: "Ulang Tahun: 1 Orang Traktir Rp300rb, Sisanya Patungan",
      },
      {
        id: "custom",
        title: "Nominal Bebas",
        lead: "Untuk meja yang sebagian orangnya sudah tahu harus membayar berapa. Nominal mereka dipakai apa adanya, lalu sisa tagihan dibagi rata ke orang yang kolomnya kosong.",
        steps: [
          "Isi nominal untuk orang yang angkanya sudah pasti.",
          "Biarkan kolom lainnya kosong supaya terisi dari sisa tagihan.",
          "Jika semua kolom terisi tetapi jumlahnya tidak cocok, selisihnya akan muncul sebagai “Kurang” atau “Lebih”.",
        ],
        note: "Gilang dan Ayu membayar sesuai pesanannya, Rp75.000 dan Rp60.000. Sisanya Rp280.000 ditanggung berdua oleh Doni dan Wulan.",
        scenario: "Dua Orang Bayar Pas, Sisanya Dibagi Dua",
      },
      {
        id: "settle",
        title: "Talangan dari beberapa orang",
        lead: "Kadang makanan dibayar satu orang dan minumannya dibayar orang lain. Catat siapa sudah membayar berapa, lalu daftar siapa transfer ke siapa akan disusun dengan transfer sesedikit mungkin.",
        steps: [
          "Buka “Siapa yang sudah bayar di kasir?”, lalu nyalakan hitungannya.",
          "Isi yang sudah dibayar tiap orang. Tombol “Isi sisanya” mengisi kekurangannya untuk Anda.",
          "Kirim daftar transfernya ke grup. Jika ada yang membayar untuk pasangannya, gabungkan dulu lewat “Bayar sekalian untuk pasangan atau keluarga”.",
        ],
        note: "Andi membayar Rp300.000 dan Budi Rp180.000, padahal bagian tiap orang Rp120.000. Tiga transfer sudah cukup untuk melunasi semuanya.",
        scenario: "Nongkrong Multi-Talangan: 2 Orang Bayar Terpisah",
      },
      {
        id: "discount",
        title: "Diskon dengan batas maksimal",
        lead: "Promo “diskon 30% maks. Rp50.000” berhenti di batasnya walaupun pesanannya besar. Potongannya dibagi sebanding dengan pesanan tiap orang, jadi yang memesan lebih mahal juga mendapat potongan lebih besar.",
        steps: [
          "Isi persen diskonnya di “Pajak, service, dan diskon”.",
          "Isi “Maksimal potongan” sesuai syarat promonya.",
          "Tambahkan ongkir atau parkir di “Biaya lain”, lalu pilih merata atau proporsional.",
        ],
        note: "30% dari Rp240.000 seharusnya Rp72.000, tetapi promonya berhenti di Rp50.000. Setelah ditambah ongkir Rp15.000, totalnya Rp205.000.",
        scenario: "Promo Diskon 30% Maks. Rp50rb",
      },
    ],
    end: {
      title: "Sudah siap menghitung?",
      text: "Tagihan yang Anda isi tersimpan otomatis di perangkat ini selama 48 jam. Pertanyaan soal pajak, pembulatan, dan privasi dijawab di halaman FAQ.",
      calculator: "Buka kalkulator",
      faq: "Baca FAQ",
    },
  },
  en: {
    title: "How to split a bill, from even shares to several payers",
    lead: "Most bills are done with an equal split. This page is for the more complicated nights, when someone treats part of the table or two people paid at the counter. Every number in the examples can be changed right here.",
    contents: "In this guide",
    basics: {
      id: "basics",
      title: "Four steps for an ordinary bill",
      steps: [
        {
          name: "Add everyone at the table",
          text: "A new bill starts with two people. Tap a name to change it, or paste a whole list from your group chat.",
        },
        {
          name: "Enter the total or the dishes",
          text: "For an equal split, the total on the receipt is enough. If the orders are far apart, choose By Item and enter each price.",
        },
        {
          name: "Add tax and service",
          text: "Open “Tax, service and discount” and tap the percentages. Skip this if the total you entered already includes them.",
        },
        {
          name: "Share the receipt",
          text: "Copy the summary into WhatsApp, save it as an image, or send a view-only link.",
        },
      ],
    },
    guides: [
      {
        id: "equal",
        title: "Equal",
        lead: "The quickest way when everyone ordered about the same. The total is split evenly, and anyone who only dropped by can be left out.",
        steps: [
          "Enter the total printed on the receipt.",
          "Tap the name of anyone who is not paying, and their share moves to the others.",
        ],
        note: "Rp100.000 does not divide by three. Andi pays Rp33.334 while Budi and Citra pay Rp33.333, so the sum still matches the receipt.",
        scenario: "Coffee for Four, Dewi Only Dropped By",
      },
      {
        id: "items",
        title: "By Item, with shared dishes",
        lead: "For tables where the orders are far apart. Everyone pays for what they ate, and shared dishes are only split between the people who had some.",
        steps: [
          "Enter the dish, its price and the quantity.",
          "Tap the names of everyone who had it. With nobody selected, the dish is shared by the whole table.",
          "Open “Uneven portions” if the split was not even, for example 2 to 1.",
          "Tap the service and PB1 percentages in “Tax, service and discount”. Both follow the value of each person's order.",
        ],
        note: "PB1 here is 10% of Rp287.700, which is the food plus service. Raka had the nasi goreng and pays Rp65.835, while Bima with the oxtail soup pays Rp112.035.",
        scenario: "Café Sharing Menu + 10% PB1 & 5% Service",
      },
      {
        id: "percent",
        title: "Percentage",
        lead: "For when the table has agreed on the numbers, say the manager covers 40% and the team shares the rest.",
        steps: [
          "Drag someone's percentage or type it. The others adjust so the total stays at 100%.",
          "Tap the lock next to a number that is settled. It stays put while the others move.",
          "If the sum is off, tap “Balance the rest to 100%”.",
        ],
        note: "Pak Arif is locked at 40%, or Rp340.000. Try dragging Nadia: only Yoga and Lia will move.",
        scenario: "Team Lunch: Pak Arif Locked at 40%",
      },
      {
        id: "weight",
        title: "Weighted",
        lead: "Good for portions that clearly differ when nobody wants to list the dishes. Someone at 2x pays twice as much as someone at 1x.",
        steps: [
          "Everyone starts at 1x.",
          "Raise the weight of anyone who ate more or brought a plus-one. You can also type a number that is not in the list.",
          "Check the percentage next to each name, because that is their share of the bill.",
        ],
        note: "Kak Dimas is at 2x and his three juniors at 1x, so Rp500.000 is cut into five parts. Kak Dimas pays two of them, Rp200.000, and each junior pays Rp100.000.",
        scenario: "Dinner with a Senior: Weighted 2:1",
      },
      {
        id: "treat",
        title: "Partial Treat",
        lead: "Someone covers part of the bill first and the others split what is left. A treat can be an amount or a percentage, and more than one person can host.",
        steps: [
          "Enter an amount next to the host, or switch the unit to percent.",
          "Turn on “Also shares the rest” if the host chips in for the remainder too.",
          "Choose whether the rest is split evenly, by percentage or by weight.",
        ],
        note: "Sinta covers Rp300.000 of a Rp780.000 bill. The remaining Rp480.000 is split between her four friends, Rp120.000 each.",
        scenario: "Birthday: One Host Covers Rp300k, Friends Split the Rest",
      },
      {
        id: "custom",
        title: "Exact Amounts",
        lead: "For tables where some people already know what they owe. Their amounts are used as they are, and the rest of the bill is split between everyone left blank.",
        steps: [
          "Enter an amount for anyone whose number is settled.",
          "Leave the other fields empty and they fill in from what is left.",
          "If every field is filled and the sum is off, the difference is shown as “short” or “over”.",
        ],
        note: "Gilang and Ayu pay for their own orders, Rp75.000 and Rp60.000. Doni and Wulan split the remaining Rp280.000.",
        scenario: "Two Pay Exact Amounts, Two Split the Rest",
      },
      {
        id: "settle",
        title: "When several people paid",
        lead: "Sometimes one person pays for the food and someone else gets the drinks. Note who paid what, and you get a list of who sends money to whom, with as few transfers as possible.",
        steps: [
          "Open “Who already paid at the counter?” and switch it on.",
          "Enter what each person paid. “Fill the rest” completes the last amount for you.",
          "Send the transfer list to your group. If someone is paying for their partner, merge the two first under “Pay for a partner or family”.",
        ],
        note: "Andi paid Rp300.000 and Budi paid Rp180.000, although everyone's share is Rp120.000. Three transfers settle it all.",
        scenario: "Night Out: Two People Paid Separately",
      },
      {
        id: "discount",
        title: "Discounts with a cap",
        lead: "A “30% off, max Rp50.000” promo stops at its cap no matter how big the order is. The discount follows each person's order, so a pricier order gets a bigger cut of it.",
        steps: [
          "Enter the percentage in “Tax, service and discount”.",
          "Enter the cap from the promo terms in “Maximum discount”.",
          "Add delivery or parking under “Other costs” and split it evenly or in proportion.",
        ],
        note: "30% of Rp240.000 would be Rp72.000, but this promo stops at Rp50.000. With Rp15.000 for delivery, the total is Rp205.000.",
        scenario: "Promo: 30% Off, Max Rp50k",
      },
    ],
    end: {
      title: "Ready to split?",
      text: "Your bill is saved on this device for 48 hours. Questions about tax, rounding and privacy are answered in the FAQ.",
      calculator: "Open the calculator",
      faq: "Read the FAQ",
    },
  },
};

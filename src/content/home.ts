import type { Mode } from "@/lib/calculator/types";
import type { Locale } from "@/lib/i18n";

interface Home {
  title: string;
  lead: string;
  why: {
    title: string;
    text: string[];
    table: Record<"guess" | "receipt" | "food" | "flat" | "service" | "tax" | "total" | "gap", string>;
  };
  modes: { title: string; lead: string; when: Record<Mode, string> };
  ask: { title: string; all: string };
  guide: { title: string; text: string; link: string };
}

/** The dinner in `why`. Its figures are checked against the engine in content.test.ts. */
export const WHY = { amount: 215_000, service: 500, tax: 1_000, people: 4 };

export const home: Record<Locale, Home> = {
  id: {
    title: "Split bill yang pas sampai rupiah terakhir",
    lead: "Isi siapa yang ikut dan berapa totalnya. Pajak, service, dan diskon dihitung otomatis.",
    why: {
      title: "Kenapa patungan sering kurang seribu",
      text: [
        "Makan Rp215.000 dengan service 5% dan PB1 10% sering dikira tinggal ditambah 15%, jadi Rp247.250. Di struk angkanya Rp248.325, karena PB1 dikenakan setelah service ditambahkan. Selisih Rp1.075 itu biasanya ditanggung orang yang menalangi.",
        "Rp248.325 pun tidak habis dibagi empat. Karena itu satu orang membayar Rp62.082 dan tiga lainnya Rp62.081, sehingga jumlahnya sama persis dengan struk.",
      ],
      table: {
        guess: "Dikira-kira",
        receipt: "Di struk",
        food: "Makanan",
        flat: "Ditambah 15%",
        service: "Service 5%",
        tax: "PB1 10%",
        total: "Total",
        gap: "Kurangnya",
      },
    },
    modes: {
      title: "Enam cara membagi tagihan",
      lead: "Bagi Rata sudah cukup untuk kebanyakan meja. Lima lainnya disiapkan untuk malam yang lebih rumit, dan semuanya dapat dicoba di panduan.",
      when: {
        equal: "Semua pesan kurang lebih sama, dan yang cuma mampir dapat dikeluarkan dari hitungan.",
        items: "Setiap orang membayar pesanannya. Pizza yang dimakan berdua hanya dibagi ke dua orang itu.",
        percent: "Meja sudah sepakat siapa menanggung berapa persen.",
        weight: "Ada yang porsinya dua kali lipat, tetapi tidak ada yang mau mencatat menu satu per satu.",
        treat: "Yang ulang tahun menanggung sebagian dulu, lalu sisanya dibagi ke teman-temannya.",
        custom: "Dua orang sudah tahu harus membayar berapa, jadi tinggal sisanya yang dibagi.",
      },
    },
    ask: { title: "Yang sering ditanyakan", all: "Semua pertanyaan" },
    guide: {
      title: "Belajar dari contoh",
      text: "Panduan berisi delapan tagihan yang angkanya dapat langsung diubah, dari ulang tahun yang ditraktir sebagian sampai nongkrong yang ditalangi dua orang.",
      link: "Buka panduan",
    },
  },
  en: {
    title: "Split the bill down to the last rupiah",
    lead: "Say who is in and what the total is. Tax, service and discounts are worked out for you.",
    why: {
      title: "Why the pot always comes up short",
      text: [
        "A Rp215.000 dinner with 5% service and 10% restaurant tax (PB1) looks like 15% extra, so everyone chips in for Rp247.250. The receipt says Rp248.325, because PB1 is charged after service is added. Whoever paid at the counter usually covers the missing Rp1.075.",
        "Rp248.325 does not divide by four either. One person pays Rp62.082 and the other three pay Rp62.081, which adds up to exactly what the receipt says.",
      ],
      table: {
        guess: "The guess",
        receipt: "The receipt",
        food: "Food",
        flat: "Plus 15%",
        service: "Service 5%",
        tax: "PB1 10%",
        total: "Total",
        gap: "Missing",
      },
    },
    modes: {
      title: "Six ways to split a bill",
      lead: "An equal split is enough for most tables. The other five are for more complicated nights, and you can try each of them in the guide.",
      when: {
        equal: "Everyone ordered about the same, and whoever only dropped by can be left out.",
        items: "Everyone pays for what they ordered. A pizza shared by two is only split between those two.",
        percent: "The table has already agreed who covers what percentage.",
        weight: "Someone had double portions, but nobody wants to write down every dish.",
        treat: "The birthday host covers part of the bill first, and friends split the rest.",
        custom: "Two people already know what they owe, so only the rest needs splitting.",
      },
    },
    ask: { title: "Common questions", all: "All questions" },
    guide: {
      title: "Learn from an example",
      text: "The guide has eight bills you can change on the spot, from a birthday that is partly treated to a night out where two people paid.",
      link: "Open the guide",
    },
  },
};

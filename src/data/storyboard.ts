export const DEFAULT_DIALOG_VO_URL: string | null = null;
export const DEFAULT_NARRATOR_VO_URL: string | null = null;

export interface DialogLine {
  speaker: 'Naya';
  text: string;
  start: number;
  end: number;
  audioStart: number;
  srcStart: number;
  srcEnd: number;
  voiceWindows?: [number, number][];
}

export interface NarrativeSegment {
  text: string;
  highlight?: boolean;
}

export interface NarrativeBeat {
  condition: string;
  segments: NarrativeSegment[];
  start: number;
  end: number;
}

export interface StoryboardScene {
  id: number;
  code: string;
  title: string;
  start: number;
  end: number;
  timeRangeLabel: string;
  location: string;
  lighting:
    | 'Pagi · Kamar'
    | 'Pagi ke Siang'
    | 'Pagi Cerah'
    | 'Sore · Halte'
    | 'Malam · Lampu Tidur';
  camera: string;
  visualAction: string;
  continuityNote: string;
  narratorText: string;
  narratorStart: number;
  narratorEnd: number;
  ttsScriptLine: string;
  narrativeBeats: NarrativeBeat[];
  dialogs: DialogLine[];
  audioCues: string;
}

export const VIDEO_SPECS = {
  title: 'Lima Menit Lagi',
  subtitle: 'Animasi 2D Minimalist Stickman · Comedy · Slice of Life · @serasaanim',
  duration: 63,
  width: 1080,
  height: 1920,
  fps: 30,
  aspectRatio: '9:16',
} as const;

export const CLOSING_MESSAGE = {
  headline: 'LIMA MENIT LAGI',
  quote: '“Jangan biarkan lima menit mengatur seluruh harimu.”',
  subtext:
    'Kadang, perubahan besar dimulai dari kebiasaan kecil yang kita ubah hari ini.',
} as const;

export const STORYBOARD_SCENES: StoryboardScene[] = [
  {
    id: 1,
    code: 'Scene 01',
    title: 'Lima Menit Lagi',
    start: 0,
    end: 7,
    timeRangeLabel: '00:00–00:07',
    location: 'Kamar Naya, pagi hari',
    lighting: 'Pagi · Kamar',
    camera:
      'Wide shot kamar sebagai establishing, cut ke close-up layar smartphone 06.00, lalu medium shot Naya menarik selimut',
    visualAction:
      'Smartphone di meja samping kasur menunjukkan pukul 06.00 dan alarm berbunyi nyaring. Naya membuka sedikit matanya, meraba meja, mematikan alarm, lalu menarik selimut biru hingga menutupi tubuh dan kembali tidur.',
    continuityNote:
      'Kamar berdinding navy, kasur single berselimut biru, bantal putih, smartphone hitam, serta Naya berkaos sage green dan celana abu-abu.',
    narratorText:
      'Pagi hari, alarm Naya berbunyi pukul enam. Tapi seperti biasa, ia punya satu jawaban andalan.',
    narratorStart: 0.15,
    narratorEnd: 4.9,
    ttsScriptLine:
      '[casual, slightly amused] Pagi hari, alarm Naya berbunyi pukul enam. [pause] Tapi seperti biasa, ia punya satu jawaban andalan.',
    narrativeBeats: [
      {
        condition: 'PAGI · PUKUL 06.00',
        segments: [
          { text: 'Alarm Naya berbunyi tepat ' },
          { text: 'pukul enam pagi.', highlight: true },
        ],
        start: 0.1,
        end: 3.4,
      },
      {
        condition: 'JAWABAN ANDALAN',
        segments: [
          { text: 'Tapi seperti biasa, ia punya satu ' },
          { text: 'jawaban andalan.', highlight: true },
        ],
        start: 3.4,
        end: 6.9,
      },
    ],
    dialogs: [
      {
        speaker: 'Naya',
        text: 'Lima menit lagi deh...',
        start: 4.2,
        end: 6.65,
        audioStart: 4.2,
        srcStart: 0,
        srcEnd: 2.0,
      },
    ],
    audioCues: 'Dering alarm pagi, gesekan selimut, musik komedi ringan.',
  },
  {
    id: 2,
    code: 'Scene 02',
    title: 'Sebentar Lagi',
    start: 7,
    end: 13,
    timeRangeLabel: '00:07–00:13',
    location: 'Kamar Naya, pagi ke siang',
    lighting: 'Pagi ke Siang',
    camera:
      'Close-up jam 06.05, medium shot Naya membalikkan badan, lalu time-lapse cahaya matahari di jendela semakin tinggi',
    visualAction:
      'Alarm berbunyi lagi dan layar menunjukkan 06.05. Naya mematikannya tanpa membuka mata, membalikkan badan, dan menarik selimut biru kembali. Matahari bergerak naik di balik jendela kamar.',
    continuityNote:
      'Posisi smartphone hitam di meja samping tidak berubah; cahaya di jendela berubah hangat menuju terang.',
    narratorText:
      'Katanya cuma lima menit. Tapi lima menit itu ternyata punya kemampuan berubah menjadi satu jam.',
    narratorStart: 7.15,
    narratorEnd: 12.6,
    ttsScriptLine:
      '[playful] Katanya cuma lima menit. [pause] Tapi lima menit itu ternyata punya kemampuan berubah menjadi satu jam.',
    narrativeBeats: [
      {
        condition: 'ALARM 06.05',
        segments: [
          { text: 'Katanya cuma ' },
          { text: 'lima menit.', highlight: true },
        ],
        start: 7.1,
        end: 9.7,
      },
      {
        condition: 'TIME-LAPSE WAKTU',
        segments: [
          { text: 'Tapi lima menit itu ternyata bisa berubah menjadi ' },
          { text: 'satu jam.', highlight: true },
        ],
        start: 9.7,
        end: 12.9,
      },
    ],
    dialogs: [
      {
        speaker: 'Naya',
        text: 'Sebentar lagi...',
        start: 7.8,
        end: 10.1,
        audioStart: 7.8,
        srcStart: 0,
        srcEnd: 2.0,
      },
    ],
    audioCues: 'Alarm berulang, efek whoosh transisi waktu, musik komedi meningkat.',
  },
  {
    id: 3,
    code: 'Scene 03',
    title: 'Kok Sudah Jam Tujuh?!',
    start: 13,
    end: 20,
    timeRangeLabel: '00:13–00:20',
    location: 'Kamar Naya, pagi terang',
    lighting: 'Pagi Cerah',
    camera:
      'Close-up mata melebar, insert layar 07.15, zoom cepat pada ekspresi terkejut, lalu medium shot Naya melompat dari kasur',
    visualAction:
      'Naya tiba-tiba membuka mata lebar, meraih smartphone, dan melihat angka 07.15. Ia langsung duduk tegak, selimut biru terlempar ke samping kasur, lalu ia melompat panik keluar dari kasur.',
    continuityNote:
      'Selimut tetap biru di atas kasur. Layar jam 07.15 terbaca tegas di tengah frame.',
    narratorText:
      'Sayangnya, Naya lupa satu hal. Waktu tidak pernah ikut menunggu orang yang masih ingin tidur.',
    narratorStart: 13.15,
    narratorEnd: 19.6,
    ttsScriptLine:
      '[energetic] Sayangnya, Naya lupa satu hal. Waktu tidak pernah ikut menunggu orang yang masih ingin tidur.',
    narrativeBeats: [
      {
        condition: 'PUKUL 07.15!',
        segments: [
          { text: 'Sayangnya, Naya lupa satu hal tentang ' },
          { text: 'waktu.', highlight: true },
        ],
        start: 13.1,
        end: 16.5,
      },
      {
        condition: 'TERLAMBAT',
        segments: [
          { text: 'Waktu tidak pernah menunggu orang yang ' },
          { text: 'masih ingin tidur.', highlight: true },
        ],
        start: 16.5,
        end: 19.9,
      },
    ],
    dialogs: [
      {
        speaker: 'Naya',
        text: 'HAH?! JAM TUJUH LEWAT?!',
        start: 15.1,
        end: 18.6,
        audioStart: 15.1,
        srcStart: 0,
        srcEnd: 2.5,
      },
    ],
    audioCues: 'Efek kaget mendadak, musik komedi tempo cepat, alarm berhenti.',
  },
  {
    id: 4,
    code: 'Scene 04',
    title: 'Pagi yang Kacau',
    start: 20,
    end: 29,
    timeRangeLabel: '00:20–00:29',
    location: 'Kamar mandi dan ruang depan',
    lighting: 'Pagi Cerah',
    camera:
      'Potongan cepat (quick cuts): sikat gigi, air keran, memakai sepatu putih, dan meraih ransel hitam sambil melirik jam',
    visualAction:
      'Naya berlari ke kamar mandi, menyikat gigi dan mencuci muka terburu-buru, lalu bergegas ke ruang depan memakai sepatu putih, meraih ransel hitam, dan melesat keluar pintu.',
    continuityNote:
      'Kaos oversized sage green, celana abu-abu, sikat gigi biru, handuk putih, sepatu putih, dan ransel hitam tetap konsisten.',
    narratorText:
      'Seperti biasa, begitu sadar terlambat, semua hal harus dilakukan dalam waktu bersamaan.',
    narratorStart: 20.2,
    narratorEnd: 28.4,
    ttsScriptLine:
      '[fast, comedic] Seperti biasa, begitu sadar terlambat, semua hal harus dilakukan dalam waktu bersamaan.',
    narrativeBeats: [
      {
        condition: 'KAMAR MANDI · TERBURU-BURU',
        segments: [
          { text: 'Begitu sadar terlambat, semua hal terasa ' },
          { text: 'kacau balau.', highlight: true },
        ],
        start: 20.1,
        end: 24.4,
      },
      {
        condition: 'MODE KEJAR WAKTU',
        segments: [
          { text: 'Semua rutinitas pagi harus dilakukan ' },
          { text: 'bersamaan!', highlight: true },
        ],
        start: 24.4,
        end: 28.9,
      },
    ],
    dialogs: [
      {
        speaker: 'Naya',
        text: 'Aduh, aduh! Kenapa nggak bangun dari tadi?!',
        start: 22.8,
        end: 27.6,
        audioStart: 22.8,
        srcStart: 0,
        srcEnd: 3.0,
      },
    ],
    audioCues: 'Sikat gigi cepat, percikan air keran, langkah kaki cepat, musik komedi lincah.',
  },
  {
    id: 5,
    code: 'Scene 05',
    title: 'Lupa Dompet',
    start: 29,
    end: 36,
    timeRangeLabel: '00:29–00:36',
    location: 'Depan rumah',
    lighting: 'Pagi Cerah',
    camera:
      'Wide shot depan rumah, close-up tangan mengecek ransel hitam yang kosong, lalu tracking shot Naya berlari masuk lagi',
    visualAction:
      'Naya berlari keluar pintu, tiba-tiba mengerem mendadak, memeriksa ransel hitamnya, dan sadar dompet cokelat tua tertinggal di meja kecil ruang depan. Ia berbalik lari mengambil dompet lalu melesat keluar lagi.',
    continuityNote:
      'Ransel tetap hitam dan dompet selalu cokelat tua di atas meja kecil kayu.',
    narratorText:
      'Belum selesai sampai di situ. Karena terburu-buru, ia bahkan hampir meninggalkan barang yang paling penting.',
    narratorStart: 29.15,
    narratorEnd: 35.4,
    ttsScriptLine:
      '[amused] Belum selesai sampai di situ. Karena terburu-buru, ia bahkan hampir meninggalkan barang yang paling penting.',
    narrativeBeats: [
      {
        condition: 'DEPAN RUMAH',
        segments: [
          { text: 'Belum selesai sampai di situ, ia mendadak ' },
          { text: 'berhenti.', highlight: true },
        ],
        start: 29.1,
        end: 32.5,
      },
      {
        condition: 'TERTINGGAL',
        segments: [
          { text: 'Karena terburu-buru, ia hampir melupakan ' },
          { text: 'barang paling penting.', highlight: true },
        ],
        start: 32.5,
        end: 35.9,
      },
    ],
    dialogs: [
      {
        speaker: 'Naya',
        text: 'Dompetku!',
        start: 31.4,
        end: 34.4,
        audioStart: 31.4,
        srcStart: 0,
        srcEnd: 1.5,
      },
    ],
    audioCues: 'Efek rem mendadak, langkah kaki buru-buru, musik komedi.',
  },
  {
    id: 6,
    code: 'Scene 06',
    title: 'Bus Sudah Pergi',
    start: 36,
    end: 44,
    timeRangeLabel: '00:36–00:44',
    location: 'Halte bus kota',
    lighting: 'Sore · Halte',
    camera:
      'Wide shot halte dan jalan raya, side view Naya berlari mengejar, lalu medium shot bahu turun saat bus menjauh',
    visualAction:
      'Naya tiba di halte bus dengan napas terengah-engah. Bus kota yang biasa ia naiki baru saja berangkat. Ia mengangkat tangan memanggil, tetapi bus terus menjauh hingga hilang dari frame. Naya berhenti dan menunduk lemas.',
    continuityNote:
      'Bangku halte, tiang halte, jalan raya, dan siluet gedung kota tetap konsisten.',
    narratorText:
      'Dan akhirnya, semua kepanikannya berujung pada satu hal. Bus yang biasa ia naiki sudah pergi.',
    narratorStart: 36.15,
    narratorEnd: 43.3,
    ttsScriptLine:
      '[softly disappointed] Dan akhirnya, semua kepanikannya berujung pada satu hal. Bus yang biasa ia naiki sudah pergi.',
    narrativeBeats: [
      {
        condition: 'HALTE BUS',
        segments: [
          { text: 'Semua kepanikannya berujung pada ' },
          { text: 'satu hal.', highlight: true },
        ],
        start: 36.1,
        end: 39.8,
      },
      {
        condition: 'KETINGGALAN',
        segments: [
          { text: 'Bus yang biasa ia naiki ' },
          { text: 'sudah pergi.', highlight: true },
        ],
        start: 39.8,
        end: 43.9,
      },
    ],
    dialogs: [
      {
        speaker: 'Naya',
        text: 'Yah... ketinggalan!',
        start: 40.3,
        end: 43.2,
        audioStart: 40.3,
        srcStart: 0,
        srcEnd: 2.0,
      },
    ],
    audioCues: 'Deru bus menjauh, musik komedi turun menjadi melankolis pelan.',
  },
  {
    id: 7,
    code: 'Scene 07',
    title: 'Belajar dari Kesalahan',
    start: 44,
    end: 52,
    timeRangeLabel: '00:44–00:52',
    location: 'Kamar Naya, malam hari',
    lighting: 'Malam · Lampu Tidur',
    camera:
      'Medium shot Naya duduk di kasur, insert layar alarm 05.45, shot ransel rapi di dekat pintu, lalu lampu tidur padam hangat',
    visualAction:
      'Malam harinya Naya duduk di kasur dengan wajah lelah namun bertekad. Ia mengatur alarm pukul 05.45, menyiapkan ransel hitam dan pakaian rapi untuk besok, meletakkan smartphone di meja, lalu mematikan lampu tidur kuning hangat.',
    continuityNote:
      'Tata letak kamar persis sama dengan Scene 01–03, kali ini dengan cahaya lampu tidur kuning hangat dan langit malam di jendela.',
    narratorText:
      'Malam itu, Naya akhirnya sadar. Masalahnya bukan karena ia tidak punya waktu, tetapi karena terlalu sering menunda.',
    narratorStart: 44.15,
    narratorEnd: 51.3,
    ttsScriptLine:
      '[warm, reflective] Malam itu, Naya akhirnya sadar. Masalahnya bukan karena ia tidak punya waktu, tetapi karena terlalu sering menunda.',
    narrativeBeats: [
      {
        condition: 'MALAM · REFLEKSI',
        segments: [
          { text: 'Malam itu, Naya akhirnya ' },
          { text: 'sadar.', highlight: true },
        ],
        start: 44.1,
        end: 47.6,
      },
      {
        condition: 'ALARM 05.45',
        segments: [
          { text: 'Masalahnya bukan kurang waktu, tapi terlalu sering ' },
          { text: 'menunda.', highlight: true },
        ],
        start: 47.6,
        end: 51.9,
      },
    ],
    dialogs: [
      {
        speaker: 'Naya',
        text: 'Besok harus bangun pagi. Nggak boleh kejadian lagi.',
        start: 45.6,
        end: 50.6,
        audioStart: 45.6,
        srcStart: 0,
        srcEnd: 3.0,
      },
    ],
    audioCues: 'Piano lembut hangat, klik pengaturan alarm, saklar lampu tidur dimatikan.',
  },
  {
    id: 8,
    code: 'Scene 08',
    title: 'Kebiasaan Lama',
    start: 52,
    end: 63,
    timeRangeLabel: '00:52–01:03',
    location: 'Kamar Naya, pagi hari',
    lighting: 'Pagi · Kamar',
    camera:
      'Medium shot Naya bangun tersenyum bangga pukul 05.45, close-up notifikasi HP, transisi cepat ke 07.10, zoom kaget, lalu kartu penutup',
    visualAction:
      'Alarm 05.45 berbunyi. Naya duduk tegak dan tersenyum bangga! Ia meraih HP untuk sekadar cek notifikasi sebentar. Sekejap waktu melompat ke pukul 07.10 — Naya kembali panik dengan wajah terkejut!',
    continuityNote:
      'Urutan jam 05.45 → 07.10 terbaca sangat jelas sebelum layar memudar ke pesan penutup Lima Menit Lagi.',
    narratorText:
      'Ternyata, mengubah kebiasaan memang tidak semudah mengatur alarm.',
    narratorStart: 52.2,
    narratorEnd: 59.4,
    ttsScriptLine:
      '[bright, comedic punchline] Ternyata, mengubah kebiasaan memang tidak semudah mengatur alarm.',
    narrativeBeats: [
      {
        condition: 'PAGI · PUKUL 05.45',
        segments: [
          { text: 'Bangun tepat waktu, tapi cek notifikasi ' },
          { text: 'sebentar...', highlight: true },
        ],
        start: 52.1,
        end: 56.1,
      },
      {
        condition: 'PUKUL 07.10!',
        segments: [
          { text: 'Ternyata, mengubah kebiasaan tak semudah ' },
          { text: 'mengatur alarm.', highlight: true },
        ],
        start: 56.1,
        end: 59.95,
      },
    ],
    dialogs: [
      {
        speaker: 'Naya',
        text: 'Sebentar, cek notifikasi dulu...',
        start: 53.3,
        end: 56.0,
        audioStart: 53.3,
        srcStart: 0,
        srcEnd: 2.0,
      },
      {
        speaker: 'Naya',
        text: 'ASTAGA! KOK BALIK LAGI?!',
        start: 57.1,
        end: 59.8,
        audioStart: 57.1,
        srcStart: 0,
        srcEnd: 2.0,
      },
    ],
    audioCues: 'Alarm pagi ceria, notifikasi masuk, efek lompat waktu, musik berhenti mendadak!',
  },
];

export const FULL_TTS_NARRATION_SCRIPT = STORYBOARD_SCENES.map(
  (s) => s.ttsScriptLine
).join('\n\n');

export interface VisualGuideItem {
  element: string;
  rule: string;
  swatches: { label: string; color: string }[];
}

export const VISUAL_CONTINUITY_GUIDE: VisualGuideItem[] = [
  {
    element: 'Naya — Tokoh Utama',
    rule: 'Perempuan muda dengan kepala bulat putih krem, rambut hitam sebahu, mata ekspresif, kaos oversized sage green, celana panjang abu-abu, dan sandal rumah sederhana.',
    swatches: [
      { label: 'Kepala Krem', color: '#FFF7EA' },
      { label: 'Rambut Hitam', color: '#161820' },
      { label: 'Kaos Sage Green', color: '#7C9E82' },
      { label: 'Celana Abu-abu', color: '#6E7480' },
    ],
  },
  {
    element: 'Pencahayaan Pagi, Sore & Malam',
    rule: 'Tiga suasana pencahayaan konsisten: pagi hari lembut bernuansa biru-krem, sore hangat keemasan di halte bus, dan malam kamar dengan lampu tidur kuning hangat.',
    swatches: [
      { label: 'Pagi Cerah', color: '#8DC6F2' },
      { label: 'Sore Hangat', color: '#F0A460' },
      { label: 'Dinding Navy', color: '#1F2D4A' },
      { label: 'Lampu Tidur', color: '#F6C453' },
    ],
  },
  {
    element: 'Lokasi & Tata Letak Tetap',
    rule: 'Kamar tidur Naya (kasur berselimut biru, bantal putih, meja samping, lemari cokelat, jendela bertirai), kamar mandi, ruang depan, dan halte bus kota.',
    swatches: [
      { label: 'Selimut Biru', color: '#4B78B8' },
      { label: 'Lemari Kayu', color: '#6E4A30' },
      { label: 'Keramik Kamar Mandi', color: '#DCE8EC' },
      { label: 'Bus Kota', color: '#E07A48' },
    ],
  },
  {
    element: 'Properti & Alur Jam Ketat',
    rule: 'Smartphone selalu hitam, ransel hitam, dompet cokelat tua, sikat gigi biru. Perubahan waktu di layar mengikuti urutan 06.00 → 06.05 → 07.15 → alarm 05.45 → 07.10.',
    swatches: [
      { label: 'Smartphone Hitam', color: '#141720' },
      { label: 'Dompet Cokelat', color: '#5A3A24' },
      { label: 'Sikat Gigi Biru', color: '#4FA3E0' },
      { label: 'Teks Sorotan', color: '#F2BA59' },
    ],
  },
];

export function getSceneAtTime(time: number): StoryboardScene {
  const clamped = Math.max(0, Math.min(VIDEO_SPECS.duration - 0.001, time));
  return (
    STORYBOARD_SCENES.find((s) => clamped >= s.start && clamped < s.end) ??
    STORYBOARD_SCENES[STORYBOARD_SCENES.length - 1]
  );
}

export const ALL_NARRATIVE_BEATS: NarrativeBeat[] = STORYBOARD_SCENES.flatMap(
  (s) => s.narrativeBeats
);

export const ALL_DIALOG_CUES: DialogLine[] = STORYBOARD_SCENES.flatMap(
  (s) => s.dialogs
);

export function getNarrativeBeatAtTime(
  time: number,
  customBeats?: NarrativeBeat[]
): NarrativeBeat | undefined {
  const source = customBeats && customBeats.length > 0 ? customBeats : ALL_NARRATIVE_BEATS;
  return source.find((b) => time >= b.start && time <= b.end);
}

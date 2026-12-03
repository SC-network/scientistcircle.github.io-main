/*
  DATA ALBUM DOKUMENTASI
  ---------------------
  Untuk menambah kegiatan baru: salin satu blok { ... } di bawah, ganti isinya.
  Untuk menambah foto/video: tambahkan satu baris di array "foto" atau "video".
  Halaman album dibuka lewat:  album.html?k=<id>   (contoh: album.html?k=lcc)

  Struktur folder yang disarankan:
    dokumentasi/lcc/cover.jpg
    dokumentasi/lcc/foto/01.jpg          (ukuran penuh, lebar maks ~1600px)
    dokumentasi/lcc/foto/thumb/01.jpg    (thumbnail ~400px, opsional tapi disarankan)
    dokumentasi/lcc/video/klip1.mp4      (klip pendek, kompres dulu)
    dokumentasi/lcc/video/klip1.jpg      (poster / gambar sampul video)

  Video panjang sebaiknya lewat YouTube: { tipe: "youtube", id: "KODE_VIDEO", judul: "..." }
*/
const KEGIATAN = [
  {
    id: "lcc",
    judul: "LCC (Lomba Cerdas Cermat)",
    tanggal: "2026-00-00",            // ganti: format TAHUN-BULAN-TANGGAL
    deskripsi: "Dokumentasi kegiatan LCC Scientist Circle. Ganti teks ini dengan deskripsi singkat kegiatan.",
    cover: "dokumentasi/lcc/cover.jpg",
    foto: [
      { src: "dokumentasi/lcc/foto/01.jpg", thumb: "dokumentasi/lcc/foto/thumb/01.jpg", alt: "Peserta LCC sedang berdiskusi" },
      { src: "dokumentasi/lcc/foto/02.jpg", thumb: "dokumentasi/lcc/foto/thumb/02.jpg", alt: "Suasana babak final LCC" },
      { src: "dokumentasi/lcc/foto/03.jpg", thumb: "dokumentasi/lcc/foto/thumb/03.jpg", alt: "Penyerahan piala pemenang" }
    ],
    video: [
      { tipe: "file", src: "dokumentasi/lcc/video/klip1.mp4", poster: "dokumentasi/lcc/video/klip1.jpg", judul: "Cuplikan babak final" },
      { tipe: "youtube", id: "GANTI_KODE_VIDEO", judul: "Video lengkap kegiatan" }
    ]
  },
  {
    id: "kegiatan2",
    judul: "Kegiatan Kedua",
    tanggal: "2026-00-00",
    deskripsi: "Ganti dengan deskripsi kegiatan kedua.",
    cover: "dokumentasi/kegiatan2/cover.jpg",
    foto: [
      { src: "dokumentasi/kegiatan2/foto/01.jpg", thumb: "dokumentasi/kegiatan2/foto/thumb/01.jpg", alt: "Deskripsi foto 1" }
    ],
    video: []
  },
  {
    id: "kegiatan3",
    judul: "Kegiatan Ketiga",
    tanggal: "2026-00-00",
    deskripsi: "Ganti dengan deskripsi kegiatan ketiga.",
    cover: "dokumentasi/kegiatan3/cover.jpg",
    foto: [
      { src: "dokumentasi/kegiatan3/foto/01.jpg", thumb: "dokumentasi/kegiatan3/foto/thumb/01.jpg", alt: "Deskripsi foto 1" }
    ],
    video: []
  }
];

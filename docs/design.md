# Design: examforti

Satu arah desain, dipilih dari brief pemilik: *"yang bagus, full animation tapi jangan berlebihan"*. Mockup yang bisa diklik: `design/mockup.html` (buka langsung di browser; kata sandi contoh `demo`; `?screen=unlock|unlock-busy|unlock-error|unlock-failed|home|home-first|practice|feedback|wrong|diff|vote|skip|grid|zoom|reset|summary` membuka layar tertentu). Semua soal di mockup **buatan sendiri**, bukan konten ujian.

Suasana: tenang, fokus belajar, gelap-indigo dengan aksen ungu-biru lembut. Ikuti sistem terang/gelap lewat `prefers-color-scheme`. UI berbahasa Indonesia; soal, opsi, penjelasan tetap Inggris.

## Token (salin ke CSS)

| Token | Gelap | Terang | Kontras teks pada bg / surface |
|---|---|---|---|
| `--bg` | `#0f1220` | `#f5f6fb` | |
| `--surface` | `#181c30` | `#ffffff` | |
| `--surface-2` | `#20253d` | `#eceffa` | |
| `--border` | `#2d3354` | `#d5d9ec` | (dekoratif) |
| `--text` | `#eef0f8` | `#161a2e` | 16.4 / 14.8 · 15.9 / 17.2 |
| `--muted` | `#a3a9c4` | `#566080` | 8.0 / 7.2 · 5.8 / 6.2 |
| `--accent` | `#8b98ff` | `#3f4fd0` | 7.1 / 6.4 · 6.0 / 6.5 |
| `--on-accent` (teks di tombol utama) | `#0f1220` | `#ffffff` | 7.1 · 6.5 |
| `--ok` | `#4ade80` | `#146c36` | 10.7 / 9.7 · ≥ 5.0 |
| `--warn` | `#fbbf24` | `#9a5700` | 11.2 / 10.1 · 5.2 / 5.6 |
| `--bad` | `#ff8a98` | `#b3243a` | 8.3 / 7.5 · 6.0 / 6.5 |

Semua pasangan teks/latar ≥ 4.5:1 (rumus WCAG), **termasuk teks berwarna di atas latar tint** (`--accent-bg`, `--ok-bg`, `--bad-bg`, rgba kuning penanda): dihitung terburuk di atas `--bg`, `--surface` dan `--surface-2`: gelap ≥ 4.53, terang ≥ 4.65. Warna tint terang `--accent-bg` = `rgba(63,79,208,.10)`, `--bad-bg` = `rgba(179,36,58,.09)`. Teks di dalam lencana pada tombol utama memakai `--on-accent` di atas `--accent` (dibalik). Benar/salah tidak hanya warna: selalu ditambah ikon ✓ / ✕ dan teks.

- **Font**: `Inter`, jatuh ke `system-ui` (tanpa CDN). Mono: `ui-monospace`. Skala: 13 (label), 14 (kecil), 16 (isi), 18 (soal, judul hasil), 20 (h2), 28–32 (h1, angka statistik). Tebal 400/500/600/700. Tinggi baris 1.5 (soal 1.55, penjelasan 1.6).
- **Spacing**: 4 / 8 / 12 / 16 / 24 / 32 / 48 (`--s1…--s7`). **Radius**: 8 / 14 / 22. **Bayangan**: `0 8px 24px rgba(0,0,0,.35)` (terang: `rgba(30,40,90,.12)`).
- **Ikon**: satu set garis 2px (gaya Lucide) sebagai SVG inline; tombol ikon wajib `aria-label`.
- **Target sentuh** ≥ 44px (tombol 48px, opsi ≥ 56px). Lebar isi maks 720px, satu kolom di HP dan laptop.

## Gerak

Prinsip: gerak menjelaskan perubahan, bukan hiasan. Durasi 150ms (hover/tekan), 240ms (opsi, geser soal), 420ms (layar masuk, panel umpan balik). Easing `cubic-bezier(.2,.7,.2,1)`.

| Di mana | Gerak |
|---|---|
| Layar ganti | fade + naik 12px |
| Soal berikutnya/sebelumnya | geser 24px dari kanan/kiri + fade |
| Opsi muncul | berurutan, jeda 50ms |
| Opsi dipilih | warna/garis berubah, hover geser 3px |
| Benar | opsi "pop" 1.02× |
| Salah | opsi bergoyang 0.4s (hanya opsi yang salah) |
| Penjelasan | panel membuka (grid-rows 0fr→1fr) + fade |
| Progress bar & cincin skor | lebar/stroke bertransisi; angka dihitung naik |
| Tanda soal | ikon terisi + pop |
| Kata sandi salah | formulir bergoyang |
| Dialog | fade + naik; latar blur ringan |

**`prefers-reduced-motion: reduce`**: semua animasi/transisi menjadi ~0ms (satu aturan global), hitung-naik angka dilewati, scroll tanpa smooth.

## Layar

1. **Kunci**: logo, judul, satu input kata sandi (label terlihat), tombol "Buka kunci". Tiga keadaan, masing-masing dengan teks sendiri di `role="alert"`:
   - **Sibuk**: setelah kirim, tombol `disabled` dan berubah "Membuka…" (ikon berputar, `aria-busy`), input juga `disabled`, supaya tidak ada ketukan ganda selama PBKDF2 (≥ 1 detik di HP). Kembali normal begitu selesai.
   - **Sandi salah**: "Kata sandi salah. Coba lagi." + ikon, input `aria-invalid`, formulir bergoyang, fokus kembali ke input dan teksnya terpilih.
   - **Gagal muat**: "Data soal gagal dimuat. Muat ulang halaman." (offline, `bundle.bin` hilang): terpisah dari sandi salah, input tidak ditandai salah. "Buka kunci" disembunyikan dan input dinonaktifkan (mengulang sandi tidak menolong); satu-satunya tombol utama adalah **"Muat ulang halaman"** (`location.reload()`), yang langsung mendapat fokus.
   Diminta setiap kunjungan.
2. **Beranda**: nama ujian; tiga statistik (Terjawab, Benar, Ditandai) dengan hitung-naik; progres 31/84; tombol utama "Lanjutkan dari soal #N"; "Mulai dari awal"; "Ulangi yang salah" (lencana jumlah, seluruh *wrong set*); "Soal bertanda" (lencana); saklar "Acak urutan soal & opsi" (`role="switch"`); "Reset progres" (merah, outline) membuka dialog konfirmasi. Tombol yang jumlahnya 0 `disabled`.
   **Kunjungan pertama (belum ada progres/run)**: satu tombol utama **"Mulai latihan"**; tidak ada "Lanjutkan" dan "Mulai dari awal". Statistik 0, progres 0 / 84, "Ulangi yang salah" dan "Soal bertanda" `disabled` (lencana 0). Keadaan yang sama muncul setelah reset.
3. **Latihan**: baris atas (beranda, "Soal x dari y", persen, progress bar, tombol daftar soal); lencana `Soal #N`; soal; exhibit (ketuk membuka dialog zoom, dapat digulir) bila ada; petunjuk "Pilih tepat 2 jawaban" untuk multi; opsi **A–F** (kontrak membolehkan sampai 6 opsi; huruf ditulis ulang saat diacak); bar bawah: sebelumnya, tandai, **Periksa** (nonaktif sampai jumlah pilihan pas) → berubah jadi **Berikutnya/Selesai**, berikutnya.
   - **Bar bawah menempel** (`position: sticky; bottom: 0`), dengan latar `--bg` dan garis atas `1px solid var(--border)`, supaya "Berikutnya" tetap terlihat di bawah kartu umpan balik yang panjang. Halaman memakai `scroll-padding-bottom` setinggi bar agar fokus dan scroll tidak tersembunyi di baliknya. Toast muncul **di atas** bar, tidak pernah menutupinya.
   - **Zoom exhibit**: di ≥ 900px dialognya melebar sampai `min(96vw, 1200px)`; di HP gambar tetap besar dan bisa digulir.
   - **Opsi = `<input type="radio">` (tunggal) / `<input type="checkbox">` (multi) di dalam `<label>`**, dikelompokkan dalam `<fieldset aria-labelledby>` ke teks soal. Input disembunyikan secara visual (bukan `display:none`) dan menampilkan cincin fokus di label. Panah, pengelompokan dan pengumuman datang gratis dari browser.
   - **Melewati diizinkan**: "Berikutnya" (panah →) selalu aktif tanpa menjawab; di soal terakhir panah itu menjadi "Selesaikan latihan". Soal yang dilewati **dihitung belum dijawab** (tidak benar, tidak salah, tidak masuk wrong set, kotak di daftar soal tetap netral). Skor = benar ÷ jumlah soal dalam sesi.
   - **Setelah Periksa**: opsi benar hijau + ✓, pilihan salah merah + ✕, jawaban benar yang terlewat bergaris putus hijau + ✓. Teks status untuk pembaca layar ("(benar)", "(pilihanmu, salah)", "(jawaban benar yang terlewat)") memakai kelas `.sr` (visually-hidden), **bukan atribut `hidden`**. Umpan balik: "Benar!" / "Kurang tepat", penjelasan Inggris, lalu tabel *Kunci jawaban kami / Jawaban ExamTopics / Vote komunitas* (bar vote).
   - **Huruf di umpan balik**: ketiga baris (kunci, ExamTopics, vote) **selalu memakai huruf yang sedang tampil** (setelah acak), dipetakan dari opsi, bukan huruf asli data. **Penjelasan menyebut opsi lewat isinya, tidak pernah lewat huruf** (aturan ini juga ada di `docs/api.md`, dari Tari), karena huruf berubah saat diacak.
   - **Peringatan kuning** muncul bila kunci kami berbeda dari jawaban ExamTopics **atau** dari vote teratas: "Kunci kami berbeda dari ExamTopics / vote komunitas / ExamTopics dan vote komunitas — lihat penjelasan".
   - **Pintasan** A–F, Enter, ←/→ hanya aktif **bila fokus tidak berada di kontrol lain** (tombol, tautan, input, dsb.), jadi Enter di tombol "Tandai soal" menandai, bukan Periksa. Pengecualian: fokus di radio/checkbox opsi, di mana huruf dan Enter tetap bekerja dan ← → dibiarkan native (pindah antaropsi). Tidak aktif saat dialog terbuka atau dengan Ctrl/⌘/Alt.
4. **Daftar soal** (dialog): kisi 84 kotak: belum dijawab / benar (hijau) / salah (merah) / ditandai (pita kuning) / saat ini (cincin aksen); tiap kotak punya `aria-label` berisi statusnya; legenda di bawah.
5. **Ringkasan**: skor % di cincin, Benar / Salah / Dilewati, rumus skor, daftar soal salah **di sesi ini**, "Ulangi yang salah" dan "Kembali ke beranda". **"Ulangi yang salah" di sini berarti seluruh wrong set (semua soal yang jawaban terakhirnya salah, sama persis dengan tombol di beranda)**, bukan hanya kesalahan sesi ini; lencana menunjukkan jumlahnya.

**Dialog** (daftar soal, zoom exhibit, reset): `<dialog>` native; selalu ada ✕ kanan atas, Esc dan klik latar menutup, fokus kembali ke tombol pembuka.

## Catatan untuk yang membangun

- **Konten soal (stem, opsi, penjelasan, label vote) selalu lewat `textContent`, tidak pernah `innerHTML`**: isinya teks polos, bukan HTML (lihat `docs/api.md`). Mockup memakai `innerHTML` hanya untuk ikon dan SVG exhibit contoh yang statis; exhibit asli adalah `<img>` dari bundle.
- Pakai token di atas apa adanya (`:root` di `design/mockup.html` bisa disalin); jangan menambah warna baru tanpa cek kontras.
- Status benar/salah/ditandai selalu punya penanda non-warna dan teks untuk pembaca layar; umpan balik di `aria-live="polite"`.
- Mockup memakai JS seadanya (throwaway). Mesin latihan sebenarnya ada di modul murni terpisah (lihat spec #1), UI hanya lapisan tipis.

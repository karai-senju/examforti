# Design: examforti

Satu arah desain, dipilih dari brief pemilik: *"yang bagus, full animation tapi jangan berlebihan"*. Mockup yang bisa diklik: `design/mockup.html` (buka langsung di browser; kata sandi contoh `demo`; `?screen=home|practice|feedback|wrong|diff|grid|zoom|reset|summary|unlock-error` membuka layar tertentu). Semua soal di mockup **buatan sendiri**, bukan konten ujian.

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
| `--accent` | `#8b98ff` | `#4a5bdc` | 7.1 / 6.4 · 5.1 / 5.5 |
| `--on-accent` (teks di tombol utama) | `#0f1220` | `#ffffff` | 7.1 · 5.5 |
| `--ok` | `#4ade80` | `#146c36` | 10.7 / 9.7 · ≥ 5.0 |
| `--warn` | `#fbbf24` | `#9a5700` | 11.2 / 10.1 · 5.2 / 5.6 |
| `--bad` | `#ff8a98` | `#c0283d` | 8.3 / 7.5 · 5.4 / 5.8 |

Semua pasangan teks/latar ≥ 4.5:1 (dihitung dengan rumus WCAG). Benar/salah tidak hanya warna: selalu ditambah ikon ✓ / ✕ dan teks.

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

1. **Kunci**: logo, judul, satu input kata sandi (label terlihat), tombol "Buka kunci". Salah: pesan merah + ikon di `role="alert"`, input `aria-invalid`, formulir bergoyang. Diminta setiap kunjungan.
2. **Beranda**: nama ujian; tiga statistik (Terjawab, Benar, Ditandai) dengan hitung-naik; progres 31/84; tombol utama "Lanjutkan dari soal #N"; "Mulai dari awal"; "Ulangi yang salah" (lencana jumlah); "Soal bertanda" (lencana); saklar "Acak urutan soal & opsi" (`role="switch"`); "Reset progres" (merah, outline) membuka dialog konfirmasi. Tombol yang kosong dibuat `disabled`.
3. **Latihan**: baris atas (beranda, "Soal x dari y", persen, progress bar, tombol daftar soal); lencana `Soal #N`; soal; exhibit (ketuk membuka dialog zoom, dapat digulir) bila ada; petunjuk "Pilih tepat 2 jawaban" untuk multi; opsi berhuruf (radio untuk tunggal, checkbox untuk multi; huruf ditulis ulang saat diacak); bar bawah: sebelumnya, tandai, **Periksa** (nonaktif sampai jumlah pilihan pas) → berubah jadi **Berikutnya/Selesai**, berikutnya. Setelah periksa: opsi benar hijau + ✓, pilihan salah merah + ✕, jawaban benar yang terlewat bergaris putus hijau; kartu umpan balik: "Benar!" / "Kurang tepat", penjelasan Inggris, lalu tabel kecil *Kunci jawaban kami / Jawaban ExamTopics / Vote komunitas* (bar vote) dengan peringatan kuning bila berbeda. Pintasan: A–E, Enter, ←/→ (petunjuk tampil di layar lebar).
4. **Daftar soal** (dialog): kisi 84 kotak: belum / benar (hijau) / salah (merah) / ditandai (pita kuning) / saat ini (cincin aksen); tiap kotak punya `aria-label` berisi statusnya; legenda di bawah.
5. **Ringkasan**: skor % di cincin, Benar/Salah/Soal, daftar soal yang perlu diulang, "Ulangi yang salah", "Kembali ke beranda".

**Dialog** (daftar soal, zoom exhibit, reset): `<dialog>` native; selalu ada ✕ kanan atas, Esc dan klik latar menutup, fokus kembali ke tombol pembuka.

## Catatan untuk yang membangun

- Pakai token di atas apa adanya (`:root` di `design/mockup.html` bisa disalin); jangan menambah warna baru tanpa cek kontras.
- Status benar/salah/ditandai selalu punya penanda non-warna dan teks untuk pembaca layar; umpan balik di `aria-live="polite"`.
- Mockup memakai JS seadanya (throwaway). Mesin latihan sebenarnya ada di modul murni terpisah (lihat spec #1), UI hanya lapisan tipis.

# examforti

Latihan soal Fortinet **NSE4_FGT_AD-7.6**, sebuah situs statis di GitHub Pages. Soal dan exhibit terenkripsi dalam satu bundle; situs meminta kata sandi setiap kali dibuka.

## Menjalankan

Butuh Node ≥ 22.18.

```sh
npm install
npm run dev        # http://127.0.0.1:5173
npm test           # unit test (Vitest)
npm run typecheck
npm run build      # hasil di dist/
```

## Data soal dan bundle

```sh
npm run validate                 # cek private/ (wajib 84 soal)
npm run validate -- fixtures     # cek folder lain, tanpa syarat jumlah

# private/ -> public/bundle.bin; kata sandi hanya dari environment
EXAMFORTI_PASSWORD='…' npm run encrypt
```

Selama bundle asli belum ada, `public/bundle.bin` berisi fixture (soal rekaan, kata sandi `latihan`):

```sh
EXAMFORTI_PASSWORD=latihan npm run encrypt -- fixtures public/bundle.bin
```

## Mengganti kata sandi

Enkripsi ulang dari folder yang berisi `private/`, lalu commit hasilnya lewat pull request:

```sh
EXAMFORTI_PASSWORD='…' npm run encrypt
git add public/bundle.bin
git commit -m "Change bundle password"
```

Pakai frasa sandi yang kuat (4 kata acak atau lebih). Bundle lama tetap ada di riwayat git dan **tetap bisa dibuka dengan kata sandi lama**; kata sandi baru hanya melindungi bundle baru.

## Menerbitkan ke GitHub Pages

GitHub Pages gratis hanya untuk repo **publik**. Sekali saja, pemilik repo:

1. Jadikan repo publik: Settings → General → Danger Zone → Change repository visibility.
2. Settings → Pages → Source = **GitHub Actions**.
3. Actions → CI → Run workflow, pilih branch `main`.

Situsnya ada di <https://karai-senju.github.io/examforti/>. Sesudah itu setiap push ke `main` otomatis terbit. Selama repo masih privat, langkah deploy dilewati.

## CI dan penjaga

`.github/workflows/ci.yml` berjalan di setiap pull request dan push ke `main`: penjaga, `npm ci`, typecheck, test, build dan `npm run validate -- fixtures`. CI tidak memakai secret atau kata sandi.

Penjaga (`bash scripts/guard.sh`) gagal kalau ada file `private/` yang masuk git, `public/bundle.bin` tidak ada atau tidak diawali `EXF1`, ada gambar di luar `fixtures/` dan `design/`, atau ada `questions.json` di luar `fixtures/`. Penjaga tidak bisa mengenali teks soal yang disalin ke file lain, jadi tetap periksa diff sebelum commit.

## Dokumen

- [Spesifikasi](https://github.com/karai-senju/examforti/issues/1)
- [Kontrak data, bundle dan modul](docs/api.md)
- [Keputusan arsitektur](docs/adr/)
- [Glosarium](GLOSSARY.md)

Soal asli hanya ada di `private/` (diabaikan git) dan hanya masuk repo sebagai `public/bundle.bin` yang terenkripsi.

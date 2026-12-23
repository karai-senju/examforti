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

## Dokumen

- [Spesifikasi](https://github.com/karai-senju/examforti/issues/1)
- [Kontrak data, bundle dan modul](docs/api.md)
- [Keputusan arsitektur](docs/adr/)
- [Glosarium](GLOSSARY.md)

Soal asli hanya ada di `private/` (diabaikan git) dan hanya masuk repo sebagai `public/bundle.bin` yang terenkripsi.

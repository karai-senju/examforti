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

## Dokumen

- [Spesifikasi](https://github.com/karai-senju/examforti/issues/1)
- [Kontrak data, bundle dan modul](docs/api.md)
- [Keputusan arsitektur](docs/adr/)
- [Glosarium](GLOSSARY.md)

Soal asli hanya ada di `private/` (diabaikan git) dan hanya masuk repo sebagai `public/bundle.bin` yang terenkripsi.

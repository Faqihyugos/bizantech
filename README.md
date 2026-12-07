# faqihyugos.com

Website portfolio personal, Curriculum Vitae, dan blog catatan teknis milik **Faqih Yugo Susilo** (Full-Stack Engineer). Dibangun sebagai situs statis menggunakan [Astro](https://astro.build), [Tailwind CSS](https://tailwindcss.com), dan [Markdoc](https://markdoc.dev).

- Situs web: [faqihyugos.com](https://faqihyugos.com)
- LinkedIn: [linkedin.com/in/faqihyugos](https://www.linkedin.com/in/faqihyugos)
- GitHub: [github.com/faqihyugos](https://github.com/faqihyugos)
- RSS Feed: `/rss.xml`

---

## Sistem Desain: Swiss Technical Editorial

Seluruh tampilan website menyelaraskan identitas visual yang sama dengan seri publikasi teknis LinkedIn:

- **Palet Warna (2 Core + 1 Accent)**:
  - Warm Archival Paper (`#F4F1EA`) dan Warm Paper Tint (`#EAE5D9`) untuk mode kertas terang.
  - Deep Forest Ink (`#111915`) dan Dark Forest Panel (`#18231D`) untuk cover, blok kode, dan mode gelap.
  - Signal Vermilion (`#B83224`) dan Bright Vermilion (`#F06449`) sebagai aksen penanda folio, tautan, dan sorotan utama.
- **Tipografi**:
  - `IBM Plex Sans` untuk judul, subjudul, dan teks isi.
  - `Newsreader Italic` khusus untuk satu frasa penekanan pada headline utama.
  - `IBM Plex Mono` untuk nomor folio, tanggal, metadata, perintah CLI, dan blok kode.
- **Prinsip Komposisi**: garis hairline tipis, ritme latar gelap-terang bergantian, nol gradien generik, nol `box-shadow`, target sentuh minimum `44px`, dan navigasi penuh dengan keyboard.

---

## Struktur Proyek

```text
.
├── content/
│   ├── blog/           # Artikel Markdoc (.md)
│   └── projects/       # Daftar proyek & repositori (.md)
├── public/
│   └── images/         # Aset gambar lokal (artikel & OG)
├── src/
│   ├── components/     # Komponen editorial (Hero, Experience, Projects, Nav, CodeBlock)
│   ├── layouts/        # PageLayout, ContentLayout, GoogleFont, ThemeScript
│   ├── lib/
│   │   ├── blog.ts     # Filter publikasi draft & penjadwalan tanggal WIB
│   │   └── markdoc/    # Skema frontmatter Zod & parser Markdoc
│   ├── pages/          # index.astro, blog.astro, blog/[slug].astro, projects.astro, rss.xml.ts
│   ├── styles/         # global.css (token warna & aturan Swiss Editorial)
│   └── config.ts       # Metadata situs
├── astro.config.mjs
└── tailwind.config.cjs
```

---

## Alur Menulis & Menjadwalkan Artikel

Tambahkan file `.md` baru di `content/blog/` dengan frontmatter berikut:

```yaml
---
external: false
draft: true
title: "Judul Artikel"
description: "Ringkasan singkat isi artikel."
date: 2026-12-08
ogImagePath: "/images/blog/nama-folder/cover.png"
---
```

### Aturan Publikasi (`src/lib/blog.ts`)

Helper `isPublishedPost` menyaring artikel pada `/blog`, halaman detail artikel, daftar artikel terbaru di beranda, dan `/rss.xml`:

1. Artikel dengan `draft: true` tidak akan ikut terbit saat build.
2. Artikel dengan `draft: false` hanya akan terbit apabila `date` kurang dari atau sama dengan tanggal berjalan pada zona waktu **WIB (`Asia/Jakarta`)**.

Untuk menerbitkan artikel terjadwal, ubah `draft: false` lalu jalankan build atau push perubahan ke branch `main`.

---

## Menjalankan di Lokal

Prasyarat: Node.js 18+ dan npm.

```bash
# 1. Instal dependensi
npm install

# 2. Jalankan server pengembangan (http://localhost:3000)
npm run dev

# 3. Bangun output statis ke direktori dist/
npm run build

# 4. Pratinjau hasil build produksi
npm run preview
```

---

## Lisensi

Kode sumber situs personal ini tersedia di bawah lisensi MIT. Konten tulisan, catatan teknis, dan visual editorial merupakan karya Faqih Yugo Susilo.

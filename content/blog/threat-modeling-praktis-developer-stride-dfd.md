---
external: false
draft: false
title: "Threat Modeling Praktis untuk Developer: STRIDE, DFD, dan Sesi 30 Menit"
description: "Mengapa SAST dan SCA tidak menangkap cacat desain seperti IDOR, cara memakai 4 pertanyaan Adam Shostack, matriks 6 kategori STRIDE, Data Flow Diagram dengan trust boundary, dan praktik sesi 30 menit saat sprint refinement."
date: 2026-12-14
ogImagePath: "/images/blog/threat-modeling-praktis-developer-stride-dfd/cover.png"
---

SAST di pipeline hijau. SCA tidak menemukan CVE kritis. Namun saat fitur masuk pentest menjelang rilis, muncul temuan serius: pengguna biasa bisa melihat pesanan pengguna lain hanya dengan mengganti angka ID pada endpoint API.

Kenapa scanner otomatis melewatkan celah semacam ini?

Karena SAST dan SCA memeriksa cara kode ditulis (celah implementasi), seperti SQL Injection, XSS, secret hardcoded, atau pustaka lama. Scanner tidak memahami konteks bisnis maupun siapa yang seharusnya berhak mengakses sebuah resource (celah desain).

Di sinilah **threat modeling** mengambil peran, dijalankan sebelum baris kode pertama ditulis.

![Threat Modeling Praktis untuk Developer: STRIDE dan DFD](/images/blog/threat-modeling-praktis-developer-stride-dfd/cover.png)

---

## Celah Implementasi vs Celah Desain

| Aspek | Celah Implementasi (SAST / SCA) | Celah Desain (Threat Modeling) |
|---|---|---|
| Cara tertangkap | Terdeteksi otomatis oleh scanner di pipeline CI. | Hanya tertangkap melalui bedah desain sebelum coding. |
| Contoh celah | SQL Injection, XSS, paket CVE lama, secret hardcoded, hash MD5. | Otorisasi hilang (IDOR di `GET /orders/{id}`), token reset password bisa dipakai ulang, PII dikirim plaintext lintas layanan. |
| Tujuan kontrol | Memastikan kode ditulis dengan benar. | Memastikan kita merancang arsitektur yang benar sebelum menulis kode. |

---

## Empat Pertanyaan Ringan Adam Shostack

Banyak tim menghindari threat modeling karena membayangkannya sebagai dokumen puluhan halaman yang hanya dipahami arsitek keamanan. Di praktik sehari-hari, pendekatannya bisa sangat ringan dengan empat pertanyaan Adam Shostack:

1. **Apa yang kita bangun?**: gambar Data Flow Diagram (DFD) sederhana di papan tulis atau Mermaid. Petakan aktor, layanan utama, penyimpanan data, lalu tarik garis *trust boundary* (misalnya dari browser publik ke DMZ API Gateway, masuk ke App Service internal, hingga ke PostgreSQL dan Audit Log).
2. **Apa yang bisa salah?**: gunakan kerangka **STRIDE** sebagai daftar periksa sistematis di setiap aliran data yang menyeberangi trust boundary.
3. **Apa yang akan kita lakukan?**: terjemahkan ancaman yang relevan langsung menjadi mitigasi teknis dan *acceptance criteria* tiket sprint.
4. **Sudah cukup baik?**: evaluasi kembali saat review desain atau sebelum rilis, lalu ulangi sesi singkat ini setiap kali ada fitur baru, perubahan autentikasi, atau integrasi pihak ketiga.

---

## Enam Lensa Ancaman STRIDE untuk Developer

![Enam lensa ancaman STRIDE untuk developer](/images/blog/threat-modeling-praktis-developer-stride-dfd/diagram.png)

| Kategori | Properti Keamanan | Contoh Nyata di Aplikasi | Contoh Mitigasi Teknis |
|---|---|---|---|
| **S** (Spoofing) | Autentikasi | Token JWT palsu tanpa verifikasi signature di server. | Verifikasi signature JWT, OIDC, dan MFA untuk aksi sensitif. |
| **T** (Tampering) | Integritas | Harga checkout diubah pada payload API klien. | Enkripsi TLS, HMAC webhook, dan validasi ulang input di server. |
| **R** (Repudiation) | Akuntabilitas | Penghapusan transaksi tanpa catatan user dan timestamp. | Immutable audit log (*append-only*) terpisah dengan user ID dan UTC timestamp. |
| **I** (Information Disclosure) | Kerahasiaan | Stack trace error membocorkan struktur tabel database. | Error handling terstandar, enkripsi data in-transit dan at-rest. |
| **D** (Denial of Service) | Ketersediaan | API pencarian berat dibuka tanpa rate limit. | Rate limiting, pagination ketat, dan timeout kueri. |
| **E** (Elevation of Privilege) | Otorisasi | User biasa mengakses `/admin` atau mengambil data via IDOR. | RBAC disertai *ownership check* pada setiap kueri berdasarkan ID. |

---

## Menjalankan Sesi 30 Menit di Sprint Refinement

Agar threat modeling tidak berubah menjadi birokrasi dokumen, batasi waktunya maksimal 30 menit saat sprint refinement bersama Developer, QA, dan Security:

1. **Menit 00 sampai 07 (Gambar DFD sederhana)**: sketsa aktor, layanan, dan database fitur baru di papan tulis atau Mermaid dalam satu tampilan.
2. **Menit 07 sampai 12 (Tandai trust boundary)**: beri garis batas antara klien publik, zona DMZ, layanan internal, dan penyimpanan data. Tidak perlu membedah semua kotak; fokuskan analisis pada panah yang menembus batas kepercayaan.
3. **Menit 12 sampai 23 (Cek STRIDE per aliran data)**: uji setiap panah lintas batas kepercayaan memakai enam kategori STRIDE secara ringkas.
4. **Menit 23 sampai 30 (Ubah jadi acceptance criteria)**: catat kontrol mitigasi langsung ke tiket sprint agar dikerjakan bersama fitur utama dan diuji oleh QA.

Simpan diagramnya langsung bersama kode di repositori (misalnya `docs/threat-model.md`) supaya tetap hidup dan selalu diperbarui lewat Pull Request:

```markdown
## DFD Ringkas: Endpoint Pesanan

```mermaid
flowchart LR
  User["Klien Publik (Browser)"] -->|HTTPS + JWT| GW["DMZ: API Gateway"]
  GW -->|Internal TLS| API["App Service (Orders)"]
  API -->|Ownership Check + SQL| DB[("PostgreSQL")]
  API -->|Append-only| Audit[("Audit Log")]
```
```

---

## Empat Aturan Agar Tidak Menjadi Birokrasi

1. **Jalankan saat desain fitur baru atau perubahan arsitektur**: tidak perlu untuk perbaikan bug minor. Pemicu utamanya adalah endpoint baru, perubahan alur autentikasi, atau integrasi eksternal.
2. **Batasi 30 menit bersama Dev, QA, dan Security**: developer menguasai alur teknis, QA peka terhadap skenario penyalahgunaan, dan security membantu memprioritaskan mitigasi.
3. **Simpan DFD di repo bersama kode**: taruh `docs/threat-model.md` di Git sehingga mudah direview lewat Pull Request.
4. **Prioritaskan aset kritikal dan batas kepercayaan**: tutup ancaman berdampak tinggi pada data pelanggan, pembayaran, dan autentikasi lebih dulu daripada mengejar daftar sempurna.

Di tim Anda saat ini, apakah celah desain seperti IDOR atau alur reset password biasanya baru ketahuan saat pentest akhir rilis, atau sudah rutin dibedah sejak tahap desain fitur? Bagikan di kolom komentar.

---
external: false
draft: false
title: "Container, Image, dan Infrastruktur Security di CI/CD Pipeline"
description: "Menutup tiga titik buta lapisan artefak (base image lawas, kebocoran layer Docker, dan salah konfigurasi IaC) dengan Trivy, gerbang CI sebelum registry, serta manajemen CVE berbasis SBOM CycloneDX."
date: 2026-12-04
ogImagePath: "/images/blog/container-image-infrastruktur-security-cicd/cover.png"
---

Pipeline CI hijau semua. SAST bersih, SCA dependensi aplikasi bersih, unit test lulus, QA memberi persetujuan, dan deployment ke produksi berjalan lancar.

Dua minggu kemudian, sebuah CVE baru diumumkan di National Vulnerability Database (NVD). Tim engineering harus segera menjawab tiga pertanyaan: image mana yang memakai komponen terdampak, berapa banyak environment yang perlu di-hotfix, dan seberapa cepat patch bisa rilis?

Masalahnya tidak selalu berada di kode aplikasi. Kode memang bersih sesuai laporan pipeline. Masalah sering bersembunyi di lapisan yang jarang dipindai: base image, paket sistem operasi di dalam container, konfigurasi Dockerfile, dan manifest infrastruktur di baliknya.

Setelah [Seri 01 membahas Fondasi DevSecOps di level kode](/blog/fondasi-devsecops-otomasi-keamanan-sdlc), bagian kedua ini turun satu lapisan lagi ke keamanan artefak dan infrastruktur.

![Container, Image, dan Infrastruktur Security di CI/CD Pipeline](/images/blog/container-image-infrastruktur-security-cicd/cover.png)

---

## Tiga Titik Buta yang Lolos Saat Kita Hanya Memindai Kode

SAST dan SCA dependensi aplikasi hanya memeriksa kode sumber serta pustaka bahasa pemrograman. Tiga celah berikut tetap bisa lolos ke produksi jika lapisan artefak tidak ikut diaudit:

### 1. Base image dan paket OS yang lawas
Kode aplikasi bebas CVE, tetapi image dibangun di atas base image lama yang paket sistem operasinya masih membawa kerentanan aktif. Sebagai contoh, memakai `FROM alpine:3.14` dapat membawa CVE OpenSSL atau `zlib` bawaan OS yang tidak tersentuh oleh scanner kode aplikasi.

### 2. Kebocoran dan hak akses di layer image
Container berjalan sebagai `USER root`, membuka port yang tidak dibutuhkan, atau menyimpan token API di salah satu langkah `Dockerfile`. Meskipun berkas token dihapus pada layer berikutnya, layer lama tetap tersimpan utuh di `docker history` dan dapat dipulihkan kembali.

### 3. Salah konfigurasi Infrastructure as Code (IaC)
Manifest Terraform atau YAML Kubernetes tanpa sengaja menerbitkan bucket penyimpanan publik, mematikan enkripsi volume, atau membuka firewall `cidr_blocks = ["0.0.0.0/0"]` langsung ke port database. Scanner kode aplikasi tidak membaca berkas infrastruktur ini.

---

## Satu Scanner untuk Empat Permukaan Serangan dengan Trivy

Pada lab yang saya jalankan (cluster K3s multi-node, Jenkins Shared Library, dan ArgoCD), satu perkakas yaitu **Trivy** sudah cukup untuk memindai empat permukaan dengan keluaran laporan yang seragam untuk quality gate CI:

![Satu scanner Trivy untuk empat permukaan keamanan](/images/blog/container-image-infrastruktur-security-cicd/diagram.png)

| Permukaan | Fokus Pemeriksaan | Perintah CLI |
|---|---|---|
| Container Image | CVE paket OS, pustaka aplikasi, dan salah konfigurasi Dockerfile | `trivy image --severity HIGH,CRITICAL app:tag` |
| Infrastructure as Code | Audit manifest Terraform dan YAML Kubernetes sebelum `apply` | `trivy config terraform/ k8s/` |
| Secrets | Deteksi API key, password, dan private key di repositori atau layer | `trivy fs --scanners secret .` |
| SBOM | Inventaris komponen per tag rilis (format CycloneDX / SPDX) | `trivy image --format cyclonedx -o sbom.json app:tag` |

---

## Gerbang Pipeline: Hentikan Artefak Bermasalah Sebelum Registry

Prinsip utamanya jelas: registry privat harus dijaga tetap bersih dari image yang membawa kerentanan kritis. Jika build gagal sebelum langkah `docker push`, ArgoCD tidak pernah menarik artefak bermasalah ke cluster K3s.

Urutan gerbang yang deterministik di pipeline CI:

1. **Pin versi base image secara eksplisit**: hindari tag mengambang seperti `:latest` agar hasil pemindaian dan build ulang tetap konsisten.
2. **Pindai image dengan gerbang gagal otomatis**: jalankan `trivy image --exit-code 1 --severity HIGH,CRITICAL`.
3. **Audit manifest IaC di pipeline yang sama**: jalankan `trivy config` pada direktori Terraform dan manifest Kubernetes.
4. **Simpan arsip SBOM lalu push ke registry**: hasilkan berkas CycloneDX untuk tag rilis tersebut, baru izinkan image masuk registry dan disinkronkan oleh ArgoCD.

Berikut contoh skrip gerbang yang dapat dijalankan pada Jenkinsfile maupun pipeline CI lainnya:

```bash
# 1. Bangun image dari base image dengan versi terkunci
docker build -t registry.local/app:${IMAGE_TAG} .

# 2. Blokir build jika ditemukan CVE HIGH atau CRITICAL
trivy image \
  --exit-code 1 \
  --severity HIGH,CRITICAL \
  --no-progress \
  registry.local/app:${IMAGE_TAG}

# 3. Audit manifest IaC (Terraform & Kubernetes) sebelum rilis
trivy config --exit-code 1 --severity HIGH,CRITICAL terraform/ k8s/

# 4. Catat SBOM CycloneDX untuk tag rilis ini sebelum push
trivy image \
  --format cyclonedx \
  --output sbom-${IMAGE_TAG}.json \
  registry.local/app:${IMAGE_TAG}

docker push registry.local/app:${IMAGE_TAG}
```

---

## Manajemen Kerentanan Berkelanjutan dengan SBOM CycloneDX

Bagian yang paling sering diremehkan tim engineering adalah penyimpanan **Software Bill of Materials (SBOM)**. Ketika CVE baru terbit beberapa minggu setelah aplikasi tayang, tim tidak perlu membongkar ulang server atau menebak layanan mana yang terdampak.

Alur responsnya menjadi terukur:

1. **Pemicu**: CVE baru diumumkan di NVD untuk komponen yang sudah lama berjalan di produksi.
2. **Rescan arsip SBOM**: jalankan `trivy sbom sbom-1.4.2.json` pada arsip SBOM tiap tag rilis tanpa menyentuh server aktif.
3. **Pemetaan dampak**: daftar layanan dan environment yang memakai paket terdampak langsung keluar dalam hitungan menit.
4. **Remediasi terukur**: perbarui base image atau dependensi, lewati ulang gerbang CI, lalu biarkan ArgoCD menyinkronkan rilis baru.

Sebagai panduan operasional tim, berikut **Contoh SLA Patching Internal** yang dapat diadaptasi sesuai tingkat risiko organisasi:

| Tingkat Risiko | Contoh Target Respons Internal | Tindakan |
|---|---|---|
| `CRITICAL` | 48 jam | Hotfix prioritas dan rebuild image segera setelah patch tersedia. |
| `HIGH` | 7 hari | Masuk antrean perbaikan pada sprint yang sedang berjalan. |
| `MEDIUM / LOW` | 1 siklus rilis | Diselesaikan bersama pembaruan rutin dependensi berkala. |

Jadwalkan pula cron mingguan untuk memindai ulang arsip SBOM dari image yang masih aktif di registry agar layanan lama yang jarang diubah tetap terpantau saat CVE baru bermunculan.

---

## Empat Langkah Adopsi Bertahap

1. **Pindai container image di setiap build**: mulai dengan `trivy image` dalam mode peringatan, lalu aktifkan `--exit-code 1` untuk mengunci push ke registry.
2. **Audit manifest IaC sebelum apply**: jalankan `trivy config` pada direktori Terraform dan YAML Kubernetes di pipeline yang sama.
3. **Simpan arsip SBOM untuk setiap tag rilis**: hasilkan berkas CycloneDX otomatis setiap build berhasil dan simpan di artifact storage tim.
4. **Jadwalkan rescan berkala terhadap registry**: jalankan cron mingguan pada arsip SBOM agar image produksi lama tetap terpantau.

Di pipeline tim Anda saat ini, apakah pemindaian container image sudah otomatis memblokir artefak sebelum masuk registry, atau baru dijalankan setelah muncul insiden CVE? Bagikan pengalaman Anda di kolom komentar.

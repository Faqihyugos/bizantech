---
external: false
draft: false
title: "Infrastructure as Code (IaC) Security untuk Terraform"
description: "Tiga kesalahan fatal di repositori Terraform, empat kontrol wajib (encrypted remote state, trivy config, provider pinning, OIDC least-privilege), alur Pull Request aman, dan deteksi drift harian."
date: 2026-12-10
ogImagePath: "/images/blog/iac-security-terraform-remote-state-policy-scan/cover.png"
---

Menulis infrastruktur dalam berkas `.tf` membuat provisioning server, jaringan, dan database jauh lebih cepat serta konsisten.

Namun ada sisi lain yang sering luput: satu baris konfigurasi yang salah di Terraform bisa menyebarkan celah keamanan yang sama persis ke dev, staging, dan produksi dalam hitungan detik.

Saat meninjau repositori Terraform di berbagai tim, tiga kesalahan awal ini yang paling sering menjadi sumber insiden cloud.

![Infrastructure as Code Security untuk Terraform](/images/blog/iac-security-terraform-remote-state-policy-scan/cover.png)

---

## Tiga Kesalahan Fatal di Repositori Terraform

### 1. Berkas `terraform.tfstate` ikut di-commit ke Git
Banyak engineer mengira file state hanyalah catatan metadata biasa. Faktanya, `terraform.tfstate` menyimpan atribut lengkap seluruh resource, termasuk password database, kunci privat, dan token API dalam bentuk teks polos (plaintext). Sekalipun filenya dihapus pada commit berikutnya, isinya tetap tertinggal di riwayat Git.

### 2. Menjalankan `terraform apply` dari laptop pribadi
Eksekusi langsung dari mesin lokal memakai kredensial super-admin melewati proses peer review. Selain rawan menimbulkan tabrakan state (*race condition*) saat dua orang menjalankan perintah bersamaan, tim kehilangan jejak audit yang jelas tentang siapa mengubah apa di produksi.

### 3. Firewall `0.0.0.0/0`, bucket publik, dan disk tanpa enkripsi lolos tanpa scan
Tanpa policy scanner di CI, perubahan kecil seperti `cidr_blocks = ["0.0.0.0/0"]` pada port admin atau database, maupun object storage tanpa blokir akses publik, bisa langsung membuka layanan sensitif ke internet begitu `apply` dijalankan.

---

## Empat Kontrol Wajib di Setiap Repo Terraform

![Empat lapis pengamanan wajib untuk repositori Terraform](/images/blog/iac-security-terraform-remote-state-policy-scan/diagram.png)

1. **Remote State Terenkripsi & State Locking**: pindahkan state ke object storage terpisah dengan `encrypt = true` dan state locking (`use_lockfile = true` atau lock table) agar state tidak pernah masuk Git dan aman dari penulisan bersamaan.
2. **Policy & Misconfig Scan di CI**: jalankan `trivy config ./terraform --exit-code 1` pada setiap Pull Request untuk memblokir rule jaringan terbuka, bucket publik, atau volume tanpa enkripsi sebelum masuk tahap review.
3. **Pinning Versi Provider & Module**: kunci constraint versi di blok `required_providers` (misalnya `version = "~> 5.60"`) dan commit berkas `.terraform.lock.hcl` di Git agar CI tidak menarik rilis provider tak terduga.
4. **Least-Privilege IAM Runner**: gunakan role OIDC berjangka pendek dengan izin spesifik per layanan yang dikelola, hindari policy wildcard admin (`*`).

---

## Alur Pull Request Aman Sebelum `terraform apply`

Kunci keamanan alur Terraform di CI terletak pada pemisahan hak akses antara tahap perencanaan dan tahap eksekusi:

- **Saat Pull Request dibuka**: CI menjalankan `terraform fmt -check`, `terraform validate`, `trivy config ./terraform --exit-code 1`, lalu `terraform plan` menggunakan **role read-only**. Output diff plan otomatis dipublikasikan sebagai komentar pada Pull Request agar reviewer bisa memeriksa resource mana yang ditambah, diubah, atau dihapus.
- **Setelah PR disetujui dan di-merge ke `main`**: barulah pipeline menjalankan `terraform apply` menggunakan **role apply terbatas**. Feature branch yang belum direview tidak pernah memiliki izin mengubah resource cloud.

---

## Baseline Konfigurasi HCL yang Terkunci (`storage.tf`)

Berikut contoh deklarasi remote backend terenkripsi, blokir akses publik S3, dan volume EBS terenkripsi dengan tagging pemilik aset untuk audit:

```hcl
terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.60"
    }
  }

  backend "s3" {
    bucket       = "org-tf-state-prod"
    key          = "core/terraform.tfstate"
    region       = "ap-southeast-3"
    encrypt      = true
    use_lockfile = true
  }
}

resource "aws_s3_bucket_public_access_block" "app" {
  bucket                  = aws_s3_bucket.app.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_ebs_volume" "app_data" {
  availability_zone = "ap-southeast-3a"
  size              = 100
  encrypted         = true
  kms_key_id        = aws_kms_key.app.arn
  tags              = { Env = "prod", Owner = "infra" }
}
```

### Deteksi Drift Harian di CI

Jadwalkan perintah berikut via cron harian di CI untuk menangkap perubahan manual yang dilakukan langsung lewat cloud console:

```bash
terraform plan -detailed-exitcode -input=false
```

Jika perintah mengembalikan exit code `2`, artinya state aktual di cloud sudah menyimpang dari deklarasi kode di Git dan tim segera menerima notifikasi.

---

## Checklist Empat Langkah Mengunci Repo Terraform

1. **Pindahkan state ke remote backend terenkripsi**: keluarkan file `.tfstate` dari Git, tambahkan ke `.gitignore`, lalu aktifkan enkripsi backend beserta state locking.
2. **Pasang `trivy config` di pipeline Pull Request**: gagalkan pipeline otomatis bila ditemukan rule `0.0.0.0/0` atau storage publik.
3. **Kunci `terraform apply` hanya lewat merge `main`**: cabut eksekusi apply dari laptop pribadi dan tampilkan output `terraform plan` di komentar PR.
4. **Jadwalkan deteksi drift harian**: jalankan `terraform plan -detailed-exitcode` secara berkala agar perubahan manual di cloud console cepat terdeteksi.

Di tim Anda saat ini, apakah `terraform apply` sudah dikunci lewat pipeline setelah review PR atau masih sering dijalankan langsung dari laptop? Bagikan pengalaman Anda di kolom komentar.

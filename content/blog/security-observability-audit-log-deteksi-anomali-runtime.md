---
external: false
draft: false
title: "Security Observability, Audit Log, dan Deteksi Anomali Runtime"
description: "Penutup seri DevSecOps 10 bagian: perbedaan APM vs Security Observability, tiga pilar sinyal produksi (Gateway Logs, K8s Audit Logs, Falco eBPF), empat anomali runtime kritis, dan contoh konfigurasi falco_rules.local.yaml."
date: 2026-12-20
ogImagePath: "/images/blog/security-observability-audit-log-deteksi-anomali-runtime/cover.png"
---

Dashboard Grafana hijau semua. Latensi p95 stabil, penggunaan CPU berada jauh di bawah batas aman, dan rasio error `5xx` hampir nol.

Namun ada satu pertanyaan yang sering membuat tim terdiam saat evaluasi keamanan produksi: jika hari ini ada penyerang yang membuka `/bin/sh` di dalam salah satu pod, membaca `/etc/shadow`, atau mengambil daftar `Secret` memakai token `ServiceAccount` curian, apakah sistem monitoring kita akan membunyikan alarm?

Sebagai penutup Seri DevSecOps 10 bagian, artikel ini membahas cara membangun **Security Observability** yang praktis tanpa menenggelamkan tim dalam ribuan notifikasi palsu.

![Security Observability, Audit Log, dan Deteksi Anomali Runtime](/images/blog/security-observability-audit-log-deteksi-anomali-runtime/cover.png)

---

## APM vs Security Observability: Mengapa Dashboard Hijau Tetap Bisa Buta

| Aspek | Observability Aplikasi (APM) | Security Observability |
|---|---|---|
| Fokus utama | Metrik CPU, RAM, latensi p95, throughput, dan error `5xx`. | Identitas pemanggil API, proses kernel container, dan trafik keluar tiap pod. |
| Reaksi saat intrusi senyap | Tetap tenang saat `/bin/sh` dibuka di pod atau `Secret` dibaca lewat token curian. | Memicu alert seketika saat shell asing muncul, berkas sensitif dibaca, atau RBAC diubah. |
| Bukti insiden | Metrik agregat performa. | Bukti forensik tersimpan di luar node sehingga kronologi tetap utuh meski pod dihapus. |

Realitas di lapangan: penyerang yang rapi tidak membuat layanan crash. Mereka bergerak senyap di bawah ambang CPU dan RAM agar dashboard APM tetap terlihat normal.

---

## Tiga Pilar Sinyal Keamanan Produksi

1. **Gateway dan Access Logs (Envoy atau Nginx)**: mencatat IP sumber, path, status autentikasi `401/403`, dan `request_id` dalam format JSON terstruktur untuk korelasi cepat.
2. **Kubernetes Audit Logs (`kube-apiserver`)**: merekam siapa yang memanggil API, pembuatan `ClusterRoleBinding` baru, pembacaan masif `Secret`, hingga eksekusi `kubectl exec`.
3. **Runtime Syscall Monitoring (Falco eBPF)**: mengawasi langsung pada lapisan kernel saat container memunculkan shell asing, membuka berkas kredensial, atau menghubungi IP eksternal yang tidak dikenal.

---

## Empat Anomali Runtime yang Wajib Segera Diselidiki

![Empat anomali runtime berprioritas tinggi](/images/blog/security-observability-audit-log-deteksi-anomali-runtime/diagram.png)

Tidak semua event perlu berubah menjadi alarm. Mulailah dengan memantau empat perilaku yang hampir tidak pernah wajar di container produksi:

1. **Shell Spawn di Container Produksi (`proc.name in (sh, bash)`)**: kemunculan shell interaktif pada pod stateless yang tidak pernah membutuhkan shell menandakan eksekusi jarak jauh atau intervensi manual tidak resmi.
2. **Akses Berkas Sensitif & Kredensial (`open /etc/shadow, sa/token, *.key`)**: pembacaan file sensitif atau token ServiceAccount di luar proses inisialisasi sering menjadi tahap awal pencurian identitas.
3. **Koneksi Egress Tak Dikenal (`exec curl/wget` ke IP asing)**: pod API yang mendadak menghubungi IP eksternal asing mengindikasikan pengunduhan payload atau eksfiltrasi data.
4. **Perubahan RBAC & Pembacaan Masif Secret di API Server**: pembuatan `ClusterRoleBinding` baru atau perintah `list secrets` masif yang terekam pada Kubernetes Audit Log menandakan eskalasi hak akses.

---

## Implementasi Logging dan Contoh Rule Falco eBPF

Kesalahan paling umum saat memasang Falco adalah menyalakan seluruh rule bawaan sekaligus sehingga channel insiden dibanjiri alarm rutin dari cron job dan healthcheck (*alert fatigue*).

Terapkan empat praktik disiplin ini bersama rule prioritas tinggi:

- **Simpan log di luar node produksi**: kirim audit log dan runtime log segera ke storage eksternal bersifat *immutable* agar penyerang tidak bisa menghapus jejak lokal jika host dikuasai.
- **Format JSON terstruktur**: sertakan `request_id` dan identitas pengguna agar investigasi lintas layanan cepat ditelusuri.
- **Sanitasi log**: pastikan password, token, dan header `Authorization` selalu disaring sebelum ditulis ke log.
- **Tuning bertahap**: aktifkan 3 sampai 5 rule paling kritis terlebih dahulu dan kecualikan namespace debug yang sah.

Berikut contoh aturan `falco_rules.local.yaml` siap pakai untuk mendeteksi eksekusi shell interaktif di dalam container produksi:

```yaml
# /etc/falco/falco_rules.local.yaml
- rule: Terminal shell in container
  desc: >
    Deteksi eksekusi sh atau bash di dalam container produksi.
  condition: >
    spawned_process and container
    and proc.name in (sh, bash)
    and not k8s.ns.name in (debug, staging)
  output: >
    Shell terdeteksi di container
    (user=%user.name pod=%k8s.pod.name ns=%k8s.ns.name cmd=%proc.cmdline)
  priority: WARNING
  tags: [container, shell, runtime]
```

Ketika aturan tersebut terpicu, Falco segera mengeluarkan event terstruktur seperti:

```text
WARNING Shell terdeteksi di container (user=root pod=api-7f9b ns=prod cmd=/bin/sh -i)
```

---

## Empat Langkah Adopsi Penutup Seri DevSecOps

1. **Aktifkan Kubernetes Audit Log dan simpan di luar node**: rekam akses `Secret`, perubahan RBAC, dan perintah `kubectl exec` lalu teruskan ke storage eksternal.
2. **Pasang 3 sampai 5 rule Falco eBPF prioritas tinggi**: fokus pada shell spawn, pembacaan berkas sensitif, dan koneksi egress asing sebelum memperluas cakupan rule.
3. **Standarkan access log Envoy atau Ingress ke JSON**: sertakan correlation ID, IP sumber, dan status autentikasi.
4. **Jadwalkan simulasi uji alert berkala di staging**: jalankan skenario aman seperti membuka shell di pod staging untuk memastikan jalur notifikasi ke tim on-call benar-benar aktif.

Dari threat modeling, kode, secret, IaC, supply chain, hingga host dan runtime hardening, observability menjadi bukti nyata bahwa seluruh lapisan kontrol keamanan tetap bekerja di produksi.

Jika hari ini ada seseorang membuka `/bin/sh` di salah satu pod produksi tim Anda, apakah notifikasi langsung masuk ke channel insiden atau baru ketahuan ketika dampak sudah terasa? Bagikan pengalaman Anda di kolom komentar.

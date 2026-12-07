---
external: false
draft: false
title: "GitOps dan Runtime Hardening di Kubernetes (K3s)"
description: "Menjaga cluster produksi tetap terkunci lewat pola Pull GitOps ArgoCD, empat kunci Kubernetes securityContext, isolasi jaringan default-deny NetworkPolicy, dan kebersihan pengelolaan secret."
date: 2026-12-06
ogImagePath: "/images/blog/gitops-runtime-hardening-kubernetes-k3s/cover.png"
---

Pada dua bagian sebelumnya, kita mengunci kode aplikasi lewat SAST, SCA, dan DAST, lalu memindai container image, IaC, serta menyimpan SBOM sebelum artefak masuk registry.

Pertanyaan berikutnya muncul saat aplikasi benar-benar menyala di cluster produksi: jika suatu hari ditemukan celah baru yang belum diketahui di aplikasi, seberapa jauh dampaknya bisa menyebar?

Di banyak cluster Kubernetes maupun K3s yang baru dibangun, ada tiga celah runtime yang paling sering saya temukan. Bagian ketiga ini menutup trilogi DevSecOps dengan membahas cara mengunci jalur deployment hingga perilaku pod di dalam cluster.

![GitOps dan Runtime Hardening di Kubernetes K3s](/images/blog/gitops-runtime-hardening-kubernetes-k3s/cover.png)

---

## Push CI vs Pull GitOps: Mengapa Kredensial Cluster-Admin Tidak Boleh Keluar

Banyak tim memulai otomasi deployment dengan model **Push**: skrip CI runner memegang berkas `kubeconfig` berhak akses `cluster-admin` lalu menjalankan `kubectl apply` dari luar cluster, atau engineer melakukan perbaikan cepat lewat `kubectl edit` dari laptop pribadi.

Pola tersebut menyimpan tiga risiko besar:

| Aspek | Model Push Tradisional (CI ke Server) | Model Pull GitOps (ArgoCD) |
|---|---|---|
| Lokasi kredensial admin | Tersimpan di luar cluster (CI runner atau laptop engineer). | Kredensial cluster tidak pernah keluar; ArgoCD berjalan di dalam cluster itu sendiri. |
| Kendali perubahan | Perubahan cepat via `kubectl edit` memicu *configuration drift* tanpa jejak Git. | Setiap perubahan produksi wajib melalui commit dan review Pull Request di Git. |
| Risiko kompromi CI | Jika CI runner terkompromi, penyerang langsung memegang kendali penuh cluster. | Perubahan manual di luar Git langsung terdeteksi sebagai drift dan dapat dipulihkan otomatis (*self-heal*). |

Dengan GitOps, repositori Git menjadi satu-satunya sumber kebenaran dengan jejak audit lengkap: siapa mengubah apa, kapan, dan atas persetujuan siapa.

---

## Empat Kunci Wajib di Kubernetes `securityContext`

Asumsikan aplikasi tetap berpeluang memiliki celah zero-day. Secara bawaan, banyak pod masih berjalan sebagai `root`, memiliki filesystem yang bisa ditulis bebas, dan membawa Linux capabilities yang tidak pernah dibutuhkan layanan web.

Empat pengaturan dasar pada `securityContext` langsung mempersempit ruang gerak serangan agar tidak menyebar ke node host:

![Empat kunci wajib Kubernetes SecurityContext](/images/blog/gitops-runtime-hardening-kubernetes-k3s/diagram.png)

1. **Larang proses berjalan sebagai root (`runAsNonRoot: true`)**: paksa container memakai UID non-root (misalnya `runAsUser: 10001`) sehingga celah aplikasi tidak langsung memberi hak penuh di sistem.
2. **Kunci root filesystem menjadi read-only (`readOnlyRootFilesystem: true`)**: mencegah penyerang menanam webshell, skrip mining, atau memodifikasi binary di dalam container aktif.
3. **Buang seluruh Linux capabilities (`capabilities: { drop: ["ALL"] }`)**: hapus hak kernel bawaan seperti `NET_RAW` atau `SYS_ADMIN`; tambahkan kembali hanya jika layanan benar-benar membutuhkannya.
4. **Blokir eskalasi hak akses proses (`allowPrivilegeEscalation: false`)**: mencegah child process memperoleh hak lebih tinggi dari induknya, disertai aktivasi profil `seccompProfile: RuntimeDefault`.

---

## Isolasi Jaringan: Zero-Trust `NetworkPolicy` Default-Deny

Secara default, seluruh pod di Kubernetes saling bisa berbicara bebas lintas namespace. Jika satu pod frontend berhasil ditembus, penyerang bisa langsung memindai port database atau layanan internal lain di cluster yang sama.

Pola isolasi jaringan yang sehat selalu dimulai dari **default-deny**, lalu membuka *allowlist* eksplisit sesuai kebutuhan komunikasi layanan:

- **Batasi blast radius**: misalnya hanya `Envoy Gateway` yang diizinkan menghubungi `app-api`, dan hanya `app-api` yang diizinkan mengakses port `5432` milik PostgreSQL.
- **Kontrol trafik keluar (Egress)**: batasi koneksi keluar pod hanya ke DNS cluster dan API eksternal yang terdaftar, bukan akses internet bebas, untuk mencegah eksfiltrasi data diam-diam.

---

## Baseline Manifest Hardened Deployment yang Siap Dipasang di K3s

Berikut potongan manifest `deployment.yaml` yang menggabungkan `securityContext` terkunci, `seccompProfile`, dan referensi secret eksternal tanpa menyimpan nilai plaintext di Git:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: app-api
  namespace: production
spec:
  replicas: 2
  selector:
    matchLabels:
      app: app-api
  template:
    metadata:
      labels:
        app: app-api
    spec:
      securityContext:
        runAsNonRoot: true
        runAsUser: 10001
        seccompProfile:
          type: RuntimeDefault
      containers:
        - name: app-api
          image: registry.local/api:1.4.2
          securityContext:
            readOnlyRootFilesystem: true
            allowPrivilegeEscalation: false
            capabilities:
              drop:
                - ALL
          resources:
            requests:
              cpu: "100m"
              memory: "128Mi"
            limits:
              cpu: "500m"
              memory: "512Mi"
          envFrom:
            - secretRef:
                name: api-external-secret
          volumeMounts:
            - name: tmp-dir
              mountPath: /tmp
      volumes:
        - name: tmp-dir
          emptyDir: {}
```

Empat catatan praktis saat menerapkan baseline ini:

- **Secret Hygiene**: jangan simpan secret plaintext di Git. Sinkronkan `api-external-secret` dari Vault atau Cloud Secret Manager memakai External Secrets Operator, SOPS, atau Sealed Secrets.
- **Volume `/tmp` sementara**: karena root filesystem dikunci *read-only*, mount volume `emptyDir` khusus pada `/tmp` jika aplikasi perlu menulis berkas sementara.
- **Resource Limits**: batasi CPU dan memori agar satu pod bermasalah tidak menghabiskan kapasitas seluruh node produksi.
- **Drift Alert**: aktifkan *self-heal* dan notifikasi ArgoCD bila state cluster menyimpang dari manifest Git.

---

## Rangkuman Trilogi: Tiga Lapisan Utuh dari Editor hingga Cluster

1. **Seri 01 (Kode)**: Shift Left di Merge Request lewat SCA, SAST, dan DAST otomatis.
2. **Seri 02 (Artefak)**: gerbang build sebelum registry dengan Trivy (image, secret, IaC) dan arsip SBOM CycloneDX per tag rilis.
3. **Seri 03 (Runtime)**: menjaga produksi lewat pull ArgoCD, pod non-root read-only, `NetworkPolicy` default-deny, dan secret terenkripsi.

Langkah konkret yang bisa langsung dikerjakan besok: audit satu `Deployment` produksi Anda hari ini dan tambahkan `runAsNonRoot: true` serta `readOnlyRootFilesystem: true` lebih dulu.

Di cluster produksi tim Anda saat ini, apakah perubahan manifest sudah ditarik otomatis lewat GitOps atau masih ada akses `kubectl` manual langsung ke server? Bagikan di kolom komentar.

---
external: false
draft: false
title: "Software Supply Chain Security: Digest Pinning, Cosign, dan Admission Verify"
description: "Menutup celah rantai pasok container setelah scan CI lewat Digest Pinning (@sha256), penandatanganan image Cosign (Sigstore), attestasi SBOM, dan verifikasi otomatis di gerbang cluster menggunakan Kyverno."
date: 2026-12-12
ogImagePath: "/images/blog/software-supply-chain-security-digest-cosign-kyverno/cover.png"
---

Image container sudah lulus pemindaian Trivy di CI dengan nol temuan kritis. Namun ada satu pertanyaan krusial yang sering terlewat saat proses deploy ke produksi:

Bagaimana cluster Kubernetes yakin bahwa image yang ditarik node hari ini adalah artefak yang sama persis dengan image yang kemarin lulus scan?

Pemindaian kerentanan di CI hanya memotret isi artefak pada satu momen, bukan menjamin keaslian dan keutuhannya sampai benar-benar dijalankan di node produksi.

![Software Supply Chain Security: Digest Pinning, Cosign, dan Admission Verify](/images/blog/software-supply-chain-security-digest-cosign-kyverno/cover.png)

---

## Tiga Celah Rantai Pasok Meski Scan CI Sudah Hijau

### 1. Tag container bersifat mutable
Label seperti `:latest` atau `:1.4` hanyalah penunjuk nama. Jika akun registry terkompromi atau seseorang melakukan `docker push` ulang secara manual di luar pipeline, isi di balik tag `app:1.4` bisa berganti total tanpa memicu ulang pemindaian CI.

### 2. Tidak ada bukti asal build (provenance)
Saat pod menarik image dari registry, Kubernetes secara bawaan hanya memeriksa apakah URL image bisa diakses. Cluster tidak tahu apakah artefak tersebut dibangun oleh pipeline CI resmi dari commit Git yang telah direview, atau hasil build manual dari laptop pribadi.

### 3. Perubahan diam-diam pada dependensi dan base image hulu
Base image publik atau action pihak ketiga di CI yang tidak dikunci dengan hash kriptografis dapat berubah kapan saja di belakang layar dan ikut masuk ke rilis produksi.

---

## Tiga Pilar Mengunci Integritas Artefak

Untuk membangun *chain of trust* dari pipeline CI hingga node Kubernetes, tiga kontrol berikut bekerja saling berurutan:

![Tiga pilar untuk mengunci rantai pasok software](/images/blog/software-supply-chain-security-digest-cosign-kyverno/diagram.png)

### 1. Digest Pinning (`@sha256:...`)
Manifest deployment dan `Dockerfile` mengunci hash kriptografis isi image, bukan sekadar nama tag. Perubahan satu byte saja pada isi image langsung menghasilkan digest yang berbeda:

```dockerfile
FROM gcr.io/distroless/static-debian12@sha256:9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08
```

### 2. Image Signing dengan Cosign (Sigstore)
Tepat setelah tahap scan Trivy lolos tanpa temuan kritis, pipeline CI menandatangani digest image memakai pasangan kunci privat (`cosign generate-key-pair`) atau mode OIDC keyless melalui Sigstore. Tanda tangan disimpan berdampingan di registry OCI yang sama:

```bash
cosign sign --key env://COSIGN_PRIVATE_KEY \
  registry.local/app/api@sha256:${IMAGE_DIGEST}
```

### 3. Attestation & Provenance (SBOM + SLSA)
Selain tanda tangan image, lampirkan pula bukti daftar paket (SBOM CycloneDX) dan metadata asal build secara kriptografis pada digest yang sama lewat `cosign attest`:

```bash
cosign attest --predicate sbom.cdx.json --type cyclonedx \
  --key env://COSIGN_PRIVATE_KEY \
  registry.local/app/api@sha256:${IMAGE_DIGEST}
```

---

## Verifikasi Otomatis di Gerbang Cluster dengan Kyverno

Menandatangani image di CI tidak berdampak apa pun jika cluster Kubernetes tetap menerima artefak tanpa memeriksa tanda tangannya. Di sinilah **Admission Controller** seperti **Kyverno** bekerja tepat di pintu API server sebelum pod sempat dijadwalkan.

Berikut contoh `ClusterPolicy` Kyverno yang memverifikasi tanda tangan Cosign sekaligus otomatis mengubah tag menjadi digest kriptografis (`mutateDigest: true`):

```yaml
apiVersion: kyverno.io/v1
kind: ClusterPolicy
metadata:
  name: verify-signed-images
spec:
  validationFailureAction: Enforce
  background: false
  rules:
    - name: check-cosign-signature
      match:
        any:
          - resources:
              kinds: ["Pod"]
      verifyImages:
        - imageReferences:
            - "registry.local/app/*"
          mutateDigest: true
          attestors:
            - entries:
                - keys:
                    publicKeys: |-
                      -----BEGIN PUBLIC KEY-----
                      MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE...
                      -----END PUBLIC KEY-----
```

Catatan untuk lingkungan OIDC keyless: blok `keys` di atas dapat diganti dengan blok `keyless` yang mencocokkan `subject` dan `issuer` pipeline CI Anda.

Keunggulan utama verifikasi otomatis ini:

- **Tidak bergantung pada disiplin manual**: bahkan jika seseorang menjalankan `kubectl run` dengan image luar yang belum bertanda tangan, API server Kubernetes langsung menolaknya.
- **Mutasi digest otomatis**: opsi `mutateDigest: true` memastikan seluruh replika pod menarik isi byte yang sama persis.

---

## Empat Kebiasaan Praktis untuk Mulai Minggu Ini

1. **Pin komponen hulu dengan hash**: gunakan `@sha256` pada `Dockerfile` dan commit SHA penuh pada GitHub Actions agar komponen hulu tidak berubah diam-diam.
2. **Mulai `cosign sign` di satu layanan kritis**: pasang penandatanganan otomatis tepat setelah tahap scan Trivy selesai di satu pipeline utama terlebih dahulu.
3. **Jalankan Kyverno di mode `Audit` dulu**: mulai dengan `validationFailureAction: Audit` selama satu sampai dua minggu untuk mendata image lama yang belum bertanda tangan sebelum beralih ke `Enforce`.
4. **Arsipkan attestasi OCI di registry**: lampirkan SBOM langsung di samping image agar saat CVE baru muncul, pemetaan dampak tetap terverifikasi.

Di cluster produksi tim Anda saat ini, apakah manifest deployment masih memakai tag mutable seperti `:latest`, atau sudah dikunci dengan digest `@sha256` dan verifikasi signature? Bagikan di kolom komentar.

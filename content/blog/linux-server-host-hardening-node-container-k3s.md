---
external: false
draft: false
title: "Linux Server dan Host Hardening untuk Node Container dan K3s"
description: "Mengamankan host OS Linux di bawah container dan cluster K3s: menutup tiga celah umum VPS, empat pilar hardening, pemisahan port publik vs VPN/bastion, baseline SSH drop-in dan kernel sysctl, serta verifikasi Lynis."
date: 2026-12-18
ogImagePath: "/images/blog/linux-server-host-hardening-node-container-k3s/cover.png"
---

Dockerfile sudah non-root, image sudah dipindai Trivy, dan pod Kubernetes sudah memakai `readOnlyRootFilesystem`.

Lalu satu pertanyaan mendasar sering terlewat: bagaimana kondisi sistem operasi Linux yang menopang seluruh container tersebut?

Berbeda dari mesin virtual penuh, seluruh container dan pod K3s pada satu node berbagi **satu kernel Linux yang sama**. Isolasi namespace dan cgroup bergantung langsung pada kesehatan host OS di bawahnya. Jika SSH host berhasil ditembus atau celah kernel dibiarkan terbuka, seluruh batas isolasi pod di atasnya ikut gugur.

![Linux Server dan Host Hardening untuk Node Container dan K3s](/images/blog/linux-server-host-hardening-node-container-k3s/cover.png)

---

## Tiga Celah Host Linux yang Paling Sering Dibiarkan Terbuka

Saat mengaudit VPS atau node K3s baru yang langsung dipakai produksi dengan setelan bawaan instalasi, tiga celah berikut yang paling sering muncul:

1. **SSH root dengan password masih aktif di port publik**: begitu server mendapat IP publik, bot pemindai langsung menembak port `22`. Membiarkan `PermitRootLogin yes` dan `PasswordAuthentication yes` membuka peluang serangan brute-force otomatis setiap hari.
2. **Port internal cluster ikut terekspos ke `0.0.0.0/0`**: tanpa firewall host yang aktif, port manajemen seperti Kubernetes API `6443`, `kubelet 10250`, atau `etcd 2379` sering tanpa sengaja terbuka ke internet publik.
3. **Paket OS menumpuk dan patch keamanan kernel tertinggal**: server yang masih menyimpan banyak daemon, tool debug tak terpakai, dan kernel usang memperluas permukaan serangan untuk *privilege escalation* dan *container escape*.

---

## Empat Pilar Baseline Hardening Host Linux

![Empat pilar utama mengunci host Linux](/images/blog/linux-server-host-hardening-node-container-k3s/diagram.png)

1. **SSH Key-Only & No Root**: matikan login root dan autentikasi kata sandi sepenuhnya; izinkan hanya kunci publik SSH Ed25519 milik akun operator terdaftar dengan hak `sudo` berjejak log.
2. **Host Firewall Default-Deny**: tolak seluruh koneksi masuk secara bawaan (`ufw default deny incoming`). Internet publik cukup melihat satu pintu masuk aplikasi (`443/tcp`), sedangkan port SSH `22` dan API K3s `6443` hanya boleh diakses dari subnet VPN atau bastion. Komunikasi internal `10250` dan `2379` dikunci pada antarmuka jaringan privat (VPC atau WireGuard).
3. **Patch Rutin & Permukaan Minimal**: aktifkan `unattended-upgrades` khusus security repository dan bersihkan paket tak terpakai (`apt autoremove`).
4. **Audit & Proteksi Brute-Force**: pasang `auditd` untuk mencatat aktivitas `sudo` serta perubahan berkas sensitif (`/etc/sudoers`, `/etc/ssh`), kombinasikan dengan `fail2ban` atau rate limit SSH, lalu ukur baseline dengan `lynis audit system`.

---

## Baseline Konfigurasi SSH Drop-In dan Kernel Sysctl

Letakkan konfigurasi SSH di dalam direktori drop-in `/etc/ssh/sshd_config.d/99-hardening.conf` agar aturan tidak tertimpa ketika paket OpenSSH diperbarui:

```ini
# /etc/ssh/sshd_config.d/99-hardening.conf
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
MaxAuthTries 3
ClientAliveInterval 300
ClientAliveCountMax 2
X11Forwarding no
AllowUsers opsadmin
```

Tambahkan baseline keamanan jaringan dan kernel di `/etc/sysctl.d/99-k8s-hardening.conf`:

```ini
# /etc/sysctl.d/99-k8s-hardening.conf
net.ipv4.tcp_syncookies = 1
net.ipv4.conf.all.rp_filter = 1
net.ipv4.conf.all.accept_redirects = 0
net.ipv4.conf.all.send_redirects = 0
net.ipv4.icmp_echo_ignore_broadcasts = 1
kernel.kptr_restrict = 2
kernel.dmesg_restrict = 1
kernel.unprivileged_bpf_disabled = 1
```

Validasi sintaks SSH sebelum melakukan reload dan terapkan parameter kernel secara langsung:

```bash
sudo sshd -t && sudo systemctl reload ssh
sudo sysctl --system
```

---

## Empat Langkah Hardening Node Tanpa Mengunci Diri Sendiri

1. **Uji kunci SSH di sesi baru sebelum mematikan password**: biarkan sesi terminal lama tetap terbuka, jalankan `sshd -t`, lalu uji login SSH key beserta akses `sudo` dari terminal kedua.
2. **Pasang aturan allow SSH sebelum mengaktifkan firewall**: izinkan SSH dari IP VPN atau bastion terlebih dahulu sebelum menjalankan `ufw enable` agar koneksi tidak langsung terputus.
3. **Aktifkan pembaruan keamanan otomatis OS**: pasang `unattended-upgrades` untuk security repository dan jadwalkan jendela reboot rutin saat pembaruan kernel tiba.
4. **Jalankan audit baseline sebelum node masuk produksi**: eksekusi `lynis audit system` atau verifikasi CIS Linux Benchmark sebelum node bergabung ke cluster K3s.

Saat menyiapkan node Linux baru untuk Docker atau K3s, kontrol host mana yang sudah otomatis lewat skrip provisioning di tim Anda dan mana yang masih sering dikerjakan manual? Bagikan pengalaman Anda di kolom komentar.

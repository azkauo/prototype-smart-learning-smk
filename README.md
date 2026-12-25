# Smart Learning SMK

Website pembelajaran adaptif berbasis web untuk peserta didik kelas X SMK (studi kasus: **Dasar-Dasar Jaringan Komputer**), dirancang ringan (*lightweight-first*), aksesibel (UDL), ramah jaringan lambat/luring, dan siap di-*deploy* **100% gratis di GitHub Pages** (Tahap 1) serta siap di-*upgrade* ke **PHP 8.2+ & MySQL 8.0 / MariaDB** (Tahap 2).

## Fitur Utama

- **Kuis Diagnostik Awal** (`index.html`) — Memetakan titik awal dan format belajar favorit (`Teks`, `Ilustrasi`, atau `Video + Transkrip`).
- **Materi Multi-Format & PDF Luring** (`materi.html`) — Tab sejajar `Teks` | `Ilustrasi` | `Video + Transkrip`, pilihan resolusi video (`360p Hemat Kuota` / `720p`), WebVTT transkrip, pelacakan `material_progress` ($M$), daftar rujukan terkurasi guru, tombol `Unduh Ringkasan PDF (Luring)` (`./assets/pdf/ringkasan-jaringan.pdf`), dan tombol `Butuh Bantuan`.
- **Simulasi Topologi & Progressive Hint** (`simulasi.html`) — Kanvas interaktif **3 mode** (*Drag-and-Drop* desktop, *Tap-to-Connect* ponsel/keyboard, dan *Dropdown Aksesibilitas* pembaca layar), validasi real-time `PC Client → Kabel UTP → Switch → Router → Internet`, `Hint 1` & `Hint 2` (dengan skema panduan SVG), deteksi **2 salah berturut-turut** (pesan empatik + *Auto-Hint 1* + tombol *Jeda 2 Menit*), serta eskalasi guru otomatis setelah batas ulang 2 siklus.
- **Evaluasi Hibrida** (`evaluasi.html`) — Gabungan simulasi graf topologi + uraian + *callout* **Integritas & Sumber** wajib; menampilkan checklist kata kunci awal berlabel `Menunggu Verifikasi Guru`.
- **Forum Diskusi Aman** (`diskusi.html`) — Banner panduan etika wajib centang, opsi **Tanya Anonim** (identitas dihapus dari payload Mode Siswa), kartu samping **Mitra Diskusi Sebaya** (maks. 3 siswa Jalur Lanjutan opt-in), dan tombol **Lapor Pesan**.
- **Progres Belajar Privat** (`progres.html`) — Skor Komposit `(0,60 × L) + (0,25 × H) + (0,15 × M)` tanpa papan peringkat publik, grafik SVG riwayat pribadi, toggle opt-in Mitra Sebaya, dan log jeda layar.
- **Dasbor Guru** (`guru.html`) — Kartu ringkasan (`Perlu Eskalasi`, `Antrean Uraian`, `Laporan Forum`), penyelesaian tiket eskalasi (reset `retry_cycle_count = 0`), verifikasi nilai uraian + lencana `Cek Sumber Terlampir`, moderasi forum dengan **Audit Log Identitas** (`anonymous_audit_logs`), serta panel **Kalibrasi Uji Coba** (*auto-hint* & interval jeda 20–30 menit).
- **Aksesibilitas & Ergonomi** — Kontrol ukuran huruf **`A- / A+`** (`14px` / `16px` / `19px`), **3 mode tema kontras** (`Terang`, `Gelap Lembut`, `Kontras Tinggi`), navigasi bawah ponsel 5 menu (`< 768px`), area sentuh ≥ 44×44 px, *Page Visibility API* + deteksi *idle* > 2 menit pada pengingat jeda, dan `prefers-reduced-motion`.

## 6 Edge Case Kritis yang Sudah Dikunci

1. **Akumulasi Hint Unik ($H$):** Dihitung dari jumlah hint unik per sesi *attempt* (`0=100`, `1=70`, `2=35`, `≥3=0`).
2. **Reset `retry_cycle_count`:** Disimpan per `(user_id, topic_id)` dan direset otomatis ke `0` saat lulus (`≥ 60`) atau saat guru menyelesaikan tiket eskalasi (`resolved`).
3. **Keadilan Auto-Hint:** Flag `isAutoTriggered` dicatat terpisah dan dapat dikalibrasi oleh guru di tab **Kalibrasi Adaptif** (`guru.html`).
4. **Deteksi Waktu Aktif Jeda Layar:** Memakai `document.visibilityState` dan deteksi *idle* (`> 2 menit`) serta menyediakan opsi **Tunda 5 Menit**, **Ambil Jeda 2 Menit**, dan **Tutup**.
5. **Privasi Tanya Anonim:** Di `js/store.js`, payload untuk peran `siswa` secara struktural membuang `author_id` dan `display_name` (mengembalikan `"Anonim"`). Untuk peran `guru`, pembukaan identitas mewajibkan alasan & tercatat di `anonymous_audit_logs`.
6. **Simulasi Dual/Triple-Mode:** Mendukung *Drag-and-Drop*, *Tap-to-Connect*, dan *dropdown* `Hubungkan [A] ke [B]` untuk layar sentuh & pembaca layar.

## Struktur Direktori

```text
├── index.html
├── materi.html
├── simulasi.html
├── evaluasi.html
├── diskusi.html
├── progres.html
├── guru.html
├── assets/
│   ├── css/style.css
│   ├── pdf/ringkasan-jaringan.pdf
│   ├── vtt/dasar-jaringan.vtt
│   └── img/*.svg
├── data/
│   ├── topics.json
│   ├── questions.json
│   └── empathy_messages.json
├── js/
│   ├── adaptive-engine.js
│   ├── store.js
│   ├── topology-sim.js
│   ├── break-timer.js
│   ├── ui-accessibility.js
│   ├── app-common.js
│   └── pages/*.js
├── database/schema.sql
├── backend/adaptive-engine.php
├── sw.js
├── manifest.json
└── README.md
```

## Cara Menjalankan Lokal

Jalankan server statis sederhana dari folder root proyek (diperlukan agar ES Modules, `fetch('./data/*.json')`, dan Service Worker berjalan normal):

```bash
python -m http.server 8080
```

Kemudian buka `http://localhost:8080` di browser.

## Deploy Gratis ke GitHub Pages

1. Buat repository baru (Public) di GitHub, misalnya `smart-learning-smk`.
2. Push seluruh isi folder ini ke branch `main` (pastikan `index.html` berada di root repository).
3. Buka **Settings → Pages → Build and deployment → Source: Deploy from a branch**.
4. Pilih branch `main` dan folder `/ (root)`, lalu klik **Save**.
5. Seluruh path aset sudah menggunakan **relative path** (`./...`) sehingga langsung berjalan di `https://<username>.github.io/smart-learning-smk/`.

## Upgrade ke Tahap 2 (PHP 8.2+ & MySQL 8.0)

1. Impor `database/schema.sql` ke MySQL 8.0 / MariaDB 10.6+.
2. Gunakan `backend/adaptive-engine.php` untuk kalkulasi server-side yang identik dengan `js/adaptive-engine.js`.
3. Implementasikan REST API sesuai kontrak endpoint pada blueprint dan alihkan adapter pada `js/store.js` dari `LocalStorageAdapter` ke `RestApiAdapter`.

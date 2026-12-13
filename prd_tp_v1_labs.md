# Product Requirements Document (PRD): TP-V1 LABS

| Atribut | Detail |
| :--- | :--- |
| **Nama Produk** | **TP-V1 LABS** — Interactive 3D Modular Vinyl Turntable & Web Audio Lab |
| **Versi Dokumen** | v1.0 (Baseline Release) |
| **Tanggal** | 13 Desember 2026 |
| **Status** | Build Complete (Fase 1–5 Selesai) — Siap Validasi & Deployment |
| **Stack Utama** | React 18, TypeScript, Three.js (R3F + Drei + Postprocessing), Zustand, Tailwind CSS, Framer Motion, Lenis, Web Audio API |

---

## 1. Ringkasan Eksekutif & Visi Produk

**TP-V1 LABS** adalah aplikasi web interaktif berbasis 3D yang menggabungkan **pengalaman perangkat keras analog (*tactile turntable*)** dengan **pemutar audio digital berbasis browser**. Terinspirasi dari presisi desain industrial Dieter Rams, Teenage Engineering, dan antarmuka *technical lab* Swiss-industrial, TP-V1 menghadirkan pemutar piringan hitam modular berbahan aluminium *anodized* dengan aksen *safety orange* (`#FF4D1A`) yang dapat dioperasikan langsung secara fisik di dalam browser.

**Visi Produk:**
Menghadirkan kembali sensasi taktil, fokus, dan apresiasi visual dalam mendengarkan musik di web—bukan sekadar tombol *play/pause* datar, melainkan objek meja digital (*digital desk instrument*) yang hidup, responsif, dan berkarakter *studio render*.

---

## 2. Pernyataan Masalah & Tujuan Proyek

### Masalah yang Diselesaikan
1. **Pemutar Audio Web Terlalu Pasif & Datar:** Sebagian besar *web music player* hanya berfokus pada daftar lagu fungsional tanpa menghadirkan pengalaman emosional, visual, atau sensasi fisik seperti memutar piringan hitam sungguhan.
2. **Demo WebGL/3D Umumnya Tidak Fungsional:** Banyak eksperimen 3D di web hanya berupa objek berputar tanpa utilitas nyata, performa berat (CPU tinggi), dan tidak memiliki sistem UI/UX yang matang.

### Tujuan Utama (Core Objectives)
* **Tujuan 1 — Utilitas Pemutar Audio Taktil (User Value):** Menyediakan pemutar audio *distraction-free* untuk mendengarkan musik *ambient* bawaan maupun file lokal (`.mp3`/`.wav`) dengan efek DSP analog nyata (*pitch* 33/45 RPM, *RIAA warmth*, dan *vinyl crackle*).
* **Tujuan 2 — Flagship Creative Engineering Showcase (Portfolio Value):** Menjadi proyek portofolio unggulan yang membuktikan kemampuan *end-to-end* dalam *3D Lookdev* (PBR, pencahayaan studio, *post-processing*), rekayasa audio (*Web Audio API*), animasi kinetik UI, dan arsitektur *frontend* modular.
* **Tujuan 3 — Referensi Interactive Product Experience (Commercial Potential):** Berfungsi sebagai purwarupa (*proof-of-concept*) standar industri untuk *interactive product landing page* perangkat keras audio modern.

---

## 3. Target Pengguna & Persona

| Persona | Profil | Kebutuhan Utama | Nilai yang Didapat dari TP-V1 |
| :--- | :--- | :--- | :--- |
| **1. Deep-Work & Aesthetic Listener** | Desainer, *developer*, atau pekerja kreatif yang suka memutar musik *ambient* / MP3 lokal saat bekerja. | Alat pemutar musik minimalis di tab browser yang menenangkan secara visual dan bebas distraksi iklan/notifikasi. | Bisa *drag-and-drop* lagu sendiri, mengaktifkan efek *vinyl crackle*, dan menikmati visualisasi OLED *real-time* yang estetik. |
| **2. Creative Tech Recruiter / Klien** | *Engineering Manager*, *Design Lead*, atau klien agensi yang menilai kualitas teknis & rasa desain pembuat proyek. | Melihat bukti nyata kualitas *code*, performa 60 FPS, detail mikro-interaksi, dan kerapian sistem desain. | Pengalaman langsung dari *preloader* hingga interaksi 3D yang mulus, responsif di *mobile*, dan konsisten secara visual. |
| **3. Industrial & Audio Enthusiast** | Penggemar desain perangkat keras (Braun, Teenage Engineering) dan *vinyl*. | Eksplorasi detail mekanis perangkat keras, *material*, dan *tonearm* secara dekat (*close-up*). | Bisa memutar kamera 360°, mengganti *finish* piringan (`SILVER`, `ORANGE`, `CHARCOAL`), dan mencoba sudut *STYLUS*. |

---

## 4. Cakupan Fitur & Persyaratan Fungsional

### A. In-Scope (Rilis v1.0)

| Modul | Fitur Utama | Kriteria Penerimaan (Acceptance Criteria) |
| :--- | :--- | :--- |
| **1. 3D Hardware Stage (`#stage`)** | Model 3D *turntable* TP-V1 modular 2-bagian dengan *bevel*, PBR aluminium *anodized*, 3 *finish* piringan (`SILVER`, `ORANGE`, `CHARCOAL`), dan layar OLED 3D *real-time*. | Objek 3D tampil penuh dalam `100vh` desktop bersama *Navbar* & *Control Strip*; mendukung *orbit* 360° tanpa terhalang HUD; 3 preset kamera (`HERO`, `TOP`, `STYLUS`) berpindah mulus (*lerp*) dengan telemetri sudut `CAM XX° / YY°`. |
| **2. Mekanik & Sinkronisasi 2-Arah** | Kontrol fisik 3D (*keycap* `PLAY`, `STOP`, `RECORD`, `SCAN`, `FM`; *toggle* `33/45 RPM` & `CRACKLE`; *fader* `GAIN`) tersinkronisasi dengan HTML *Control Strip* lewat Zustand. | Klik langsung di objek 3D atau di bilah HTML menghasilkan *state* identik. Saat `PLAY`, *tonearm* terangkat → mengayun → mendarat sebelum audio dimulai. Saat `STOP`, *tonearm* terangkat lebih dulu lalu kembali rapi ke dudukan (*cradle*) tanpa *clipping*/tenggelam. |
| **3. Audio DSP & Foley Engine** | 3 trek *ambient* generatif bawaan (*Analog Horizon*, *Kyoto Concrete*, *Midnight Tape*) + unggah file `.mp3`/`.wav` lokal + *Foley SFX* mekanis. | Audio dapat diputar instan tanpa file eksternal. *Switch* `33/45 RPM` mengubah *playbackRate* (`1.0x` ↔ `1.35x`) secara nyata. Setiap tombol/sakelar memicu suara klik mekanis; `AnalyserNode` menggerakkan spektrum 16-bar di OLED 3D & HTML secara sinkron. |
| **4. Kinetic UI & Technical Lab System** | Desain Swiss-industrial (*1px hairline grid*, `+` *crosshair*, tombol *chamfered*, mode `LIGHT`/`DARK`), *smooth scroll* (Lenis), animasi *hover* (*curtain-wipe*, *text roll*, *scramble*), *Specs Bento*, dan *Archive Table*. | Navigasi mendukung *ScrollSpy* aktif, pintasan keyboard (`Space`, `1/2/3`, `R`, `C`), *count-up* metrik teknis di `#specs`, dan *drag-and-drop* audio lokal di `#archive`. |

### B. Out-of-Scope (Ditunda untuk Versi Mendatang)
* Integrasi akun pengguna, *login*, atau penyimpanan *playlist* di *cloud/database*.
* Integrasi API *streaming* berbayar (Spotify/Apple Music/SoundCloud).
* Fitur *recording* atau ekspor audio hasil efek *crackle/pitch* ke file baru.
* *Multiplayer* atau sesi mendengarkan bersama (*listening room*).

---

## 5. Alur Pengguna Utama (Core User Flows)

1. **Alur Eksplorasi Pertama (First-Time Discovery):**
   Pengguna membuka web → melihat *Technical Preloader* (`000%` → `100%`) → mendarat tepat di layar `100vh` dengan TP-V1 di tengah → mengklik tombol **PLAY** (baik di bodi 3D, *Control Strip*, atau tombol `Space`) → mendengar klik mekanis, melihat *tonearm* mendarat, piringan berputar, dan spektrum OLED menyala → memutar sudut kamera atau memilih preset `STYLUS` untuk melihat jarum dari dekat.
2. **Alur Pemutaran Lagu Pribadi (Local Audio Playback):**
   Pengguna mengklik `UPLOAD MP3 ↗` (atau tombol 3D `FM` / *drop* file di bagian `#archive`) → memilih file `.mp3`/`.wav` → file otomatis masuk daftar *Archive* dengan label `LOCAL` → pengguna menekan `PLAY`, mengatur `GAIN` lewat *fader*, dan bereksperimen dengan *switch* `45 RPM` atau `CRACKLE`.
3. **Alur Kustomisasi & Inspeksi Teknis:**
   Pengguna mengganti *finish* piringan (`SILVER` / `ORANGE` / `CHARCOAL`) dan beralih antara mode `LIGHT` (Studio Daylight) dan `DARK` (Midnight Lab) → menggulir halaman ke `#specs` untuk melihat spesifikasi perangkat keras dengan animasi *telemetry* dan diagram vektor.

---

## 6. Persyaratan Non-Fungsional & Teknis

* **Performa & Efisiensi Resource:**
  * Target *frame rate* stabil **60 FPS** pada perangkat desktop kelas menengah.
  * Konsumsi CPU saat *idle/playback* dijaga rendah (**< 35–40%**) melalui *pixel ratio cap* (`dpr={[1, 1.5]}`), `N8AO halfRes`, *baked* `<ContactShadows frames={1} />`, dan pembaruan telemetri tanpa *re-render* React berlebihan.
  * Pembersihan memori WebGL & Web Audio (`.dispose()`) wajib berjalan saat *unmount* untuk mencegah *memory leak*.
* **Responsivitas & Layout:**
  * **Desktop (`1440px` & `1920px`):** Grid *full-bleed* tanpa margin kosong berlebih; *Navbar + Stage 3D + Control Strip* pas dalam `100vh`.
  * **Mobile (`375px`):** `0px` *horizontal overflow*, *navigation drawer*, dan *framing* kamera potret agar seluruh sasis TP-V1 tetap terlihat utuh.
* **Aksesibilitas:**
  * Rasio kontras tinggi sesuai standar WCAG (`#121315` di atas `#ECECE9` dan `#F5F5F3` di atas `#121315`).
  * Semua elemen interaktif memiliki *touch target* minimal `44px × 44px`, label ARIA yang jelas, serta *focus ring* `#FF4D1A`.

---

## 7. Metrik Keberhasilan (Success Metrics / KPIs)

| Kategori | Metrik | Target v1.0 |
| :--- | :--- | :--- |
| **Teknis & Performa** | Build & Runtime Errors | `0` TypeScript errors, `0` console/WebGL errors |
| **Teknis & Performa** | Frame Rate & Beban CPU | Stabil `55–60 FPS`, beban CPU `< 40%` saat *playback* |
| **Interaksi Pengguna** | Time to First Play (TTFP) | Pengguna menekan `PLAY` dalam `< 15 detik` sejak halaman termuat |
| **Engagement** | Kedalaman Interaksi | Rata-rata pengguna mencoba minimal 3 kontrol berbeda (mis. *orbit*, ganti *finish*, ganti RPM, atau unggah MP3) |
| **Kualitas Visual** | Konsistensi Desain | 100% kepatuhan token warna, tipografi, dan *grid* terhadap `tp_v1_labs_design_system.md` |

---

## 8. Roadmap Pengembangan

| Versi | Fokus Utama | Deliverable Kunci |
| :--- | :--- | :--- |
| **v1.0 (Saat Ini)** | **Core Showcase & Audio Lab** | Model 3D prosedural *beveled*, 3 trek generatif + unggah MP3 lokal, Foley SFX, OLED *real-time*, *kinetic UI*, *deploy* ke Vercel/Netlify. |
| **v1.5 (Enhancement)** | **Hardware Realism & Persistence** | Penggantian sasis ke model Blender `.glb` (Draco), *localStorage* untuk menyimpan preferensi tema/*finish*/volume, serta fitur *multi-file queue* untuk MP3 lokal. |
| **v2.0 (Expansion)** | **Product Ecosystem / Deep Utility** | Animasi ganti piringan fisik (*vinyl sleeve picker*), *custom equalizer* 3-band (*Low/Mid/High*) di konsol 3D, serta mode *Focus Timer (Pomodoro)* terintegrasi di layar OLED untuk memperkuat fungsi *deep-work*. |
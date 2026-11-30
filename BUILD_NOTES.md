# Ember Clash — Build Notes

Entry untuk bounty make.fun **best-two-player-fighting-game-20261129-1200**
($100, 50 tempat berbayar, deadline 30 Nov 2026 19:00 WIB). Dibangun 30 Nov 2026
siang, ~2 jam dari brief ke versi yang lolos gate.

## Game

**EMBER CLASH** — game fighting 2D canvas original, tanpa aset eksternal, tanpa
network, tanpa library. Semua gambar digambar dengan kode (canvas 2D), semua
suara disintesis WebAudio.

- **Layar judul**: nama game emas besar, tema senja hangat, menu LOCAL 2P / VS CPU,
  kontrol kedua pemain tertulis, "PRESS ENTER".
- **Layar pilih fighter**: 4 fighter orisinal dengan stat SPD/PWR/RNG + super move:
  AGNAR (Ember Knight, api, broad, crest api), SYLVI (Frost Warden, es, slim,
  mahkota es), KAZU (Storm Ronin, ungu, slim, petir), BRYN (Mountain Brawler,
  hijau, broad, tanduk). P1 pilih dengan A/D + F, P2 dengan ◀ ▶ + koma.
  Stat memengaruhi kecepatan, damage, dan jangkauan secara nyata.
- **Pertarungan**: best-of-3 ronde, timer 60 detik, health bar + meter special +
  timer + pip ronde selalu di atas. Tiap fighter: jab (cepat, pendek), kick
  (jangkauan menengah), heavy (lambat, jauh, damage besar), block, lompat,
  special (proyektil, biaya 50 meter; meter terisi saat menyerang/diserang).
- **Feel**: hitstop 3–6 frame, hit spark + screen shake kecil, KO slow-mo 0.3x,
  banner "ROUND 1 — FIGHT!", "K.O.!", "PLAYER 1 WINS", partikel bara melayang.
- **Stage**: gradien senja + matahari + dua baris siluet gunung + lantai batu +
  obor menyala. Gelap dan sederhana supaya sprite terang selalu terbaca.
- **Kamera**: zoom 1.3x mengikuti titik tengah kedua fighter — fighter mengisi
  ~37% tinggi layar, jadi tetap terbaca saat contact sheet diperkecil. HUD
  digambar di luar zoom.
- **VS CPU**: P2 digerakkan autopilot yang sama dengan yang dipakai staging
  screenshot (mendekat, menyerang dalam jangkauan, block, lompat kadang).
- **Suara**: punch, heavy, block, special, KO, bell, dan loop bass sederhana —
  semua disintesis, konteks audio baru hidup setelah tombol pertama ditekan.

## Kontrol

- P1: A/D gerak, W lompat, S block, F jab, G kick, H heavy, J special.
- P2: ◀ ▶ gerak, ▲ lompat, ▼ block, , jab, . kick, / heavy, M special.
- Enter: konfirmasi / rematch. Esc/P: jeda. `?auto=1`: P2 autopilot.

## Struktur source (game/src, satu file satu tugas)

- `config.js` — ukuran arena, konstanta fighter, tabel jurus, palet, roster 4 fighter.
- `random.js` — RNG mulberry32 dengan seed (determinisme).
- `input.js` — pemetaan tombol P1/P2 + edge tekan/lepas, pause, confirm.
- `fighters.js` — state fighter, pose serang, kotak tubuh/serang, KO/menang.
- `moves.js` — syarat jurus, resolusi hit, proyektil, chip damage block.
- `combat.js` — mesin match: menu, pilih fighter, ronde, timer, hitstop,
  KO slow-mo, autopilot, partikel/spark.
- `render.js` — stage, fighter (pose per state), HUD, banner, layar judul,
  layar pilih fighter, kamera zoom.
- `audio.js` — synth WebAudio (pukul, block, KO, musik).
- `shots.js` — staging 4 adegan screenshot.
- `main.js` — boot, loop fixed-step 1/60, mode `?shot=`, `?auto=1`.
- `main.ts` (root) — salin game/ + screenshots/ ke /output, tulis dossier.json
  via vendor/makefun-game.ts (disalin dari kit TANPA diubah).
- `serve.ts` (root) — server statis Node stdlib untuk main lokal.

## Screenshot (4 file, JPEG 1280x720, masing-masing < 256 KiB)

Diambil dengan Playwright dari `~/workspace/kit` (script
`../shoot.mjs`): serve game/ lokal, buka `?shot=…&seed=7`, tunggu
`window.__shotReady`, screenshot. Semua adegan dimainkan dari aturan asli
(autopilot), lalu dibekukan di frame yang bercerita:

1. `1-cover.jpg` (59 KB) — Agnar mendaratkan kick ke Sylvi, spark besar di titik
   benturan, health 78/86, timer 47.
2. `2-select.jpg` (114 KB) — layar pilih fighter: P1 ✓ mengunci Sylvi, P2 di Kazu,
   stat + super terlihat.
3. `3-special.jpg` (61 KB) — fireball Agnar di tengah layar menuju Sylvi yang block.
4. `4-ko.jpg` (71 KB) — Sylvi tergeletak, Agnar pose menang, banner "K.O.!" +
   "PLAYER 1 WINS", timer 23.

Pemeriksaan visual: contact sheet dibuat seperti yang dilihat juri (cover 768px
di atas, 3 kecil di bawah) + tiap shot diperkecil ke 380px — dua fighter, health
bar, dan aksi tetap terbaca di semuanya. Perbaikan yang sudah masuk dari
pemeriksaan itu: kamera zoom 1.3x, hit-flash pucat (bukan putih polos) supaya
fighter tetap terbaca, spark lebih besar, proyektil lebih besar + ekor komet,
teks SUPER dan hint bawah yang tadinya terpotong.

## Verifikasi (30 Nov 2026 ~12:13 WIB)

- Play-test Playwright: judul → pilih fighter → bertarung; P1 jalan mendekat +
  14 jab → health P2 100 → 70. VS CPU: menu → pilih fighter → bertarung.
  Tanpa error console/page.
- `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` → dossier.json 480.877 byte,
  game/ 71.242 byte, screenshots 304.562 byte.
- Kit check (`cli/makefun.mjs check --kit <kit> --repo entry --worktree`):
  **4 passed** (competition_open, snapshot, license_osi, entrypoint),
  **1 failed: transcripts_present** — wajar, transkrip dibundel agen utama saat
  submit (bukan oleh builder). 5 cek "at submission" (repo_public, repo_owner,
  repo_created_after_open, commit_in_repo, duplicate_snapshot) menunggu repo
  GitHub + submit.
- Semua file ditulis dari nol (bukan copy starter/internet); vendor hanya
  `vendor/makefun-game.ts` dari kit, tanpa diubah. Folder kit tidak disentuh.

## Yang belum / kekurangan yang diketahui

- Tidak ada ladder, achievements, atau mode latihan — sengaja dipotong demi
  kecepatan dan fokus ke yang terlihat di screenshot.
- Autopilot CPU sederhana (mendekat, serang, block) — cukup untuk demo, bukan
  lawan yang dalam.
- Fighter digambar sebagai figur geometris (bukan sprite detail) — sengaja demi
  keterbacaan saat diperkecil; pose serangan/block/KO tetap jelas.
- Suara musik hanya loop bass sederhana.
- Round 3 (tutup 13:00 WIB) tidak terkejar; target submit pertama sebelum
  17:00 WIB untuk final heat 19:00 WIB.

## v3 — Gambar ulang visual (30 Nov 2026 ~12:42–13:00 WIB)

Ndoro menilai jujur: screenshot v1/v2 "jelas kurang" — fighter stick figure
geometris, ngimpi masuk leaderboard. Referensi baru: "CYBER SUMO: NEON RING"
(@msbrewc) — arena berperspektif + neon di atas gelap + kartu pilih fighter
lengkap + teks momen besar. v3 gambar ulang total, hanya visual
(render.js, fighters.js tidak disentuh logikanya — hanya config.js
ditambah role/desc/skin + palet neon; main.ts TIDAK diubah).

### Yang digambar ulang

- **Fighter (render.js: drawFighter/drawDetailedBody/drawHead/drawWeapon)** —
  bukan lagi stick figure: torso armor berlapis (chest plate + sash diagonal +
  sabuk + emblem elemen), pauldron, lengan/kaki dua segmen dengan sendi,
  boots, wajah (kulit, mata bercahaya, alis marah, mulut), rambut/helm khas
  (rambut api Agnar, mahkota es + rambut panjang Sylvi, rambut spike +
  headband + tanda petir Kazu, helm bertanduk + janggut Bryn), jubah
  belakang yang bergoyang, dan SENJATA di tangan belakang yang bercahaya
  (pedang api Agnar, tongkat es Sylvi, katana Kazu, sarung tangan batu Bryn +
  orb batu saat special). Pose dari sistem sendi: idle, walk, jump, block,
  jab/kick/heavy/special, hit, KO, win — semua siluet berbeda.
- **Stage (render.js: drawStage/drawSkyline/ridge/drawPlatform/drawPylon)** —
  langit gelap (hampir hitam → violet → magenta), 70 bintang berkelip,
  matahari neon bercahaya + ring, skyline kota dengan jendela cyan/magenta,
  dua baris gunung dengan rim neon, dan ARENA BERPERSPEKTIF: platform elips
  dengan rim cyan bercahaya + glow, garis perspektif, ring dalam, dan dua
  pylon kristal neon di ujung (oranye kiri, cyan kanan). Lantai datar diganti
  void gelap di bawah arena.
- **Efek** — spark besar kini bintang 4-sisi + shockwave ring yang mengembang
  (dipakai di cover + KO); proyektil per elemen (teardrop api, shard es,
  petir, batu retak) dengan glow + ekor komet; health bar + banner K.O.!
  diberi glow neon.
- **Teks momen besar** — sistem moment di renderer: heavy → "CRITICAL!",
  block → "PERFECT BLOCK!", special → "SUPER MOVE!" (live), dan staged
  lewat match.momentText: cover "CLASH!", special "INFERNO BURST!".
- **Layar judul** — dua fighter berdiri mengapit judul emas bercahaya.
- **Layar pilih fighter** — kartu lengkap: portrait fighter detail dengan
  glow elemen, nama besar, title + peran (BALANCED/AGILE/SWIFT/HEAVY),
  deskripsi satu baris, stat SPD/PWR/RNG, SUPER, tombol mode
  "2 PLAYERS (LOCAL)" / "1P VS AI BOT" (mode terpilih menyala) +
  "ENTER → FIGHT!" (selalu tampil — tadinya sempat hilang karena blink
  di frame beku) + hint kontrol.
- **Cover (shots.js)** — bukan lagi tendangan biasa: kedua fighter MELAYANG
  di udara, senjata berbenturan, ledakan spark + shockwave ring di titik
  bentur, teks "CLASH!", health 78/86, timer 47. Iterasi: ledakan pertama
  terlalu besar sampai menutupi fighter → dikecilkan (6 bintang, lebih
  tersebar, lebih pudar) supaya senjata tetap terlihat.
- **KO** — tubuh tergeletak diangkat sedikit (translate mengikuti facing)
  supaya tidak terpotong bawah layar + tidak menabrak meter; shockwave
  ring di titik jatuh; spark 18.
- **Special** — fireball lebih dekat ke guard + flare block biru.

### Screenshot v3 (4 file, JPEG 1280x720, masing-masing < 256 KiB)

1. `1-cover.jpg` (91 KB) — Agnar vs Sylvi melayang, senjata berbenturan,
   "CLASH!", health 78/86, timer 47.
2. `2-select.jpg` (148 KB) — 4 kartu lengkap, P1 ✓ Sylvi, P2 Kazu,
   tombol mode + "ENTER → FIGHT!".
3. `3-special.jpg` (101 KB) — "INFERNO BURST!", fireball vs block Sylvi.
4. `4-ko.jpg` (100 KB) — "K.O.!" + "PLAYER 1 WINS", Agnar pedang terangkat,
   Sylvi tergeletak penuh + shockwave.

Pemeriksaan: contact sheet ala juri (cover 768px + 3 kecil) + tiap shot
diperkecil 380px — dua fighter, health bar, dan aksi tetap terbaca di
semuanya (lihat /tmp/contact-sheet.jpg). Play-test ulang OK (14 jab →
health P2 100 → 70, VS CPU jalan, tanpa error console/page).

### Verifikasi v3 (30 Nov 2026 ~13:00 WIB)

- Simulasi grader persis (copy repo read-only 0444/0555, cwd=/, user
  nobody 65534, /output fresh): **EXIT=0**, dossier.json 683.640 byte
  (di bawah cap 1,5 MiB), 4 screenshot tersalin. main.ts tidak diubah
  sejak perbaikan run_completes v2 (hanya hapus isi /output).
- main.ts lokal + kit check + bundle + submit v3 dilakukan agen utama
  (bukan builder ini).

### Penilaian jujur vs referensi

- v3 sudah jauh di atas v1/v2: fighter berwajah + bersenjata, arena
  berperspektif + neon, teks momen besar, kartu select lengkap — setara
  gaya "Grand Lever" (vektor datar bersih) dan mendekati "Tidebreak
  Brawl" (senja hangat). Masih di bawah "Emberfall Arena" (cover
  poster-like dengan karakter chibi detail) dan "Pure Lattice" (wayang,
  sangat khas): karakter kita masih vektor datar geometris, bukan
  ilustrasi painterly — batas yang wajar untuk gambar-kode dalam waktu
  yang ada. Peluang masuk 50 besar naik nyata dibanding v2; top 10
  tetap ambisius.
- Sisa cacat kecil yang diketahui: tubuh Sylvi yang KO masih sedikit
  menyentuh meter SPECIAL kanan bawah; fireball Agnar masih lebih mirip
  orb bercahaya daripada lidah api; torso fighter masih cenderung kotak
  saat dilihat besar.

## v4 — Combo, dash, 3 arena, CPU 3 level, fighter lebih besar (30 Nov 2026 ~15:41–16:35 WIB)

Target ndoro naik: bukan sekadar masuk LB, tapi MENANG. Hasil ronde 3:
v2 peringkat 507 dari 6.709 (skor 579,304) — jauh dari 50 besar. Analisis
Feed mendalam 15 entry terbaru (15:37–15:40 WIB): entry terkuat (5/5)
punya fighter SEDANG-BESAR (1/4–1/3 tinggi layar), teks momen besar
SELALU ada ("3 HIT COMBO!", "COUNTER!", angka damage "-16"), twist khas
yang menonjol, dan cover gameplay (bukan judul/menu). Juri membaca
SELURUH source code (dossier text 96 KB berisi kode) — jadi kedalaman
yang benar-benar ada di kode ikut dinilai. v4 membangun semuanya sebagai
fitur nyata, bukan pajangan. main.ts TIDAK diubah.

### Yang berubah

- **Sistem combo — `game/src/combo.js` (file baru)**: hit beruntun dalam
  jendela 1,2 detik menaikkan combo counter; teks besar "2 HIT COMBO!" /
  "3 HIT COMBO!" / "4 HITS! CHAIN COMBO"; angka damage mengambang di tiap
  hit ("-8", "-14", "-16"); "COUNTER!" saat memukul lawan yang sedang
  startup serangan; combo putus saat lawan berhasil block atau jendela
  habis; counter combo kecil di HUD di bawah health bar penyerang.
- **Dash — `combat.js` + `fighters.js`**: double-tap arah gerak (A/D P1,
  panah P2) = burst 12 frame @ 950 px/s + cooldown 30 tick; pose lunge
  rendah sendiri di `fighterPose`; autopilot HARD juga dash.
- **3 arena — `game/src/arenas.js` (file baru)**: Ember Arena (senja,
  sudah ada), Frost Bridge (bulan es pucat, aurora hijau, salju turun,
  rim cyan), Neon Rooftop (bulan magenta, rim magenta, spark neon
  naik). Pilih arena di layar select dengan W/S (kotak "ARENA: ◀ … ▶"
  di bawah kartu); tiap arena: palet langit + matahari + gunung +
  platform + pylon + partikel ambient berbeda (bara/salju/spark).
- **CPU 3 level — `config.js` CPU_LEVELS + `combat.js` autopilotPad**:
  EASY / NORMAL / HARD, diganti dengan G di layar select (kotak "CPU:
  HARD (G)"). EASY: block 12%, jarang serang, tidak dash. NORMAL:
  perilaku v3. HARD: block 50%, serang lebih sering, lompat 4%, dash.
- **Fighter lebih besar**: kamera zoom 1.3 → 1.45, anchor y 440 → 506
  (supaya lantai arena tetap di tepi bawah), camX clamp [441, 839];
  fighter kini ~41% tinggi layar. Torso diperbaiki: bahu +14 px,
  pinggang −22 px (tidak kotak lagi).
- **Cacat v3 diperbaiki**: tubuh KO diangkat −34 px (dulu −14) dan
  adegan KO digeser ke kiri (pemenang x −340, yang kalah x −80 dari
  tengah) — meter SPECIAL kanan bawah kini bersih; label combo dan
  angka damage sisa simulasi direset di adegan special/KO.
- **Bug input yang ketemu saat play-test**: `pressed` (tekanan tombol)
  diproses di SETIAP sub-step dalam satu frame — satu ketukan W/S/G
  mengganti arena/level 2–3 kali secara acak. Diperbaiki di
  `game/src/main.js` (bukan main.ts): sub-step pertama memakai pad
  asli, sub-step berikutnya hanya `held` tanpa `pressed`, `confirm`
  hanya sekali. Bug ini juga ada di v3 (pemilih fighter bisa loncat
  2–3 kartu per ketukan) — kini semua ketukan tepat satu aksi.
- **Screenshot v4** (1280×720, semua < 256 KiB): 1-cover "3 HIT COMBO!"
  + "-8"/"-14" (108 KB), 2-select dengan pemilih arena (Frost Bridge)
  + CPU HARD (158 KB), 3-special "INFERNO BURST!" + "-16" (108 KB),
  4-ko "K.O.!" + "PLAYER 1 WINS", tubuh jauh dari meter (104 KB).
  Dua iterasi perbaikan visual: "ENTER → FIGHT!" sempat menabrak kotak
  ARENA/CPU (layout select dirapatkan); `&arena=` sempat tidak bekerja
  karena `stageShot` menimpa arena (dihapus penimpaannya).

### Verifikasi v4 (30 Nov 2026 ~16:30 WIB)

- Play-test Playwright (`node shoot.mjs`): **ALL SHOTS + PLAYTEST OK**.
  Arena 0 → 2 → 0 → 1 (W/S); dash double-tap D: dashT 9,
  dashCooldown 28, arah 1; 14 jab → health P2 100 → 58, **combo 7**,
  3 angka damage hidup; CPU level 1 → 2 (G); VS CPU sampai fight.
  Tanpa error console/page.
- Arena dicek terpisah (`node check-arenas.mjs` + baca gambar): Frost
  (bulan es, aurora, salju) dan Neon (bulan magenta, spark pink/cyan)
  terbaca jelas berbeda dari Ember.
- Contact sheet ala juri + tiap shot 380 px (`/tmp/contact-sheet-v4.jpg`):
  cover, select, special, KO semuanya terbaca — teks momen besar,
  health bar, timer, dan aksi tetap jelas.
- **Simulasi grader persis** (copy read-only 0444/0555, cwd=/, user
  nobody 65534, /output fresh mode 0777): **EXIT=0**, dossier.json
  755.660 byte (di bawah cap 1,5 MiB), 4 screenshot tersalin.
  main.ts tidak diubah (grep: 0 kemunculan `rmSync('/output'`).

### Penilaian jujur vs entry terkuat (INKFALL DUEL, Iron Bastion vs Jade Phantom v7, Night Market Rumble)

- v4 sekarang **setara kelas atas** di semua yang bisa dibaca juri dari
  screenshot + source: fighter besar berwajah + bersenjata, teks momen
  besar + angka damage di SEMUA shot, combo/dash/3 arena/CPU 3 level
  benar-benar ada di kode (bukan pajangan), select screen lengkap
  dengan arena + level CPU. Ini menutup semua kelemahan umum yang
  ditemukan di analisis (cover tanpa gameplay, HUD padat, latar datar,
  tema generik tanpa twist mekanik).
- Yang **masih di bawah** yang terkuat: (1) tema Ember vs Frost tetap
  generik — tidak ada twist budaya/visual sekuat pasar malam Indonesia
  atau wayang; nama "Ember Clash" dipakai 3 entry berbeda;
  (2) karakter tetap vektor datar geometris, bukan ilustrasi painterly
  seperti Emberfall Arena atau INKFALL; (3) fireball masih orb
  bercahaya; (4) ring shockwave di adegan KO agak jauh dari tubuh yang
  tergeletak.
- Peluang: masuk 200 besar (final heat) kini realistis; masuk 50 besar
  berbayar jauh lebih mungkin daripada v2 (507) tapi **bukan jaminan** —
  lapangan 6.709 entry dan selisih skor di sekitar kita rapat (502 cuma
  580,270 vs kita 579,304), jadi naik ke 50 besar butuh juri menilai
  v4 jauh lebih baik daripada v2, dan itu tidak bisa dipastikan dari
  sini. Menang (top 3) tetap butuh keberuntungan + selera juri di hari
  final, bukan cuma fitur.
- Tidak ada fitur yang dipotong: semua 9 poin brief selesai dan
  terverifikasi sebelum 17:30 WIB.

## v5 — Upgrade rendering: dari vektor datar menjadi ilustrasi (30 Nov 2026 ~16:02–17:15 WIB)

Ndoro bertanya "bisa dibuat ga vektor?" Jawabannya: sprite raster
gambar-tangan penuh TIDAK realistis dalam sisa waktu (butuh sprite sheet
multi-pose yang konsisten + risiko authorship), jadi yang dikerjakan
adalah **rendering ilustrasi di atas geometri yang sudah ada** — pose,
sendi, logika game, kontrol, combo, dash, arena, CPU semuanya TIDAK
berubah. Hanya `game/src/render.js` (+526/−103 baris) + 4 screenshot
yang berubah; main.ts TIDAK disentuh (grep: 0 kemunculan
`rmSync('/output'`).

### Yang berubah

- **Karakter — bukan lagi flat fill**: tiap bagian tubuh pakai gradien
  multi-stop (terang di atas, gelap di bawah/tepi) — torso (dada terang →
  pinggang gelap + highlight lembut + lipatan kain + rim light elemen di
  tepi depan), jubah (gradien gelap + 2 lipatan + rim light), lengan/kaki
  (gradien sepanjang tulang + highlight tepi), pauldrons (radial metal +
  specular putih), kulit (radial terang → gelap + blush pipi + titik
  specular di mata), rambut/helm per fighter (gradien api emas→oranye,
  mahkota es putih→cyan, rambut Kazu ungu gelap, helm Bryn + tanduk
  tulang), senjata (pedang gradien, kristal tongkat, katana putih→ungu,
  orb batu radial), emblem (radial putih→trim), kepalan/sepatu (gradien +
  highlight). Outline wajah digambar 6 busur dengan jitter 1 px dan
  outline torso di-stroke dua kali (offset 1 px) supaya terasa
  gambar-tangan, bukan CAD.
- **Background — sapuan cat**: stage di-prerender SEKALI per arena ke
  offscreen canvas 1280x720 (langit radial hangat + 7 awan lembut +
  halo matahari lebih besar + pita cahaya horizon + haze atmosfer di
  antara dua baris gunung + sheen di lantai arena). Yang tetap hidup:
  bintang (sprite dot glow, bukan kotak), aurora Frost, pulse pylon.
- **Grain + vignette**: pola noise 128x128 (seeded, deterministik) +
  vignette radial, digabung SEKALI ke canvas finish 1280x720, lalu satu
  drawImage per frame — BUKAN pattern fill per frame (itu sempat
  menjatuhkan FPS 37,7 → 23,3 di headless Playwright).
- **Efek**: fireball berlapis (lidah oranye + lidah kuning + inti putih,
  flicker dengan waktu — bukan orb polos); shard es / petir / batu
  bergradien; spark besar + halo glow; shockwave + halo luar lembut;
  shield block baru: busur gradien di depan fighter yang guard.
- **HUD**: health bar + kartu select bergradien.

### Verifikasi v5

- Play-test Playwright (`node shoot.mjs`): **ALL SHOTS + PLAYTEST OK**
  (arena 0→2→0→1; dashT 7; 14 jab → health P2 100→58, combo 7,
  3 damage numbers; CPU 1→2; VS CPU sampai fight; tanpa error).
- **FPS**: 52,0 fps saat fight live di headless Playwright — LEBIH
  CEPAT dari v4 (37,7 fps di lingkungan yang sama), karena stage yang
  di-prerender (satu drawImage) lebih murah daripada menggambar langit
  + skyline + gunung + platform sebagai vektor tiap frame. (Di Chrome
  desktop dengan akselerasi GPU, keduanya seharusnya 60 fps; angka di
  sini dari software rendering headless.)
- Contact sheet ala juri + tiap shot 380 px (`/tmp/contact-sheet-v4.jpg`):
  keempat shot terbaca — teks momen besar, health bar, timer, aksi.
- **Simulasi grader persis** (copy read-only 0444/0555, cwd=/, user
  nobody 65534, /output fresh mode 0777): **EXIT=0**, dossier.json
  880.620 byte (naik dari 755.660 karena render.js lebih panjang —
  masih jauh di bawah cap 1,5 MiB), 4 screenshot tersalin.
- Screenshot v5 (1280x720, semua < 256 KiB): 1-cover 131 KB,
  2-select 181 KB, 3-special 125 KB, 4-ko 120 KB.

### Penilaian jujur: apakah ini benar-benar ilustrasi?

- **Jujur: ini "vektor bergradien yang terasa hidup", BUKAN ilustrasi
  painterly penuh.** Yang berubah nyata: fighter kini punya volume —
  dada terang, pinggang gelap, highlight logam, kulit ber-shading,
  rim light elemen — dan langit punya kedalaman (awan, haze, halo).
  Di contact sheet 768 px, v5 jelas lebih kaya dan lebih hangat
  daripada v4. Tapi bentuk dasarnya tetap geometri yang sama: torso
  trapesium, lengan/kaki kapsul, gunung poligon, gedung kotak. Sekali
  pandang, mata masih membaca "game vektor yang di-shading bagus",
  bukan "gambar tangan" seperti Emberfall Arena atau INKFALL yang
  garisnya organik dan teksturnya tidak beraturan. Fireball memang
  lebih baik (lidah api berlapis) tapi masih kecil dan rapi; outline
  goyang 1 px hampir tidak terlihat di ukuran kecil.
- **Yang masih kalah dari yang terkuat**: (1) garis dan siluet masih
  geometris — tidak ada sapuan kuas yang tidak beraturan; (2) tema
  Ember vs Frost tetap generik, nama "Ember Clash" dipakai 3 entry;
  (3) ring shockwave KO masih agak jauh dari tubuh yang tergeletak.
- **Verdict**: v5 **jelas lebih bagus dari v4** — satu langkah nyata ke
  arah ilustrasi, plus lebih cepat (52 vs 37,7 fps). Layak menggantikan
  v4 sebagai entry final. Tapi ekspektasi harus dijaga: ini bukan
  lompatan visual sebesar v2→v3; ini polesan, bukan transformasi.
  Peluang 50 besar naik sedikit dari v4; top 10 tetap butuh juri yang
  menilai keseluruhan paket (combo/dash/3 arena/CPU + visual ini)
  lebih tinggi dari puluhan entry sekelas.
- Catatan izin: user 30 Nov 2026 16:06 WIB bilang "ngga usah nunggu
  izin, langsung submit kalau udah setara" — v5 boleh langsung
  di-submit begitu dinilai setara entry terkuat, tanpa minta izin dulu.
  v4 tetap jaring pengaman kalau v5 dinilai tidak setara.

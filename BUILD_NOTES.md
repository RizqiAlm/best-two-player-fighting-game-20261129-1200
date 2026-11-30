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

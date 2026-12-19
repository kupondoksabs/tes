# PBM Penilaian Santri - Panduan Deployment
**A. Spreadsheet**: buat Google Spreadsheet kosong baru (jangan dibagikan ke umum).
**B. Apps Script**: menu Extensions > Apps Script, tempel isi `Code.gs`, simpan. Pilih fungsi `setupDatabase`, Run, beri izin. Lihat View > Logs: password admin awal tercetak di sana (username `admin`). Segera ganti lewat menu Pengguna.
**C. Web App**: Deploy > New deployment > Web app. Execute as: *Me*. Who has access: *Anyone*. Salin URL `/exec`. (Data tetap aman: setiap aksi butuh token login, spreadsheet tidak dibagikan.)
**D. Hubungkan**: buka `js/app.js`, ganti `API_URL` dengan URL tadi. Setiap mengubah Code.gs, buat New version pada deployment.
**E. GitHub**: buat repository, upload seluruh isi folder ini (tanpa Code.gs jika ingin repo publik bersih).
**F. Pages**: Settings > Pages > Deploy from branch `main` / root.
**G. Install HP**: buka URL Pages di Chrome Android > menu > *Install app*.
**H. Backup**: di Apps Script, Triggers > tambah `backupHarian` (time-driven, harian). Restore: buka salinan backup di Drive dan pakai sebagai spreadsheet utama (pasang ulang Code.gs, deploy ulang, ganti API_URL).
Akun guru/santri dibuat admin di menu Pengguna. Santri baru melihat nilai setelah admin menekan *Publikasikan*.

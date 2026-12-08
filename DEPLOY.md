# Deploy Wikiwave (Railway, 1 server + MySQL)

Website dan API jalan di SATU server: `pnpm build` membuat folder `dist`,
lalu server Express menyajikan `dist` + `/api` + proxy `/webapi`.

1. Push project ke GitHub (file `.env` dan `.env.local` otomatis tidak ikut).
2. railway.com -> New Project -> Deploy from GitHub repo -> pilih repo ini.
3. Di project yang sama: New -> Database -> MySQL.
4. Klik service web -> Variables, isi:
   - `MYSQL_URL` = `${{MySQL.MYSQL_URL}}`
   - `JWT_SECRET` = teks acak 32+ karakter
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD` = akun admin pertama
   - `GOOGLE_CLIENT_ID` dan `VITE_GOOGLE_CLIENT_ID` = client id Google
   - `VITE_API_EMAIL`, `VITE_API_PASSWORD` = akun payment gateway (salin dari .env.local)
5. Settings -> Networking -> Generate Domain. Salin alamatnya, lalu tambah variabel
   `CORS_ORIGIN` = mysql-production-697342ca.up.railway.app.
6. Build & start sudah otomatis dari package.json (`pnpm build`, `pnpm start`).
   Saat start: tabel dibuat otomatis -> akun contoh dibuat -> server menyala.
7. Google Cloud Console -> Credentials -> OAuth client -> Authorized JavaScript origins:
   tambahkan alamat Railway tadi (kalau tidak, login Google gagal).

Cek: buka `https://mysql-production-697342ca.up.railway.app/api/health` harus muncul `{"status":true}`.

mysql-production-697342ca.up.railway.app
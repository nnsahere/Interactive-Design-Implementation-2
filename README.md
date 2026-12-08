# Wikiwave

    src/lib      -> API, auth, pembayaran
    src/pages    -> halaman
    src/styles   -> semua CSS (global + per halaman)
    public/assets-> asset1.svg ... (lihat docs/daftar-asset.md)
    server/      -> backend Express + MySQL

## Menjalankan
1. `cd server && pnpm install && mysql -u root < schema.sql && pnpm seed && pnpm dev`
2. Di folder utama (terminal lain): `pnpm install && pnpm dev`, buka http://localhost:8443

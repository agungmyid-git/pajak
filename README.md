# Kalkulator PPh 21 & PPh 23

Kalkulator sederhana untuk menghitung PPh 21 dan PPh 23.

- **Gross**: pajak = bruto × tarif, bersih = bruto − pajak.
- **Gross up**: bruto = bersih ÷ (1 − tarif), pajak = bruto − bersih.

Tarif bawaan: PPh 21 2,5%, PPh 23 2% (bisa diubah).

Live: https://pajak.agung.my.id

## Deploy

Situs statis di `public/`, di-deploy sebagai Cloudflare Worker (static assets):

```
npx wrangler deploy
```
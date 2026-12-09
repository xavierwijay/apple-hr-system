# Apple HR System — CPMK 3

Aplikasi CRUD data karyawan dengan **React + Express (Node.js) + MongoDB**. Halaman direktori langsung terbuka tanpa login, token, atau pembagian hak akses admin/user.

## Panduan cepat untuk komputer ini

Dependensi dan MongoDB lokal sudah disiapkan saat konversi. Untuk menjalankan aplikasi kembali:

1. Buka Terminal di Ubuntu dengan **Ctrl+Alt+T**.
2. Masuk ke folder proyek dan jalankan aplikasi:

   ```bash
   cd /home/xavierwjaya/Documents/PBP_MASYERE/apple-hr-system
   npm run dev
   ```

3. Tunggu sampai muncul pesan `MongoDB ready`, `Apple HR API`, dan alamat `Local` dari Vite.
4. Buka browser, lalu kunjungi **[Apple HR System](http://127.0.0.1:5173)**.
5. Halaman daftar karyawan langsung terbuka. Tidak perlu login.

Biarkan terminal tetap terbuka selama memakai aplikasi. Jika aplikasi sudah berjalan, cukup buka alamatnya di browser; jangan menjalankan server kedua.

Untuk menghentikan aplikasi, tekan **Ctrl+C** pada terminal tersebut. Ketika ingin memakainya lagi, ulangi langkah di atas. Tidak perlu menjalankan instalasi, seed, atau impor setiap kali membuka aplikasi.

## Instalasi pertama pada komputer lain

Panduan ini menggunakan terminal Ubuntu/Linux. Siapkan Node.js 22.13+ dan npm; Node.js 24 sudah digunakan untuk menjalankan dan menguji proyek ini. Pastikan tersedia koneksi internet untuk mengunduh paket dan MongoDB pada penggunaan pertama.

Periksa versi yang tersedia:

```bash
node --version
npm --version
```

Salin proyek lengkap, termasuk `package.json`, `package-lock.json`, folder `backend`, dan folder `frontend`. Buka terminal dari folder utama proyek, lalu jalankan:

```bash
npm ci
npm run dev
```

File `backend/.env` bersifat opsional untuk konfigurasi lokal bawaan. Jika ingin mengubah konfigurasi, salin `backend/.env.example` menjadi `backend/.env`. Sesuaikan lokasi folder pada perintah `cd` jika proyek berada di lokasi berbeda.

Jika server lama masih berjalan, tekan **Ctrl+C** pada terminal server lama dahulu. Buka **[Apple HR System](http://127.0.0.1:5173)**. Satu perintah `npm run dev` menjalankan:

- React/Vite: `127.0.0.1:5173`.
- Express API: `127.0.0.1:5000`.
- MongoDB lokal: `127.0.0.1:27018`, database `apple_hr_system`.

Pada peluncuran pertama, pengelola MongoDB lokal mengunduh binary MongoDB 8.0.17, sehingga perlu koneksi internet. Binary disimpan di `backend/.mongodb-binaries`. Pengelola menggunakan `mongodb-memory-server-core` untuk menjalankan proses **mongod asli**, dengan mesin WiredTiger dan direktori persisten `backend/.mongodb`. Data tetap tersimpan setelah Ctrl+C atau restart; data tidak otomatis di-reset atau di-seed saat startup.

Untuk menghentikan ketiga proses, tekan **Ctrl+C** pada terminal `npm run dev`. Jangan hapus folder `backend/.mongodb` jika ingin mempertahankan data.

## Menggunakan fitur CRUD

| Kegiatan | Langkah |
|---|---|
| Melihat data | Buka halaman utama; data karyawan ditampilkan dalam tabel. |
| Mencari data | Ketik nama, ID karyawan, jabatan, divisi, atau lokasi pada kolom pencarian. |
| Menambah data | Klik **Add employee**, isi seluruh kolom, lalu klik **Add employee** pada form. |
| Mengubah data | Klik ikon pensil pada baris karyawan, ubah isinya, lalu klik **Save changes**. |
| Menghapus data | Klik ikon tempat sampah pada baris karyawan, lalu konfirmasi penghapusan. |

Jika kolom aksi belum terlihat pada layar sempit, geser tabel ke kanan. ID karyawan harus unik, dan gaji tahunan dalam USD harus berupa angka bulat minimal 0.

## Kendala umum

| Pesan atau kondisi | Cara mengatasi |
|---|---|
| `npm: command not found` atau `node: command not found` | Pasang Node.js dan npm terlebih dahulu, lalu buka ulang terminal. |
| `ENOENT` / `package.json` tidak ditemukan | Pastikan terminal berada di folder utama `apple-hr-system`, tempat `package.json` utama berada. |
| `Port 5173 is already in use` atau port 5000/27018 terpakai | Hentikan server lama melalui terminal yang menjalankannya dengan **Ctrl+C**, lalu coba kembali. Jika aplikasi yang benar sudah berjalan, cukup buka browser. |
| `Cannot find package` atau `vite: not found` | Hentikan aplikasi, jalankan `npm ci` dari folder utama, kemudian jalankan `npm run dev`. |
| Unduhan MongoDB gagal saat pertama kali dijalankan | Periksa koneksi internet, lalu ulangi `npm run dev`. |
| Halaman menampilkan gagal memuat data | Periksa pesan di terminal. Pastikan Express dan MongoDB berjalan, lalu klik **Try again** atau muat ulang halaman. |
| Daftar karyawan kosong di komputer baru | Tambahkan data lewat form, atau jalankan `npm run seed` dari terminal kedua saat aplikasi aktif. |
| `This employee ID is already in use.` | Gunakan ID karyawan lain atau edit record yang sudah memiliki ID tersebut. |

Versi CPMK 3 dijalankan melalui npm. Tidak diperlukan perintah `php artisan`, Composer, maupun layanan MySQL/MariaDB untuk menjalankan versi ini.

## Data awal dan impor

Saat MongoDB sudah berjalan, buka terminal kedua dari folder proyek:

```bash
npm run seed
```

Perintah ini menambahkan dua contoh karyawan jika ID-nya belum ada. Data yang sudah diedit tidak ditimpa.

Data dari versi Laravel pada komputer ini diekspor ke file lokal `backend/database/employees-import.json`. Untuk mengimpornya:

```bash
npm run import:employees
```

Untuk file JSON lain, gunakan `npm run import:employees --workspace=backend -- /path/absolute/employees.json`. File harus berisi array objek dengan field karyawan di bawah. Impor memakai `employee_id` untuk mencegah duplikasi dan tidak menimpa data yang sudah ada. File ekspor lokal tidak dimasukkan ke Git.

## MongoDB eksternal atau Atlas

Salin `backend/.env.example` menjadi `backend/.env` jika file `.env` belum ada. Untuk MongoDB yang sudah berjalan, isi:

```dotenv
LOCAL_MONGODB=false
MONGODB_URI=mongodb://127.0.0.1:27017/apple_hr_system
PORT=5000
HOST=127.0.0.1
```

Gunakan connection string Atlas jika memakai Atlas. `npm run dev` kemudian hanya menjalankan API dan frontend. Konfigurasi koneksi database selalu berada di backend.

## CRUD dan validasi

Field karyawan: `employee_id`, `nama`, `role_title` (jabatan), `team_division`, `location`, dan `salary` (gaji tahunan USD). Semua field wajib; teks maksimal 255 karakter; ID karyawan unik; gaji berupa bilangan bulat non-negatif. `role_title` adalah jabatan karyawan, bukan hak akses aplikasi.

| Method | Endpoint | Fungsi |
|---|---|---|
| GET | `/api/health` | Mengecek koneksi MongoDB |
| GET | `/api/v1/employees` | Daftar karyawan |
| GET | `/api/v1/employees/:id` | Detail karyawan |
| POST | `/api/v1/employees` | Tambah karyawan |
| PUT | `/api/v1/employees/:id` | Ubah karyawan |
| DELETE | `/api/v1/employees/:id` | Hapus karyawan |

`:id` adalah MongoDB ObjectId yang dikembalikan sebagai string `id` oleh API. `employee_id` adalah kode karyawan seperti `AAPL-101`. Respons baca/tulis menggunakan `{ "data": ... }`; hapus berhasil menghasilkan HTTP 204. Validasi gagal menghasilkan HTTP 422 dengan `errors` per field. Record tidak ditemukan menghasilkan HTTP 404.

Koleksi Postman untuk tugas ini berada di `postman/Apple-HR-CPMK3.postman_collection.json`. Jalankan request Create terlebih dahulu agar variabel `employeeId` terisi otomatis untuk Read, Update, dan Delete.

## Pengujian dan build

```bash
npm test
npm run build
```

Tes HTTP menggunakan database MongoDB sementara yang terpisah dari data aplikasi. Cakupan mencakup CRUD tanpa token, validasi, duplikasi, impor, dan penyimpanan setelah MongoDB dimulai ulang.

Untuk menjalankan hasil build dengan satu server Express:

```bash
# Terminal pertama, bila menggunakan MongoDB lokal bawaan
npm run db

# Terminal kedua
npm start
```

Buka **http://127.0.0.1:5000**. Jika MongoDB eksternal sudah aktif, `npm run db` tidak diperlukan. `npm start` membutuhkan koneksi database yang sudah berjalan; perintah ini tidak mengunduh atau menjalankan MongoDB otomatis.

## Struktur

- `backend/app`: koneksi database, validasi, dan route Express.
- `backend/database`: pengelola MongoDB lokal, seed, dan impor.
- `backend/tests`: tes API dan persistensi MongoDB.
- `frontend/src`: antarmuka React.
- `postman`: koleksi pengujian API.

Cadangan versi Laravel sebelum konversi tersimpan secara lokal di `deliverables/apple-hr-laravel-before-cpmk3.zip`, termasuk source, dependensi PHP, konfigurasi `.env`, frontend, dan ekspor karyawan. ZIP ini tidak dimasukkan ke Git dan berisi konfigurasi lokal; simpan sebagai cadangan pribadi. Untuk memulihkan versi lama, ekstrak ZIP ke folder terpisah. Database MariaDB lama tetap tersedia.

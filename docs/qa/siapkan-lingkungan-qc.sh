#!/usr/bin/env bash
# =============================================================================
# LINGKUNGAN QC TERISOLASI — satu set per penguji, aman dijalankan bersamaan
# =============================================================================
#
#   bash docs/qa/siapkan-lingkungan-qc.sh <slug> <port>
#   contoh: bash docs/qa/siapkan-lingkungan-qc.sh a 8011
#
# Menghasilkan, semuanya ber-awalan slug supaya dua penguji tidak bertabrakan:
#
#   database pusat   qc<slug>_central
#   perusahaan 1     tenant_qc<slug>satu   "PT Satu QC<SLUG>"   singkatan S<SLUG>
#   perusahaan 2     tenant_qc<slug>dua    "PT Dua QC<SLUG>"    singkatan D<SLUG>
#   konfigurasi      .env.qc<slug>         (APP_ENV=qc<slug>)
#
# Dua perusahaan dibuat DARI NOL lewat pipeline provisioning, jadi master data
# (kategori transaksi, profil perusahaan) ikut terisi. Data bisnis per modul
# TIDAK dibuat di sini — penguji modul yang membuatnya sendiri, karena hanya ia
# yang tahu status dan kombinasi apa yang perlu diuji.
#
# TIDAK menyentuh .env, finance_main_dev, maupun demo_central.
#
# Hapus lingkungan:  bash docs/qa/siapkan-lingkungan-qc.sh <slug> <port> --hapus
# =============================================================================
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/../.."

SLUG="${1:?Pakai: bash docs/qa/siapkan-lingkungan-qc.sh <slug> <port>}"
PORT="${2:?port wajib, mis. 8011}"
AKSI="${3:-}"

# --------------------------------------------------------------- PENJAGA ----
# Slug dibatasi huruf/angka pendek: ia menjadi bagian nama database yang akan
# di-DROP. Slug bebas berarti perintah DROP yang bebas pula.
if ! [[ "$SLUG" =~ ^[a-z0-9]{1,6}$ ]]; then
  echo "TOLAK: slug '$SLUG' harus 1-6 huruf kecil/angka." >&2
  exit 1
fi

if ! [[ "$PORT" =~ ^[0-9]{1,5}$ ]] || (( 10#$PORT < 1 || 10#$PORT > 65535 )); then
  echo "TOLAK: port harus antara 1 dan 65535." >&2
  exit 1
fi

CENTRAL="qc${SLUG}_central"
SLUG_A="qc${SLUG}satu"
SLUG_B="qc${SLUG}dua"
ENVFILE=".env.qc${SLUG}"

for db in "$CENTRAL" "tenant_${SLUG_A}" "tenant_${SLUG_B}"; do
  case "$db" in
    qc*_central|tenant_qc*) ;;
    *) echo "TOLAK: '$db' di luar pola QC. Dihentikan." >&2; exit 1 ;;
  esac
done

# ------------------------------------------------------------------ ALAT ----
# Bawaan: klien mysql di PATH (Linux/macOS, sesi cloud Claude Code); bila tidak
# ada, lokasi instalasi Windows. MYSQL_BIN tetap bisa disetel manual.
if [ -z "${MYSQL_BIN:-}" ] && command -v mysql >/dev/null 2>&1; then
  MYSQL_BIN="$(dirname "$(command -v mysql)")"
fi
MYSQL_BIN="${MYSQL_BIN:-/c/Program Files/MySQL/MySQL Server 8.0/bin}"
MY="$MYSQL_BIN/mysql"
[ -x "$MY" ] || { echo "TOLAK: '$MY' tidak ada. Setel MYSQL_BIN." >&2; exit 1; }

ambil_env() { grep -E "^$1=" .env | head -1 | cut -d= -f2- | tr -d '"'"'"'\r'; }
DB_USER="$(ambil_env DB_USERNAME)"; DB_USER="${DB_USER:-root}"
HOST_MYSQL="$(ambil_env DB_HOST || true)"; HOST_MYSQL="${HOST_MYSQL:-127.0.0.1}"
PORT_MYSQL="$(ambil_env DB_PORT || true)"; PORT_MYSQL="${PORT_MYSQL:-3306}"
case "$HOST_MYSQL" in
  localhost) HOST_MYSQL="127.0.0.1" ;;
  127.0.0.1|::1) ;;
  *) echo "TOLAK: database QC harus memakai host loopback." >&2; exit 1 ;;
esac
export MYSQL_PWD="$(ambil_env DB_PASSWORD)"
sql() { "$MY" --protocol=TCP -h "$HOST_MYSQL" -P "$PORT_MYSQL" -u "$DB_USER" -N -e "$1"; }

if [ "$AKSI" = "--hapus" ]; then
  sql "DROP DATABASE IF EXISTS \`$CENTRAL\`; DROP DATABASE IF EXISTS \`tenant_${SLUG_A}\`; DROP DATABASE IF EXISTS \`tenant_${SLUG_B}\`;"
  rm -rf "storage/tenant${SLUG_A}" "storage/tenant${SLUG_B}" "$ENVFILE"
  echo "Lingkungan QC '$SLUG' dihapus."
  exit 0
fi

if { [ -n "${QC_EMAIL:-}" ] && [ -z "${QC_PASSWORD:-}" ]; } ||
   { [ -z "${QC_EMAIL:-}" ] && [ -n "${QC_PASSWORD:-}" ]; }; then
  echo "TOLAK: setel QC_EMAIL dan QC_PASSWORD bersama." >&2
  exit 1
fi

EMAIL_ADMIN="${QC_EMAIL:-admin@gmail.com}"
SANDI_ADMIN="${QC_PASSWORD:-password}"
case "$(printf '%s' "$EMAIL_ADMIN" | tr '[:upper:]' '[:lower:]')" in
  "qc${SLUG}-fm@qc.test"|"qc${SLUG}-staff@qc.test"|"qc${SLUG}-luar@qc.test")
    echo "TOLAK: QC_EMAIL sudah dipakai oleh akun peran lain." >&2
    exit 1
    ;;
esac
if [ -f "${APP_CONFIG_CACHE:-bootstrap/cache/config.php}" ]; then
  echo "TOLAK: gunakan checkout QC tanpa cache konfigurasi Laravel." >&2
  exit 1
fi

# Nilai lingkungan dari shell bisa mengalahkan berkas .env.qc<slug>.
unset DB_CONNECTION DB_HOST DB_PORT DB_DATABASE DB_USERNAME DB_PASSWORD DB_URL DB_SOCKET APP_URL MAIL_MAILER

# -------------------------------------------------------------- KONFIG ------
# Berkas, bukan environment variable: `artisan serve` membuang hampir semua env
# sebelum meneruskannya ke proses yang melayani request, dan APP_ENV adalah satu
# dari sedikit yang lolos. Laravel memuat `.env.{APP_ENV}` bila ada.
cp .env "$ENVFILE"
php -r '
$f = $argv[1];
$s = file_get_contents($f);
$set = [
  "APP_ENV" => $argv[2], "APP_DEBUG" => "true",
  "APP_URL" => "http://127.0.0.1:".$argv[3],
  "DB_CONNECTION" => "mysql",
  "DB_HOST" => $argv[5],
  "DB_PORT" => $argv[6],
  "DB_DATABASE" => $argv[4],
  "DB_URL" => "",
  "DB_SOCKET" => "",
  "MAIL_MAILER" => "array",
  // Cookie MENGABAIKAN nomor port: tanpa nama sendiri, sesi antar penguji di
  // 127.0.0.1 saling menimpa dan login terasa acak tanpa sebab yang kelihatan.
  "SESSION_COOKIE" => "qc".$argv[2]."_session",
  "CACHE_PREFIX" => "qc".$argv[2]."_",
];
foreach ($set as $k => $v) {
  $s = preg_match("/^\h*(?:export\h+)?{$k}\h*=.*$/m", $s)
    ? preg_replace("/^\h*(?:export\h+)?{$k}\h*=.*$/m", "{$k}={$v}", $s)
    : rtrim($s, "\r\n")."\n{$k}={$v}\n";
}
// Driver `array` (dipakai .env khusus tes, mis. sesi cloud) tidak menyimpan apa
// pun antar-request: login di browser langsung hilang. QC butuh sesi sungguhan.
foreach (["SESSION_DRIVER", "CACHE_STORE"] as $k) {
  $s = preg_replace("/^{$k}=array\s*$/m", "{$k}=file", $s);
}
file_put_contents($f, $s);
' "$ENVFILE" "qc${SLUG}" "$PORT" "$CENTRAL" "$HOST_MYSQL" "$PORT_MYSQL"

export APP_ENV="qc${SLUG}"

babak() { printf '\n########## %s ##########\n' "$*"; }

babak "1/4  DATABASE PUSAT"
sql "DROP DATABASE IF EXISTS \`$CENTRAL\`; DROP DATABASE IF EXISTS \`tenant_${SLUG_A}\`; DROP DATABASE IF EXISTS \`tenant_${SLUG_B}\`;"
sql "CREATE DATABASE \`$CENTRAL\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
php artisan migrate --force --no-ansi | tail -2
php artisan db:seed --class=MasterPermissionSeeder --force --no-ansi | tail -2
php artisan permission:cache-reset --no-ansi

babak "2/4  ORGANISASI + ADMIN"
php artisan central:bootstrap \
  --organization="Grup QC ${SLUG}" --quota=10 \
  --name="QC Admin" --email="$EMAIL_ADMIN" --password="$SANDI_ADMIN" --no-ansi

babak "3/4  DUA PERUSAHAAN + TIGA PERAN"
php docs/qa/isi-kerangka-qc.php "$SLUG" "$SLUG_A" "$SLUG_B" "$EMAIL_ADMIN"

babak "4/4  RINGKASAN"
php artisan central:tenants-status --no-ansi || true

cat <<EOF

Jalankan server:
  bash docs/qa/jalankan-qc.sh ${SLUG} ${PORT}

Akun:
  ${EMAIL_ADMIN}    admin, anggota KEDUA perusahaan (sandi QC_PASSWORD atau sandi bawaan lokal)

Akun peran lain (sandi QcUji#2026):
  qc${SLUG}-fm@qc.test       finance manager, anggota KEDUA perusahaan
  qc${SLUG}-staff@qc.test    staff, HANYA ${SLUG_A}
  qc${SLUG}-luar@qc.test     admin, HANYA ${SLUG_B}  (untuk uji akses silang)

Perusahaan: ${SLUG_A} (S${SLUG}) dan ${SLUG_B} (D${SLUG})
EOF

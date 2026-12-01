# Chay local tren Windows KHONG can Docker (MongoDB/Redis/RabbitMQ portable o %USERPROFILE%\hasaprint-local)
#   powershell -File %USERPROFILE%\hasaprint-local\start-mongo.ps1   (Mongo rs0, 127.0.0.1:27017)
#   powershell -File %USERPROFILE%\hasaprint-local\start-queue.ps1   (Redis 6379 pass 12345678 + RabbitMQ 5672 guest/guest)
#   pnpm dev   (tai thu muc goc; API http://localhost:3007/api/v1, web http://localhost:2001)
# Chay mot lenh: powershell -ExecutionPolicy Bypass -File %USERPROFILE%\hasaprint-local\dev.ps1  (bat 3 dich vu + pnpm dev bang Node 20 portable)
# PHAI dung Node 18/20: Node 25+ lam API chet khi khoi dong (thu vien jwa/buffer-equal-constant-time dung SlowBuffer da bi go)
# Env local: apps/api/.env (NODE_ENV=development), apps/api/.env.development, apps/web/.env (VITE_API_URL=http://localhost:3007/api)

cd HasaPrint/apps/api/docker/
docker compose up -d

cd HasaPrint/apps/api/
pnpm dev

cd HasaPrint/apps/web/
pnpm dev

chmod +x /var/www/HasaPrint/HasaPrint/deploy.sh
cd /var/www/HasaPrint/HasaPrint
./deploy.sh

cd /var/www/HasaPrint/HasaPrint/apps/api
nano .env.production

cd Documents/Code/HasaPrint/HasaPrint/
claude

du -sh ~/hasaprint-data/print-ready

# Lay du lieu tu he cu PrintVerse (dump tren VPS PrintVerse -> restore vao DB hasaprint o local)
DB_URI=$(grep '^DB_URI=' /var/www/printverse/PrintVerse/apps/api/.env.production | cut -d= -f2- | tr -d '"'"'")
mongodump --uri="$DB_URI" --archive=/tmp/printverse-$(date +%Y%m%d).archive --gzip

scp nam@103.111.111.111:/tmp/printverse-20260903.archive ./
mongorestore --uri="mongodb://localhost:27017/?directConnection=true" --archive=./printverse-20260903.archive --gzip --drop --nsFrom='printverse._' --nsTo='hasaprint._'

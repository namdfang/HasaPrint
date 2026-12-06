# Deployment Plan — Ubuntu VPS

> **Mục tiêu:** Deploy hasaprint monorepo (NestJS API + React Web) lên Ubuntu VPS, chạy production-ready.

---

## 1. Kiến trúc deployment

```
┌─────────────────────────────────────────────────────────────┐
│                    Ubuntu VPS Server                         │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐  │
│  │              Nginx (reverse proxy + SSL)              │  │
│  │  api.domain.com → :3007    app.domain.com → :8080    │  │
│  └──────────┬───────────────────────────┬───────────────┘  │
│             │                           │                    │
│             ▼                           ▼                    │
│  ┌──────────────────┐         ┌──────────────────┐         │
│  │  API (PM2)       │         │  Web (Nginx)     │         │
│  │  NestJS+Fastify  │         │  React static    │         │
│  │  Port 3007       │         │  /var/www/web    │         │
│  └────┬─────────────┘         └──────────────────┘         │
│       │                                                      │
│       ▼                                                      │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  Docker Compose (infra services)                      │  │
│  │                                                       │  │
│  │  ┌──────────┐ ┌────────┐ ┌─────────┐ ┌──────────┐  │  │
│  │  │ MongoDB  │ │ Redis  │ │RabbitMQ │ │Elastic*  │  │  │
│  │  │ :27017   │ │ :6379  │ │ :5672   │ │ :9200    │  │  │
│  │  └──────────┘ └────────┘ └─────────┘ └──────────┘  │  │
│  └──────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
   * Elasticsearch + Kibana là optional (cho logging UI)
```

**Lưu ý kiến trúc:**

- API chạy trực tiếp trên host bằng **PM2** (theo `ecosystem.config.cjs` đã có sẵn) — không Docker hóa.
- Web build static files → serve bằng **Nginx**.
- Infrastructure services (MongoDB, Redis, RabbitMQ) chạy qua **Docker Compose** (đã có `apps/api/docker/docker-compose.yml`).
- **MongoDB** chạy ở mode `replicaSet rs0` (yêu cầu của Mongoose transactions) — đã config sẵn.

---

## 2. Yêu cầu VPS

**Tối thiểu:**

- Ubuntu 22.04 LTS (hoặc 20.04)
- 4 GB RAM (8 GB nếu chạy thêm Elasticsearch)
- 2 vCPU
- 40 GB SSD
- Public IPv4

**Phần mềm cần cài:**

- Node.js 18.x (hoặc 20.x)
- pnpm 8.6.10
- PM2 (global)
- Docker + Docker Compose
- Nginx
- Certbot (Let's Encrypt SSL)
- Git

---

## 3. Setup VPS — từng bước

### Step 1: SSH vào VPS

```bash
ssh root@<VPS_IP>
# Hoặc dùng user thường
ssh ubuntu@<VPS_IP>
```

### Step 2: Update system + tạo user deploy (nếu chưa có)

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git build-essential ufw

# Tạo user deploy (khuyến nghị, không dùng root)
sudo adduser deploy
sudo usermod -aG sudo deploy
sudo su - deploy
```

### Step 3: Cài Node.js 18 + pnpm + PM2

```bash
# Node.js 18 (NodeSource)
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Verify
node -v   # v18.x
npm -v

# pnpm 8.6.10 (project pinned version)
sudo npm install -g pnpm@8.6.10

# PM2
sudo npm install -g pm2

# Setup PM2 startup (auto restart khi reboot)
pm2 startup systemd
# Copy command nó in ra và chạy với sudo
```

### Step 4: Cài Docker + Docker Compose

```bash
# Docker official install
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh

# Add user vào docker group
sudo usermod -aG docker $USER
newgrp docker  # apply group ngay

# Verify
docker --version
docker compose version
```

### Step 5: Cài Nginx + Certbot

```bash
sudo apt install -y nginx certbot python3-certbot-nginx
sudo systemctl enable nginx
sudo systemctl start nginx
```

### Step 6: Setup Firewall

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'   # 80 + 443
sudo ufw enable
sudo ufw status
```

> **KHÔNG mở** các port 27017 (MongoDB), 6379 (Redis), 5672 (RabbitMQ) ra public — chỉ bind localhost.

---

## 4. Setup MongoDB Replica Set (quan trọng)

Project dùng Mongoose **transactions** (`session.startTransaction()`) → MongoDB **bắt buộc** phải chạy ở chế độ `replicaSet`.

### Step 1: Tạo thư mục project + clone

```bash
sudo mkdir -p /var/www/hasaprint
sudo chown $USER:$USER /var/www/hasaprint
cd /var/www/hasaprint

git clone <YOUR_GIT_REPO_URL> .
# hoặc dùng deploy key/SSH key
```

> **GitHub đã bỏ password auth cho git** (`git fetch`/`git clone` qua HTTPS với password sẽ báo "Invalid username or token. Password authentication is not supported") — repo private bắt buộc dùng **SSH deploy key** hoặc Personal Access Token. Deploy key (khuyến nghị, không hết hạn, scope read-only):
>
> ```bash
> ssh-keygen -t ed25519 -C "vps-deploy-hasaprint" -f ~/.ssh/id_ed25519_hasaprint -N ""
> cat ~/.ssh/id_ed25519_hasaprint.pub   # paste vào GitHub repo > Settings > Deploy keys (KHÔNG tick Allow write access)
>
> cat >> ~/.ssh/config << 'EOF'
> Host github.com
>   HostName github.com
>   User git
>   IdentityFile ~/.ssh/id_ed25519_hasaprint
>   IdentitiesOnly yes
> EOF
> chmod 600 ~/.ssh/config
> ssh -T git@github.com   # test, thấy "Hi <repo>! You've successfully authenticated" là OK
>
> git remote set-url origin git@github.com:namdfang/HasaPrint.git   # nếu repo đã clone qua HTTPS từ trước
> ```

### Step 2: Tạo `.env` cho docker-compose

```bash
cd /var/www/hasaprint/apps/api/docker
cp .env.example .env
nano .env
```

Sửa các giá trị:

```env
RABBITMQ_USER=admin
RABBITMQ_PASSWORD=<strong-password>
RABBITMQ_DATA_PATH=/var/lib/hasaprint/rabbitmq/data
RABBITMQ_LOG_PATH=/var/lib/hasaprint/rabbitmq/log
RABBITMQ_AMQP_PORT=5672
RABBITMQ_WEB_PORT=15672

REDIS_PASSWORD=<strong-password>
REDIS_DB=0
REDIS_PORT=6379
REDIS_DATA_PATH=/var/lib/hasaprint/redis/data
```

Tạo data dirs:

```bash
sudo mkdir -p /var/lib/hasaprint/{rabbitmq/data,rabbitmq/log,redis/data,mongodb/data}
sudo chown -R $USER:$USER /var/lib/hasaprint
```

### Step 3: Verify `docker-compose.yml` — bind localhost only

`apps/api/docker/docker-compose.yml` trong repo **đã bind sẵn `127.0.0.1`** cho cả 3 services (rabbitmq, redis, mongodb) — không expose port ra public. Chỉ cần verify sau khi up:

```bash
docker ps --format '{{.Names}}\t{{.Ports}}'
# Tất cả ports phải hiển thị 127.0.0.1:xxxx->xxxx
```

> MongoDB volume mặc định là `~/.docker-conf/mongodb/data` (home của user chạy docker compose). Nếu muốn dùng `/var/lib/hasaprint/mongodb/data` thì sửa volume trong docker-compose.yml.

### Step 4: Khởi động infra services

```bash
cd /var/www/hasaprint/Hasaprint/apps/api/docker
docker compose up -d

# Verify
docker ps
```

### Step 5: Init MongoDB Replica Set

MongoDB chạy với `--replSet rs0` nhưng chưa init replica set. Phải init thủ công lần đầu:

```bash
docker exec -it hasaprint-mongodb mongosh

# Trong mongosh:
rs.initiate({
  _id: "rs0",
  members: [{ _id: 0, host: "localhost:27017" }]
})

# Verify
rs.status()
exit
```

Sau bước này, MongoDB đã sẵn sàng cho transactions.

### Step 6: Import data từ MongoDB local (MacBook) lên VPS

Nếu bạn đã có data ở local MongoDB và muốn migrate lên VPS, làm theo các bước sau.

#### 6.1 — Trên MacBook: Dump database local

```bash
# Cài mongodb-tools nếu chưa có
brew tap mongodb/brew
brew install mongodb-database-tools

# Verify
mongodump --version
```

Dump toàn bộ database `hasaprint` (sửa tên DB nếu khác).

> ⚠️ **QUAN TRỌNG:** KHÔNG dùng `~` trong `--out`. `mongodump` không phải shell built-in nên `~` sẽ bị truyền **literal** → tạo folder tên `~` trong cwd thay vì home dir. **Luôn dùng absolute path.**
>
> Tên subfolder sau dump = **tên database** (`hasaprint`), KHÔNG phải tên project. Dùng đúng tên này khi tar/restore.

```bash
# Tạo thư mục dump tạm — absolute path
mkdir -p /Users/$(whoami)/hasaprint-dump

# Nếu local Mongo KHÔNG có auth (mặc định khi dev)
mongodump \
  --host=127.0.0.1 \
  --port=27017 \
  --db=hasaprint \
  --out=/Users/$(whoami)/hasaprint-dump

# Nếu local có user/password
mongodump \
  --host=127.0.0.1 \
  --port=27017 \
  --username=<user> \
  --password=<password> \
  --authenticationDatabase=admin \
  --db=hasaprint \
  --out=/Users/$(whoami)/hasaprint-dump
```

Output: `/Users/<you>/hasaprint-dump/hasaprint/*.bson` (mỗi collection 1 file).

Verify dump có data thật:

```bash
ls -lh /Users/$(whoami)/hasaprint-dump/hasaprint/
# Phải thấy nhiều .bson với size > 0
```

Nén lại cho dễ transfer:

```bash
cd /Users/$(whoami)/hasaprint-dump
tar -czf hasaprint-dump.tar.gz hasaprint/
ls -lh hasaprint-dump.tar.gz
# Size phải > vài KB. Nếu chỉ 29B → tar fail (tên folder sai), check lại.
```

#### 6.2 — Transfer file dump lên VPS

```bash
# Từ MacBook, scp lên VPS
scp /Users/$(whoami)/hasaprint-dump/hasaprint-dump.tar.gz namdfang@103.111.111..111:/tmp/

# Hoặc dùng rsync (resume được nếu đứt mạng)
rsync -avzP /Users/$(whoami)/hasaprint-dump/hasaprint-dump.tar.gz namdfang@<VPS_IP>:/tmp/
```

#### 6.3 — Trên VPS: Restore vào MongoDB container

```bash
# SSH vào VPS
ssh namdfang@<VPS_IP>

# Cleanup nếu có file/folder cũ từ lần thử trước
cd /tmp
rm -rf hasaprint hasaprint hasaprint-dump.tar.gz

# Giải nén
tar -xzf hasaprint-dump.tar.gz
ls hasaprint/   # phải thấy: transactions.bson, orders.bson, users.bson, ...

# Copy dump vào trong container Mongo
docker cp /tmp/hasaprint hasaprint-mongodb:/tmp/hasaprint-dump

# Restore
docker exec -it hasaprint-mongodb mongorestore \
  --db=hasaprint \
  --drop \
  /tmp/hasaprint-dump
```

Giải thích flags:

- `--db=hasaprint` — restore vào đúng database name (khớp với `DB_URI` trong `.env.production`)
- `--drop` — drop collections cũ trước khi restore (tránh duplicate khi restore lại lần 2)

Nếu `.env.production` connect tới DB tên khác, sửa `--db=<dbname>` cho đúng.

#### 6.4 — Verify data đã import

```bash
docker exec -it hasaprint-mongodb mongosh

# Trong mongosh:
use hasaprint
show collections
db.users.countDocuments()
db.orders.countDocuments()
exit
```

#### 6.5 — Cleanup

```bash
# Xóa file dump tạm trên VPS
rm -rf /tmp/hasaprint /tmp/hasaprint-dump.tar.gz
docker exec hasaprint-mongodb rm -rf /tmp/hasaprint-dump

# Xóa file dump trên Mac (nếu không cần backup)
rm -rf /Users/$(whoami)/hasaprint-dump
```

#### 6.6 — Chiều ngược lại: Restore từ VPS về Mongo local (Mac)

DB prod và local cùng tên `hasaprint` → không cần `--nsFrom/--nsTo`.

```bash
# 1. Trên VPS: dump trong container (đọc DB_URI từ .env.production)
ssh namdfang@<VPS_IP>
DB_URI=$(grep '^DB_URI=' /var/www/hasaprint/apps/api/.env.production | cut -d= -f2- | tr -d '"'"'")
docker exec hasaprint-mongodb mongodump --uri="$DB_URI" \
  --archive=/tmp/hasaprint-$(date +%Y%m%d).archive --gzip
docker cp hasaprint-mongodb:/tmp/hasaprint-$(date +%Y%m%d).archive /tmp/
exit
# (Host có sẵn mongodb-database-tools thì chạy thẳng mongodump --uri, bỏ docker exec/cp)

# 2. Trên Mac: kéo về + restore — ⚠️ --drop xoá data local hiện tại
scp namdfang@<VPS_IP>:/tmp/hasaprint-YYYYMMDD.archive ./
mongorestore --uri="mongodb://localhost:27017/?directConnection=true" \
  --archive=./hasaprint-YYYYMMDD.archive --gzip --drop

# 3. Verify
mongosh hasaprint --eval "db.orders.countDocuments(); db.users.countDocuments()"

# 4. Cleanup trên VPS
ssh namdfang@<VPS_IP> "rm -f /tmp/hasaprint-*.archive && docker exec hasaprint-mongodb sh -c 'rm -f /tmp/hasaprint-*.archive'"
```

Muốn restore sang DB local tên khác (giữ nguyên DB local hiện tại): thêm `--nsFrom='hasaprint.*' --nsTo='<tên-mới>.*'` và bỏ/giữ `--drop` tuỳ ý. Cũng có thể dùng luôn file cron backup hằng đêm `/data/db/backup-YYYYMMDD.archive` trong container (không nén — restore bỏ `--gzip`).

> **Lưu ý quan trọng:**
>
> - Sau khi restore data từ local, **KHÔNG chạy `pnpm seed` nữa** — seed chỉ dùng khi setup mới hoàn toàn (sẽ tạo duplicate roles/permissions).
> - Nếu data local có reference tới user IDs, role IDs, các config IDs → các IDs này sẽ giữ nguyên sau restore.
> - JWT keys, env vars, S3 buckets... vẫn cần config riêng cho production (không liên quan đến data DB).

---

## 5. Setup Backend (API)

### Step 1: Tạo thư mục logs + data

```bash
mkdir -p /var/www/hasaprint/Hasaprint/apps/api/logs
mkdir -p /var/www/hasaprint/Hasaprint/apps/api/tmp
```

### Step 2: Tạo file env production

Repo đã có template production đầy đủ: `apps/api/.env.production.example` (các mục bắt buộc đổi được đánh dấu `[CHANGE]`).

```bash
cd /var/www/hasaprint/Hasaprint/apps/api
cp .env.production.example .env.production
nano .env.production
```

**Các nhóm biến `[CHANGE]` phải điền:**

| Nhóm              | Biến                                                                                                                            | Ghi chú                                                                                                                                    |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Domain/CORS       | `WEB_URL`, `DOMAIN_NAME`, `ALLOWED_ORIGINS`                                                                                     | `ALLOWED_ORIGINS` là danh sách origin cách nhau dấu phẩy — CORS đọc từ đây, thiếu là FE bị block                                           |
| JWT               | `JWT_PRIVATE_KEY`, `JWT_PUBLIC_KEY`                                                                                             | Generate key MỚI (Step 3)                                                                                                                  |
| Infra passwords   | `REDIS_PASSWORD`, `RABBITMQ_URI`                                                                                                | Phải khớp `apps/api/docker/.env`. Tên biến đúng là `RABBITMQ_URI` (file dev example cũ ghi `RabbitMQ_URI` là sai)                          |
| Host infra        | `REDIS_HOST=127.0.0.1`, `DB_URI=mongodb://127.0.0.1:27017/...`, `RABBITMQ_URI=amqp://...@127.0.0.1:5672`                      | KHÔNG dùng `localhost`: Node 18+ phân giải `localhost` ra IPv6 `::1`, còn container redis/mongo/rabbitmq chỉ bind `127.0.0.1` → `ECONNREFUSED ::1:<port>` (redis lỗi = API crash loop) |
| SMTP port (DigitalOcean) | `SMTP_PORT=2465` (Resend)                                                                                               | Droplet DigitalOcean chặn outbound 25/465/587 → `Connection timeout`. Resend có cổng thay thế 2465 (SSL) / 2587 (STARTTLS) |
| **Cloudflare R2** | `AWS_S3_ACCESS_KEY_ID`, `AWS_S3_SECRET_ACCESS_KEY`, `AWS_S3_ENDPOINT`, `AWS_S3_IMAGES_BUCKET_NAME`, `AWS_S3_BUCKET_REGION=auto` | RABBITMQ_URIEndpoint: `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`. Kèm `CDN_URL`, `DOWNLOAD_IMAGE_STORAGE_URL` = public URL của bucket |
| **Telegram**      | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHANNEL_ID`, `TELEGRAM_NOTIFICATION_CHANNEL_ID`, `TELEGRAM_SCAN_NOTIFICATION_CHANNEL_ID`        | Nên dùng bot/channel riêng cho prod để không lẫn noti dev                                                                                  |
| SMTP              | `SMTP_HOST/PORT/USER/USERNAME/PASSWORD/FROM`                                                                                    | Code đọc cả `SMTP_USER` lẫn `SMTP_USERNAME` — điền cả 2                                                                                    |
| Providers         | `FLASHSHIP_*`, `GEARMENT_*`, `PRINTIFY_*`...                                                                                    | Copy giá trị thật từ `.env.development`                                                                                                    |
| Partner API       | `API_KEY_MASTER_KEY`                                                                                                            | `openssl rand -base64 32`                                                                                                                  |

> ⚠️ **Gotcha `apps/api/.env`:** `start.js`/`ecosystem.config.cjs` load `.env` TRƯỚC rồi mới load `.env.${NODE_ENV}` (dotenv không override biến đã có). File `apps/api/.env` trong repo đang là `NODE_ENV=development` → trên VPS phải sửa thành `NODE_ENV=production` (hoặc luôn chạy PM2 với `NODE_ENV=production` prefix như hướng dẫn).

### Step 3: Generate JWT RSA keys (production riêng)

```bash
# Tạo private key
openssl genrsa -out jwt-private.pem 4096

# Extract public key
openssl rsa -in jwt-private.pem -pubout -out jwt-public.pem

# Convert thành single-line escaped \n cho .env
awk 'NF {sub(/\r/, ""); printf "%s\\n",$0;}' jwt-private.pem
awk 'NF {sub(/\r/, ""); printf "%s\\n",$0;}' jwt-public.pem

# Copy 2 chuỗi này vào JWT_PRIVATE_KEY và JWT_PUBLIC_KEY trong .env.production
# Sau đó xóa file pem
rm jwt-private.pem jwt-public.pem
```

### Step 4: Install dependencies + build

```bash
cd /var/www/hasaprint
pnpm install --frozen-lockfile

# Build API (cần cả packages/core và packages/shared được build trước)
pnpm build:api
```

> Build sẽ tạo `apps/api/dist-prod/` chứa compiled JS — `start.js` sẽ load từ đây.

### Step 5: Đưa data vào database

> ⚠️ `pnpm seed` **KHÔNG tạo roles/permissions/users** — `seed-runner.ts` hiện chỉ chạy `refreshOrderStatus()` (đồng bộ status đơn có sẵn), chạy trên DB trống là vô nghĩa. Không có cơ chế seed initial data trong code.

Cách duy nhất để có roles/permissions/users trên VPS: **restore data từ MongoDB local** theo Section 4 Step 6 (mongodump trên Mac → scp → mongorestore vào container).

`pnpm seed` (đã chuyển sang `ts-node --transpile-only` để không chết vì type errors tồn đọng) chỉ dùng SAU khi đã restore data, khi cần refresh order status.

### Step 6: Start API qua PM2

```bash
cd /var/www/hasaprint/apps/api
NODE_ENV=production pm2 start ecosystem.config.cjs

# Verify
pm2 status
pm2 logs hasaprint-api --lines 50

# Save PM2 process list (để auto restart khi reboot)
pm2 save
```

---

## 6. Setup Frontend (Web)

### Step 1: Cấu hình env production

Repo đã có template: `apps/web/.env.production.example`.

```bash
cd /var/www/hasaprint/apps/web
cp .env.production.example .env.production
nano .env.production
```

```env
VITE_API_URL=https://api.hasaprint.com/api
```

> ⚠️ `VITE_API_URL` phải **kết thúc bằng `/api`** — API có global prefix `api/v1`, FE tự nối `/v1/...` vào sau.
>
> `VITE_PROD=true` chỉ bật nếu serve web dưới sub-path `/app` (basename `/app`). Serve ở root domain thì KHÔNG set.
>
> Vite ưu tiên `.env.production` hơn `.env` khi build — file `apps/web/.env` local (đang trỏ localhost) không ảnh hưởng nếu `.env.production` tồn tại trên VPS.

### Step 2: Build web

```bash
cd /var/www/hasaprint
pnpm build:web
```

Output: `apps/web/dist-prod/` (hoặc `apps/web/dist/`).

### Step 3: Copy build ra thư mục Nginx serve

```bash
sudo mkdir -p /var/www/hasaprint-web
sudo cp -r /var/www/hasaprint/apps/web/dist-prod/* /var/www/hasaprint-web/
sudo chown -R www-data:www-data /var/www/hasaprint-web
```

---

## 7. Setup Nginx (reverse proxy + static serve)

### Step 1: API config

```bash
sudo nano /etc/nginx/sites-available/hasaprint-api
```

```nginx
server {
    listen 80;
    server_name api.hasaprint.com;

    client_max_body_size 40M;

    location / {
        proxy_pass http://127.0.0.1:3007;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        proxy_read_timeout 300s;
    }
}
```

### Step 2: Web config

```bash
sudo nano /etc/nginx/sites-available/hasaprint-web
```

```nginx
server {
    listen 80;
    server_name hasaprint.com;

    root /var/www/hasaprint-web;
    index index.html;

    # SPA routing — fallback to index.html
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Cache static assets
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml application/xml+rss text/javascript;
}
```

### Step 3: Enable + test + reload

```bash
sudo ln -s /etc/nginx/sites-available/hasaprint-api /etc/nginx/sites-enabled/
sudo ln -s /etc/nginx/sites-available/hasaprint-web /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

### Step 4: SSL với Let's Encrypt

> Trỏ DNS A record `api.your-domain.com` và `app.your-domain.com` về IP VPS **trước** khi chạy lệnh dưới.

```bash
sudo certbot --nginx -d api.hasaprint.com -d hasaprint.com
# Chọn redirect HTTP → HTTPS (option 2)
```

Certbot sẽ tự sửa file Nginx và setup auto-renewal cron.

---

## 8. Verify deployment

```bash
# API health check
curl https://api.your-domain.com/v1/health  # hoặc endpoint phù hợp

# Web — mở browser
https://app.your-domain.com

# PM2 status
pm2 status
pm2 logs hasaprint-api

# Docker services
docker ps

# Nginx status
sudo systemctl status nginx
```

---

## 9. Deployment workflow (lần thứ 2 trở đi)

Script `deploy.sh` **đã có sẵn ở repo root** (committed, executable): pull → install → build API + Web → PM2 `startOrReload` zero-downtime → copy web static → health check (tự đọc `PORT` từ `.env.production`, chấp nhận mọi HTTP response vì API chưa có endpoint `/health`).

```bash
cd /var/www/hasaprint
./deploy.sh
```

> `deploy.sh` dùng `git reset --hard origin/main` — mọi thay đổi local trên VPS sẽ bị ghi đè (env files không ảnh hưởng vì được gitignore). Cần `sudo` NOPASSWD cho `cp`/`chown` nếu chạy qua CI (xem Section 14.5).

### 9.1 — Chống tràn RAM khi deploy

Build API + Web chạy ngay trên VPS trong lúc Mongo/Redis/RabbitMQ/API vẫn phục vụ — Node mặc định cho heap phình ~4GB nên Vite build từng gây OOM đơ cả server. `deploy.sh` đã có sẵn 3 lớp chống:

- **`NODE_OPTIONS=--max-old-space-size` cho CẢ bước `pnpm install` và mọi bước build** (mặc định 1024MB — hạ từ 1536MB vì VPS thực tế chỉ ~2.9GB RAM, free ~1.3GB lúc idle theo `free -h`; đổi qua env `BUILD_HEAP_MB`): thiếu RAM → build FAIL với "heap out of memory" (deploy dừng, server sống) thay vì OOM kéo sập máy. Build hay fail vì cap thấp → tăng: `BUILD_HEAP_MB=2048 ./deploy.sh`. Install cũng cap vì postinstall của 1 số package (sharp, canvas...) rebuild native addon qua node-gyp, có thể spike RAM không kém bước build.
- **`nice -n 15`** cho install + build: nhường CPU cho API đang chạy, web/app không bị đơ trong lúc deploy.
- **`turbo --concurrency=1`**: build tuần tự từng package (shared → app), không song song ngốn RAM gấp đôi.
- **Skip `pnpm install` nếu `pnpm-lock.yaml` không đổi** từ lần deploy trước (hash lưu ở `.deploy-lockfile-hash`, gitignore, không bị `git reset --hard` xoá) — đa số lần deploy chỉ đổi code app, không thêm lib mới, nên bỏ hẳn được bước install tốn RAM/CPU nhất (native addon rebuild). `node_modules` thiếu thì vẫn install dù hash khớp.

**Tối ưu tốc độ (không tăng RAM — giữ `--concurrency=1`):**

- Build API + Web **gộp thành 1 lệnh turbo duy nhất**: `pnpm turbo run build --filter=./apps/api --filter=./apps/web --concurrency=1` (thay cho chạy riêng `pnpm build:api` rồi `pnpm build:web` — trước đây mỗi lệnh tự khởi động 1 turbo graph riêng, tính hash + check cache `packages/shared`/`packages/core` 2 lần).
- `apps/web/vite.config.js` dùng `@vitejs/plugin-react-swc` (SWC) thay cho `@vitejs/plugin-react` (Babel) — transform JSX/TS nhanh hơn đáng kể với ~450 file trong `src/`, không đổi output/behavior.
- Turbo cache local (`.turbo/cache`, gitignore, không bị `git reset --hard` xoá) tự động cache đúng theo nội dung file: package nào không đổi giữa 2 lần deploy (thường là `packages/shared`, `packages/core`) sẽ cache HIT, apply lại output ngay không build lại. `apps/api`/`apps/web` hầu như luôn cache MISS vì code đổi mỗi lần deploy — đây là cache đang hoạt động đúng, không phải lỗi.
- **Nếu VPS có nhiều RAM hơn** (kiểm tra `free -h` lúc idle, cần dư tối thiểu ~1.5-2GB để build API + Web song song an toàn): có thể thử nâng `--concurrency=2` để turbo build API và Web song song (2 task này độc lập, chỉ cùng phụ thuộc `shared`/`core`) — rủi ro OOM nếu RAM còn ít, nên test tay trước khi đưa vào `deploy.sh`.

**Bắt buộc thêm 1 lần trên VPS — bật swap** (nếu `free -h` thấy Swap = 0): swap là lưới đỡ cuối, hết RAM thì chậm lại chứ không chết:

```bash
sudo fallocate -l 4G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
# Chỉ dùng swap khi thật sự cần (không làm chậm app bình thường)
echo 'vm.swappiness=10' | sudo tee /etc/sysctl.d/99-swappiness.conf && sudo sysctl -p /etc/sysctl.d/99-swappiness.conf
```

Tuỳ chọn cứng hơn — cap cứng TOÀN BỘ tiến trình deploy bằng cgroup (kernel kill riêng deploy khi vượt, không đụng service khác):

```bash
sudo systemd-run --scope -p MemoryMax=2G -p MemorySwapMax=2G --uid=$(id -u) ./deploy.sh
```

Giải pháp triệt để nếu VPS vẫn đuối: chuyển sang **build trên GitHub Actions rồi rsync artifact** (Section 14.1 Approach B) — VPS không phải build gì.

---

## 10. Backup strategy

### MongoDB → Cloudflare R2 (+ Google Drive)

Dùng script `apps/api/scripts/backup_mongo.sh`: mongodump trong container → upload lên R2 (bucket private riêng) và Google Drive (tuỳ chọn, để trống `GDRIVE_REMOTE=""` nếu bỏ) → tự xoá bản cũ (local 7 ngày, R2 30 ngày — chỉnh trong CONFIG đầu script).

Setup 1 lần trên VPS:

```bash
# 1. Cài rclone (nếu chưa có — check: rclone version)
curl https://rclone.org/install.sh | sudo bash

# 2. Tạo bucket PRIVATE riêng cho backup trên Cloudflare Dashboard:
#    R2 → Create bucket → tên: hasaprint-db-backup (KHÔNG gắn public domain,
#    KHÔNG dùng chung bucket ảnh public "hasaprint")

# 3. Lấy credentials R2 — dùng lại của app (đã có trên VPS):
grep -E 'AWS_S3_(ACCESS_KEY_ID|SECRET_ACCESS_KEY|ENDPOINT)' ~/HasaPrint/apps/api/.env.production
#    Nếu token này bị AccessDenied với bucket mới → tạo token mới:
#    R2 → Manage R2 API Tokens → Create → Object Read & Write → chọn bucket hasaprint-db-backup

# 4. Tạo rclone remote tên "r2" (điền 3 giá trị vừa lấy):
rclone config create r2 s3 provider=Cloudflare \
  access_key_id=<ACCESS_KEY_ID> secret_access_key=<SECRET> \
  endpoint=<ENDPOINT dạng https://xxx.r2.cloudflarestorage.com> acl=private

# 5. Test remote:
rclone lsd r2:                                   # phải thấy hasaprint-db-backup
echo test | rclone rcat r2:hasaprint-db-backup/mongo/_test.txt
rclone ls r2:hasaprint-db-backup/mongo          # thấy _test.txt
rclone delete r2:hasaprint-db-backup/mongo/_test.txt

# 6. Chạy thử script + xem file lên R2:
bash ~/HasaPrint/apps/api/scripts/backup_mongo.sh
rclone ls r2:hasaprint-db-backup/mongo

# 7. Cron 2h sáng hàng ngày (crontab -e):
0 2 * * * /home/namdfang/HasaPrint/apps/api/scripts/backup_mongo.sh >> /home/namdfang/db_backups/backup.log 2>&1
```

Restore từ R2:

```bash
rclone ls r2:hasaprint-db-backup/mongo                          # chọn bản cần restore
rclone copy r2:hasaprint-db-backup/mongo/<file>.archive.gz /tmp/
docker exec -i hasaprint-mongodb mongorestore --archive --gzip --drop < /tmp/<file>.archive.gz
```

### Env files

```bash
# Backup tất cả .env files vào nơi an toàn (private repo, S3...)
tar -czf hasaprint-env-$(date +%Y%m%d).tar.gz \
  /var/www/hasaprint/apps/api/.env.production \
  /var/www/hasaprint/apps/web/.env.production \
  /var/www/hasaprint/apps/api/docker/.env
```

### Volumes Docker

Backup `/var/lib/hasaprint/` định kỳ.

---

## 11. Monitoring & Logs

### Logs

```bash
# API logs (PM2)
pm2 logs hasaprint-api

# API logs (Winston file)
tail -f /var/www/hasaprint/apps/api/logs/*.log

# Nginx
sudo tail -f /var/log/nginx/access.log
sudo tail -f /var/log/nginx/error.log

# Docker services
docker logs -f hasaprint-mongodb
docker logs -f rabbitmq
docker logs -f redis
```

### PM2 monitoring

```bash
pm2 monit         # Real-time CPU/memory
pm2 status        # Process list
pm2 info hasaprint-api
```

### Optional: Elasticsearch + Kibana

Nếu cần dashboard logs đẹp hơn, chạy thêm ELK stack:

```bash
cd /var/www/hasaprint/apps/api/docker
docker compose -f docker-compose-elk.yml up -d
```

Truy cập Kibana ở `http://localhost:5601` (cần ssh tunnel hoặc Nginx proxy có auth).

---

## 12. Checklist tổng kết

**Pre-deploy:**

- [ ] VPS đã có Ubuntu 22.04, 4GB+ RAM
- [ ] DNS A records đã trỏ về IP VPS
- [ ] Có git repo (private) chứa code
- [ ] Có Telegram bot token + chat ID
- [ ] Có S3/Backblaze credentials
- [ ] Có SMTP credentials cho email
- [ ] Có Provider API keys (Printify, Gearment...)

**Setup VPS:**

- [ ] Update system, tạo user deploy
- [ ] Cài Node.js 18 + pnpm 8.6.10 + PM2
- [ ] Cài Docker + Docker Compose
- [ ] Cài Nginx + Certbot
- [ ] Setup UFW firewall

**Database & Infra:**

- [ ] Clone repo
- [ ] Tạo `.env` cho docker-compose
- [ ] Sửa docker-compose bind localhost only
- [ ] `docker compose up -d`
- [ ] Init MongoDB replica set (`rs.initiate()`)

**Backend:**

- [ ] Tạo `.env.production` (full env vars)
- [ ] Generate JWT RSA keys mới
- [ ] `pnpm install` + `pnpm build:api`
- [ ] Restore data từ MongoDB local (Section 4 Step 6) — KHÔNG dùng `pnpm seed` cho DB trống
- [ ] `pm2 start ecosystem.config.cjs`
- [ ] `pm2 save`

**Frontend:**

- [ ] Tạo `.env.production` (`VITE_API_URL`)
- [ ] `pnpm build:web`
- [ ] Copy `dist-prod` ra `/var/www/hasaprint-web`

**Nginx + SSL:**

- [ ] Tạo Nginx config cho api + web
- [ ] `nginx -t` + reload
- [ ] `certbot --nginx` cho cả 2 domain

**Verify:**

- [ ] API endpoint trả 200
- [ ] Web load được, login OK
- [ ] PM2 logs không có error
- [ ] Docker services healthy

**Post-deploy:**

- [ ] Tạo `deploy.sh` script
- [ ] Setup MongoDB backup cron
- [ ] Backup env files

---

## 13. Troubleshooting thường gặp

| Vấn đề                                                      | Nguyên nhân                                                                                                                                   | Giải pháp                                                                              |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `Transaction numbers are only allowed on a replica set`     | MongoDB chưa init replica set                                                                                                                 | Chạy `rs.initiate()` trong mongosh                                                     |
| `ECONNREFUSED 127.0.0.1:6379`                               | Redis container chưa chạy hoặc sai password                                                                                                   | `docker ps`, check `.env` REDIS_PASSWORD                                               |
| API start nhưng 502 từ Nginx                                | PM2 chưa chạy hoặc bind sai port                                                                                                              | `pm2 logs`, check `PORT` trong env                                                     |
| `Cannot find module './dist-prod/main.js'`                  | Build chưa chạy hoặc build lỗi                                                                                                                | `pnpm build:api` lại                                                                   |
| Web hiện trang trắng                                        | Vite base path sai hoặc routing fallback                                                                                                      | Check `VITE_PROD`, Nginx `try_files`                                                   |
| `JWT must be provided`                                      | JWT keys env bị format sai (`\n` literal)                                                                                                     | Verify key có đúng format multiline                                                    |
| Telegram notification 404                                   | Bot token hoặc chat ID sai/duplicate trong .env                                                                                               | Check không có duplicate env keys                                                      |
| MongoDB OOM                                                 | RAM thấp + Elasticsearch cũng chạy                                                                                                            | Tắt ELK hoặc upgrade RAM                                                               |
| `Port already in use`                                       | Service cũ chưa stop                                                                                                                          | `lsof -i :3007`, kill process                                                          |
| FE gọi API về chính domain FE                               | Thiếu `apps/web/.env.production` (`VITE_API_URL`) — biến `VITE_*` nướng vào bundle lúc build                                                  | Tạo file → build lại web → copy lại dist-prod                                          |
| Sửa `.env.production` xong build lại nhưng bundle không đổi | Turbo cache cũ không tính env vào cache key (đã fix `turbo.json`: `globalDependencies ["**/.env", "**/.env.*"]`, outputs thêm `dist-prod/**`) | `pnpm build:web --force`; verify: `grep -rl "<api-domain>" apps/web/dist-prod/assets/` |

---

## 14. CI/CD với GitHub Actions

> **Trạng thái hiện tại:** Repo **CHƯA có** thư mục `.github/workflows/`. Cần tạo mới. Tuy nhiên, file `deploy.sh` ở Section 9 đã được thiết kế CI/CD-ready (idempotent, atomic) → có thể tích hợp ngay.

### 14.1 — Chiến lược CI/CD

Có 2 approach:

| Approach                                                                                      | Ưu                                                               | Nhược                                                               |
| --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------- |
| **A. SSH deploy (khuyến nghị)** — GitHub Action SSH vào VPS, chạy `git pull` + build + reload | Đơn giản, tận dụng `deploy.sh` đã có, không cần upload artifacts | VPS phải build (tốn RAM/CPU)                                        |
| **B. Build trên GitHub, upload artifact** — Build trên runner, upload qua rsync/scp           | VPS không cần build, ít tải hơn                                  | Phải upload `node_modules` hoặc rebuild cho đúng arch, phức tạp hơn |

→ Khuyến nghị **Approach A** vì project hiện đã có `deploy.sh` chạy được trên VPS.

### 14.2 — Chuẩn bị SSH deploy key

#### Bước 1: Trên MacBook, tạo SSH key dành riêng cho CI

```bash
ssh-keygen -t ed25519 -C "github-actions-deploy" -f ~/.ssh/hasaprint_deploy
# KHÔNG đặt passphrase (CI không nhập được)
```

Sẽ tạo 2 file:

- `~/.ssh/hasaprint_deploy` (private key — sẽ add vào GitHub Secret)
- `~/.ssh/hasaprint_deploy.pub` (public key — sẽ add vào VPS)

#### Bước 2: Trên VPS, thêm public key vào authorized_keys

```bash
# Trên Mac, copy nội dung public key
cat ~/.ssh/hasaprint_deploy.pub

# SSH vào VPS với user deploy
ssh deploy@<VPS_IP>
mkdir -p ~/.ssh && chmod 700 ~/.ssh
nano ~/.ssh/authorized_keys
# Paste nội dung public key vào dòng mới, save
chmod 600 ~/.ssh/authorized_keys
```

Test login bằng key mới (không cần password):

```bash
ssh -i ~/.ssh/hasaprint_deploy deploy@<VPS_IP>
```

#### Bước 3: Add private key vào GitHub Secrets

Vào GitHub repo → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**, thêm các secret sau:

| Secret Name   | Value                                                                                  |
| ------------- | -------------------------------------------------------------------------------------- |
| `VPS_HOST`    | IP hoặc domain của VPS (vd: `123.45.67.89`)                                            |
| `VPS_USER`    | `deploy`                                                                               |
| `VPS_SSH_KEY` | Toàn bộ nội dung file `~/.ssh/hasaprint_deploy` (cả `-----BEGIN...` và `-----END...`) |
| `VPS_PORT`    | `22` (hoặc port SSH custom)                                                            |

### 14.3 — Tạo GitHub Actions workflow

Tạo file `.github/workflows/deploy.yml`:

```yaml
name: Deploy to VPS

on:
  push:
    branches:
      - main
  workflow_dispatch: # cho phép trigger thủ công từ UI

concurrency:
  group: deploy-production
  cancel-in-progress: false # KHÔNG cancel deploy đang chạy giữa chừng

jobs:
  deploy:
    name: Deploy to Ubuntu VPS
    runs-on: ubuntu-latest
    timeout-minutes: 30

    steps:
      - name: Deploy via SSH
        uses: appleboy/ssh-action@v1.0.3
        with:
          host: ${{ secrets.VPS_HOST }}
          username: ${{ secrets.VPS_USER }}
          key: ${{ secrets.VPS_SSH_KEY }}
          port: ${{ secrets.VPS_PORT }}
          command_timeout: 25m
          script: |
            set -e
            cd /var/www/hasaprint
            ./deploy.sh
```

### 14.4 — Workflow nâng cao (optional): build-types check + deploy

Nếu muốn chạy lint + type-check trước khi deploy (fail-fast):

```yaml
name: CI/CD

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  ci:
    name: Lint & Type Check
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: pnpm/action-setup@v3
        with:
          version: 8.6.10

      - uses: actions/setup-node@v4
        with:
          node-version: 18
          cache: 'pnpm'

      - name: Install
        run: pnpm install --frozen-lockfile

      - name: Lint
        run: pnpm lint

      - name: Type check
        run: pnpm build-types

  deploy:
    name: Deploy to VPS
    needs: ci
    if: github.event_name == 'push' && github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - name: SSH deploy
        uses: appleboy/ssh-action@v1.0.3
        with:
          host: ${{ secrets.VPS_HOST }}
          username: ${{ secrets.VPS_USER }}
          key: ${{ secrets.VPS_SSH_KEY }}
          port: ${{ secrets.VPS_PORT }}
          command_timeout: 25m
          script: |
            set -e
            cd /var/www/hasaprint
            ./deploy.sh
```

### 14.5 — Cải tiến `deploy.sh` cho CI/CD

File `deploy.sh` hiện tại (Section 9) có vài điểm cần cải thiện cho CI/CD:

1. **`sudo` không có TTY** — khi chạy qua SSH non-interactive, `sudo cp` sẽ fail nếu chưa cấu hình NOPASSWD.
2. **Không có rollback** nếu build fail.
3. **Không có health check** sau khi reload PM2.

Phiên bản cải tiến:

```bash
#!/bin/bash
set -euo pipefail

REPO_DIR="/var/www/hasaprint"
WEB_DEST="/var/www/hasaprint-web"
API_HEALTH_URL="http://127.0.0.1:3007/v1/health"  # sửa endpoint phù hợp

cd "$REPO_DIR"

echo "→ [1/6] Pulling latest code..."
git fetch origin main
git reset --hard origin/main

echo "→ [2/6] Installing deps..."
pnpm install --frozen-lockfile

echo "→ [3/6] Building API..."
pnpm build:api

echo "→ [4/6] Building Web..."
pnpm build:web

echo "→ [5/6] Reloading API (PM2 zero-downtime)..."
cd "$REPO_DIR/apps/api"
NODE_ENV=production pm2 reload ecosystem.config.cjs --update-env

echo "→ [6/6] Deploying Web static files..."
sudo cp -rT "$REPO_DIR/apps/web/dist-prod/" "$WEB_DEST/"
sudo chown -R www-data:www-data "$WEB_DEST"

echo "→ Health check..."
sleep 3
if curl -fsS "$API_HEALTH_URL" > /dev/null; then
  echo "✅ Deploy complete — API is healthy"
else
  echo "❌ API health check FAILED"
  pm2 logs hasaprint-api --lines 30 --nostream
  exit 1
fi
```

#### Cấu hình NOPASSWD sudo cho user deploy (cần thiết cho CI)

```bash
sudo visudo -f /etc/sudoers.d/deploy
```

Thêm dòng:

```
deploy ALL=(ALL) NOPASSWD: /bin/cp, /bin/chown, /bin/mkdir, /bin/rm
```

Như vậy user `deploy` chạy được `sudo cp`, `sudo chown` mà không cần nhập password.

### 14.6 — Lưu ý bảo mật CI/CD

- **KHÔNG** commit file `.env.production` lên repo. Env file phải được tạo thủ công 1 lần trên VPS.
- **KHÔNG** commit `JWT_PRIVATE_KEY`, secrets vào GitHub Actions logs (dùng `secrets.*`).
- Bật **Required reviewers** trên branch `main` để PR phải approve trước khi merge → trigger deploy.
- Có thể thêm step **gửi notification Telegram** khi deploy thành công/thất bại (có sẵn bot token).

### 14.7 — Trạng thái áp dụng cho file plan hiện tại

| Thành phần                     | Hiện tại                                                                         | Cần làm                                                              |
| ------------------------------ | -------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `.github/workflows/deploy.yml` | ❌ Chưa có                                                                       | **Tạo mới** theo Section 14.3                                        |
| `deploy.sh`                    | ✅ Đã committed ở repo root (health check, PM2 startOrReload, set -euo pipefail) | Chỉ cần cấu hình NOPASSWD sudo (Section 14.5)                        |
| SSH deploy key                 | ❌ Chưa setup                                                                    | Tạo + add vào GitHub Secrets (Section 14.2)                          |
| NOPASSWD sudo                  | ❌ Chưa cấu hình                                                                 | Setup `/etc/sudoers.d/deploy` (Section 14.5)                         |
| GitHub Secrets                 | ❌ Chưa có                                                                       | Add `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY`, `VPS_PORT`                |
| Health endpoint                | ⚠️ Cần verify                                                                    | Check API có endpoint `/health` không, sửa `API_HEALTH_URL` cho đúng |

→ **Kết luận:** Plan hiện tại đã sẵn sàng cho deploy thủ công nhưng **chưa có CI/CD**. Để bật CI/CD chỉ cần làm thêm 5 việc trong bảng trên. Hạ tầng (PM2 reload zero-downtime, build script, env management) đã đầy đủ — không cần refactor lớn.

---

## 15. Tài liệu liên quan

- [Infrastructure](../Architecture/Infrastructure.md) — Docker, PM2, env vars chi tiết
- [Event_Driven](../Architecture/Event_Driven.md) — RabbitMQ + BullMQ setup
- [Auth_System](../Architecture/Auth_System.md) — JWT keys, Redis sessions
- [System_Overview](../Foundation/System_Overview.md) — Tech stack overview

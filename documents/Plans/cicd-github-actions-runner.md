# CI/CD Plan — Self-Hosted GitHub Actions Runner

> **Mục tiêu:** Setup pipeline CI/CD hoàn chỉnh để mỗi lần `push` lên `main` là tự động build + deploy lên VPS Ubuntu, dùng **GitHub Actions self-hosted runner** chạy trực tiếp trên VPS.
>
> **Tham chiếu:** Plan này bổ sung cho [deployment-ubuntu-vps.md](./deployment-ubuntu-vps.md). Hoàn thành Section 1–8 của plan đó **trước**, sau đó áp dụng plan này thay cho Section 9 (manual deploy script).

---

## 1. Tại sao dùng Self-Hosted Runner?

| Tiêu chí | Self-hosted runner (chạy trên VPS) | GitHub-hosted + SSH deploy |
|---|---|---|
| Truy cập DB/Redis local | ✅ Trực tiếp (không cần expose port) | ❌ Phải tunnel hoặc deploy script |
| Tốc độ build | ✅ Cache `node_modules` giữa các run | ❌ Mỗi run cài lại deps |
| Băng thông | ✅ Không transfer artifact | ❌ Phải SSH/rsync |
| Bảo mật secrets | ✅ Secrets không rời server | ⚠️ Phải pass qua GitHub Action env |
| Cost | ✅ Free (tận dụng VPS sẵn có) | ✅ Free 2000 min/tháng (private repo) |
| Khi runner down | ❌ Workflow stuck — cần monitor | ✅ Luôn available |
| Setup | ⚠️ Phức tạp hơn (cần install runner) | ✅ Đơn giản (chỉ SSH key) |

→ **Khuyến nghị:** Self-hosted runner cho dự án này vì đã có VPS riêng + cần truy cập Mongo/Redis local + muốn tận dụng cache.

---

## 2. Kiến trúc CI/CD

```
┌──────────────────────────────────────────────────────────────────┐
│                          GitHub                                    │
│                                                                    │
│  ┌──────────────┐         ┌──────────────────────┐              │
│  │  Push to     │────────▶│  GitHub Actions       │              │
│  │  main branch │         │  Workflow trigger     │              │
│  └──────────────┘         └──────────┬───────────┘              │
└─────────────────────────────────────┼────────────────────────────┘
                                       │
                          (long-poll over HTTPS)
                                       │
                                       ▼
┌──────────────────────────────────────────────────────────────────┐
│                          Ubuntu VPS                                │
│                                                                    │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  GitHub Actions Self-Hosted Runner (systemd service)       │  │
│  │  - Listens for jobs                                         │  │
│  │  - Workdir: /home/runner/_work/hasaprint/hasaprint/          │  │
│  └──────────────────────────┬───────────────────────────────┘  │
│                              │                                    │
│                              │ runs:                              │
│                              ▼                                    │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  Job: deploy-production                                    │  │
│  │  1. Checkout code                                          │  │
│  │  2. pnpm install (cached)                                  │  │
│  │  3. Lint + type check                                      │  │
│  │  4. Build API + Web                                        │  │
│  │  5. Sync artifacts → /var/www/hasaprint-{api,web}           │  │
│  │  6. PM2 reload (zero-downtime)                             │  │
│  │  7. Health check                                           │  │
│  │  8. Telegram notify success/failure                        │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                    │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  Production runtime (independent of runner)                │  │
│  │  - PM2: hasaprint-api (port 3007)                           │  │
│  │  - Nginx → /var/www/hasaprint-web/ (static)                 │  │
│  │  - Docker: MongoDB / Redis / RabbitMQ                      │  │
│  └──────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────┘
```

**Điểm quan trọng:**
- Runner và production code chạy ở **2 thư mục khác nhau**:
  - Runner workdir: `/home/runner/_work/hasaprint/hasaprint/` (build ở đây)
  - Production: `/var/www/hasaprint-api/` (chỉ chứa `dist-prod` + `node_modules` runtime) và `/var/www/hasaprint-web/` (static)
- Sau build, runner **rsync** artifact sang production folder → PM2 reload → tránh việc PM2 đang serve mà file bị thay đổi giữa chừng.
- Runner chạy bằng user riêng (`runner`) — KHÔNG dùng user `root` hay `deploy`.

---

## 3. Prerequisites

Trước khi bắt đầu, đảm bảo đã hoàn thành:

- [ ] VPS đã setup theo [deployment-ubuntu-vps.md](./deployment-ubuntu-vps.md) Section 1–8
- [ ] MongoDB replica set đã init + có data (Section 4)
- [ ] PM2 đã chạy `hasaprint-api` thủ công ít nhất 1 lần thành công
- [ ] Nginx + SSL đã hoạt động cho `api.your-domain.com` và `app.your-domain.com`
- [ ] Có quyền **admin** trên GitHub repo (cần để add runner + secrets)
- [ ] Có Telegram bot token (để gửi notification deploy)

---

## 4. Setup Self-Hosted Runner trên VPS

### Step 4.1 — Tạo user `runner` riêng biệt

KHÔNG dùng user `root` hay `deploy` chạy runner — bảo mật và phân quyền rõ ràng.

```bash
# SSH vào VPS với user có sudo
ssh deploy@<VPS_IP>

# Tạo user runner
sudo adduser --disabled-password --gecos "" runner

# Add vào group docker (để runner gọi docker commands nếu cần)
sudo usermod -aG docker runner

# Switch sang user runner
sudo su - runner
```

### Step 4.2 — Cài Node + pnpm cho user `runner`

User `runner` cần có Node 18 + pnpm 8.6.10 (giống VPS chính).

```bash
# Đang ở user runner
# Cài Node bằng nvm để không ảnh hưởng system
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash
source ~/.bashrc

nvm install 18
nvm alias default 18
node -v   # v18.x

# pnpm
npm install -g pnpm@8.6.10
pnpm -v   # 8.6.10
```

### Step 4.3 — Download & cấu hình runner

Vào GitHub repo → **Settings** → **Actions** → **Runners** → **New self-hosted runner** → chọn **Linux x64**.

GitHub sẽ generate ra 1 **token** (chỉ valid trong 1 giờ). Copy commands GitHub đưa và chạy trên VPS với user `runner`:

```bash
# Đang ở user runner
mkdir -p ~/actions-runner && cd ~/actions-runner

# Download (URL/version từ GitHub UI - copy đúng)
curl -o actions-runner-linux-x64-2.317.0.tar.gz -L \
  https://github.com/actions/runner/releases/download/v2.317.0/actions-runner-linux-x64-2.317.0.tar.gz

# Verify checksum (GitHub cung cấp)
tar xzf ./actions-runner-linux-x64-2.317.0.tar.gz

# Configure runner — TOKEN từ GitHub UI
./config.sh \
  --url https://github.com/<OWNER>/<REPO> \
  --token <RUNNER_TOKEN> \
  --name hasaprint-vps-runner \
  --labels self-hosted,linux,production \
  --work _work \
  --unattended
```

Giải thích flags:
- `--name hasaprint-vps-runner` — tên hiển thị trong GitHub UI
- `--labels self-hosted,linux,production` — labels để workflow chọn runner này (`runs-on: [self-hosted, production]`)
- `--unattended` — không hỏi tương tác

### Step 4.4 — Cài runner thành systemd service

Chạy với quyền sudo (cần thoát user `runner` ra hoặc dùng `sudo` từ user khác):

```bash
# Đang ở user runner, cd vào actions-runner dir
cd ~/actions-runner

# Cài service (script cần sudo)
sudo ./svc.sh install runner

# Start
sudo ./svc.sh start

# Status
sudo ./svc.sh status
```

Verify trên GitHub: **Settings** → **Actions** → **Runners** → runner phải hiện status **Idle** (xanh).

### Step 4.5 — Cài system dependencies cần cho build

Một số native modules (như `sharp`) cần system libraries:

```bash
sudo apt install -y \
  build-essential \
  python3 \
  libvips-dev
```

### Step 4.6 — Cấu hình NOPASSWD sudo cho runner

Runner cần `sudo` để:
- Copy artifacts vào `/var/www/hasaprint-*` (owned by `www-data`)
- Reload Nginx (nếu config thay đổi)
- Pm2 reload (nếu PM2 chạy bằng user khác — trong plan này PM2 sẽ chạy bằng user `runner`)

```bash
sudo visudo -f /etc/sudoers.d/runner
```

Nội dung:
```
runner ALL=(www-data) NOPASSWD: /usr/bin/rsync, /bin/cp, /bin/rm, /bin/mkdir, /bin/chown
runner ALL=(root) NOPASSWD: /bin/systemctl reload nginx
```

> **Bảo mật:** CHỈ cấp quyền NOPASSWD cho commands cụ thể. KHÔNG cấp `ALL` toàn bộ.

### Step 4.7 — Clone repo lần đầu (cho production runtime)

PM2 sẽ chạy code ở `/var/www/hasaprint-api/`. Tạo thư mục này và clone code vào (lần đầu):

```bash
sudo mkdir -p /var/www/hasaprint-api /var/www/hasaprint-web
sudo chown -R runner:runner /var/www/hasaprint-api /var/www/hasaprint-web

# Switch sang user runner
sudo su - runner

# Clone vào production folder (lần đầu — sau này CI sẽ rsync)
cd /var/www
git clone https://github.com/<OWNER>/<REPO>.git hasaprint-api
cd hasaprint-api
pnpm install --frozen-lockfile
pnpm build:api

# Tạo .env.production (xem deployment-ubuntu-vps.md Section 5)
cd apps/api
nano .env.production
# ... paste env vars ...

# Start PM2 lần đầu
NODE_ENV=production pm2 start ecosystem.config.cjs
pm2 save

# Setup PM2 startup cho user runner
pm2 startup systemd -u runner --hp /home/runner
# Copy command nó in ra và chạy với sudo
```

> **Quan trọng:** PM2 phải chạy bằng user `runner` (không phải `deploy`) để runner có thể `pm2 reload` không cần sudo.

---

## 5. GitHub Repository Setup

### Step 5.1 — Add repository secrets

Vào **Settings** → **Secrets and variables** → **Actions** → **New repository secret**:

| Secret Name | Value | Mục đích |
|---|---|---|
| `TELEGRAM_BOT_TOKEN` | Bot token | Notify deploy status |
| `TELEGRAM_DEPLOY_CHAT_ID` | Chat ID nhận noti deploy | Có thể là chat khác với prod noti |

> Các env vars production (DB_URI, JWT keys, S3 credentials...) **KHÔNG** lưu trong GitHub Secrets — đã ở `/var/www/hasaprint-api/apps/api/.env.production` trên VPS rồi.

### Step 5.2 — Branch protection cho `main`

**Settings** → **Branches** → **Add branch protection rule**:

- Branch name pattern: `main`
- ☑ Require a pull request before merging
- ☑ Require approvals (1+)
- ☑ Require status checks to pass before merging
  - Chọn check: `lint-and-typecheck` (sẽ tạo ở Step 6)
- ☑ Do not allow bypassing the above settings

→ Đảm bảo không ai push trực tiếp lên `main` khi chưa pass CI.

---

## 6. GitHub Actions Workflows

Tạo thư mục `.github/workflows/` ở root repo và 2 file dưới.

### Step 6.1 — File `.github/workflows/ci.yml` (chạy trên PR)

Workflow này chạy trên **GitHub-hosted runner** (free) cho PR — không cần self-hosted vì không deploy.

```yaml
name: CI

on:
  pull_request:
    branches: [main]
  push:
    branches: [main]  # cũng chạy lại trên main để có status

concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true

jobs:
  lint-and-typecheck:
    name: Lint & Type Check
    runs-on: ubuntu-latest
    timeout-minutes: 15

    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Setup pnpm
        uses: pnpm/action-setup@v3
        with:
          version: 8.6.10

      - name: Setup Node
        uses: actions/setup-node@v4
        with:
          node-version: 18
          cache: 'pnpm'

      - name: Install dependencies
        run: pnpm install --frozen-lockfile

      - name: Lint
        run: pnpm lint

      - name: Type check
        run: pnpm build-types
```

### Step 6.2 — File `.github/workflows/deploy.yml` (chạy trên self-hosted runner)

```yaml
name: Deploy to Production

on:
  push:
    branches: [main]
  workflow_dispatch:  # cho phép trigger thủ công

concurrency:
  group: deploy-production
  cancel-in-progress: false  # KHÔNG cancel deploy đang chạy

env:
  PRODUCTION_API_DIR: /var/www/hasaprint-api
  PRODUCTION_WEB_DIR: /var/www/hasaprint-web
  API_HEALTH_URL: http://127.0.0.1:3007/v1/health
  PM2_APP_NAME: hasaprint-api

jobs:
  deploy:
    name: Build & Deploy
    runs-on: [self-hosted, linux, production]
    timeout-minutes: 30

    steps:
      - name: Checkout code
        uses: actions/checkout@v4
        with:
          fetch-depth: 1

      - name: Setup pnpm
        run: |
          export PATH="$HOME/.nvm/versions/node/v18.20.4/bin:$PATH"
          which pnpm || npm install -g pnpm@8.6.10
          pnpm -v

      - name: Install dependencies
        run: |
          export PATH="$HOME/.nvm/versions/node/v18.20.4/bin:$PATH"
          pnpm install --frozen-lockfile

      - name: Build API
        run: |
          export PATH="$HOME/.nvm/versions/node/v18.20.4/bin:$PATH"
          pnpm build:api

      - name: Build Web
        run: |
          export PATH="$HOME/.nvm/versions/node/v18.20.4/bin:$PATH"
          pnpm build:web

      - name: Sync API artifacts to production
        run: |
          # Sync compiled JS + node_modules + start.js + ecosystem
          rsync -a --delete \
            apps/api/dist-prod/ ${PRODUCTION_API_DIR}/apps/api/dist-prod/
          rsync -a apps/api/start.js ${PRODUCTION_API_DIR}/apps/api/start.js
          rsync -a apps/api/ecosystem.config.cjs ${PRODUCTION_API_DIR}/apps/api/ecosystem.config.cjs
          rsync -a apps/api/package.json ${PRODUCTION_API_DIR}/apps/api/package.json
          # Sync packages (shared, core)
          rsync -a --delete packages/ ${PRODUCTION_API_DIR}/packages/
          # Re-install production deps in production folder
          cd ${PRODUCTION_API_DIR}
          export PATH="$HOME/.nvm/versions/node/v18.20.4/bin:$PATH"
          pnpm install --frozen-lockfile --prod=false

      - name: Sync Web artifacts to production
        run: |
          sudo -u www-data /usr/bin/rsync -a --delete \
            apps/web/dist-prod/ ${PRODUCTION_WEB_DIR}/

      - name: Reload PM2 (zero-downtime)
        working-directory: ${{ env.PRODUCTION_API_DIR }}/apps/api
        run: |
          export PATH="$HOME/.nvm/versions/node/v18.20.4/bin:$PATH"
          NODE_ENV=production pm2 reload ecosystem.config.cjs --update-env
          pm2 save

      - name: Health check
        id: healthcheck
        run: |
          sleep 5
          for i in 1 2 3 4 5; do
            if curl -fsS ${API_HEALTH_URL} > /dev/null; then
              echo "✅ API healthy"
              exit 0
            fi
            echo "Attempt $i failed, retrying..."
            sleep 3
          done
          echo "❌ Health check failed after 5 attempts"
          export PATH="$HOME/.nvm/versions/node/v18.20.4/bin:$PATH"
          pm2 logs ${PM2_APP_NAME} --lines 50 --nostream
          exit 1

      - name: Notify Telegram on success
        if: success()
        run: |
          curl -s -X POST \
            "https://api.telegram.org/bot${{ secrets.TELEGRAM_BOT_TOKEN }}/sendMessage" \
            -d chat_id="${{ secrets.TELEGRAM_DEPLOY_CHAT_ID }}" \
            -d parse_mode="Markdown" \
            -d text="✅ *Deploy SUCCESS*
          - Repo: \`${{ github.repository }}\`
          - Branch: \`${{ github.ref_name }}\`
          - Commit: \`${{ github.sha }}\`
          - Author: ${{ github.actor }}
          - Message: ${{ github.event.head_commit.message }}"

      - name: Notify Telegram on failure
        if: failure()
        run: |
          curl -s -X POST \
            "https://api.telegram.org/bot${{ secrets.TELEGRAM_BOT_TOKEN }}/sendMessage" \
            -d chat_id="${{ secrets.TELEGRAM_DEPLOY_CHAT_ID }}" \
            -d parse_mode="Markdown" \
            -d text="❌ *Deploy FAILED*
          - Repo: \`${{ github.repository }}\`
          - Branch: \`${{ github.ref_name }}\`
          - Commit: \`${{ github.sha }}\`
          - Author: ${{ github.actor }}
          - Job: ${{ github.workflow }}
          - Run: ${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }}"
```

> **Lưu ý:** Path `$HOME/.nvm/versions/node/v18.20.4/bin` cần khớp version Node bạn cài bằng nvm ở Step 4.2. Verify bằng `ls ~/.nvm/versions/node/` (user runner). Có thể thay bằng wrapper script hoặc systemd `Environment=` nếu muốn cleaner.

---

## 7. First-Time Deployment Procedure

Lần đầu deploy (sau khi setup xong runner + workflow):

```bash
# Local máy MacBook
git checkout main
git pull
git add .github/workflows/ci.yml .github/workflows/deploy.yml
git commit -m "ci: add github actions workflows"
git push origin main
```

GitHub sẽ trigger workflow `Deploy to Production`. Theo dõi tại: `https://github.com/<OWNER>/<REPO>/actions`.

Nếu fail ở step "Sync API artifacts" do permission, check NOPASSWD sudo (Step 4.6).

---

## 8. Subsequent Deployments

Workflow tự chạy mỗi lần `push` lên `main`. Quy trình bình thường:

```bash
# 1. Develop trên feature branch
git checkout -b feat/new-feature
# ... code ...
git commit -m "feat: add X"
git push origin feat/new-feature

# 2. Tạo PR → CI workflow chạy lint + typecheck
# 3. Reviewer approve → merge vào main
# 4. Deploy workflow tự trigger
# 5. Telegram notify success/failure
```

**Trigger thủ công** (không cần push):
- GitHub UI → **Actions** → **Deploy to Production** → **Run workflow** → chọn `main`

---

## 9. Rollback Strategy

Nếu deploy mới bị lỗi, rollback nhanh:

### Cách 1 — Revert commit (khuyến nghị)

```bash
git revert HEAD
git push origin main
# Workflow tự chạy lại với code cũ
```

### Cách 2 — Manual rollback trên VPS

```bash
ssh runner@<VPS_IP>
cd /var/www/hasaprint-api
git log --oneline -5    # tìm commit cũ
git checkout <old-commit-sha>
pnpm install --frozen-lockfile
pnpm build:api
cd apps/api
pm2 reload ecosystem.config.cjs
```

### Cách 3 — PM2 reload từ backup

Trước mỗi deploy, có thể tạo snapshot:
```bash
# Thêm vào workflow trước "Sync API artifacts"
- name: Backup current build
  run: |
    rsync -a --delete \
      ${PRODUCTION_API_DIR}/apps/api/dist-prod/ \
      ${PRODUCTION_API_DIR}/apps/api/dist-prod.backup/
```

Rollback:
```bash
cd /var/www/hasaprint-api/apps/api
rsync -a --delete dist-prod.backup/ dist-prod/
pm2 reload ecosystem.config.cjs
```

---

## 10. Monitoring Runner

### Trạng thái runner

```bash
# Trên VPS, user runner
sudo systemctl status actions.runner.<OWNER>-<REPO>.hasaprint-vps-runner.service

# Logs runner
sudo journalctl -u actions.runner.<OWNER>-<REPO>.hasaprint-vps-runner.service -f
```

### Trên GitHub UI

**Settings** → **Actions** → **Runners** → check status:
- 🟢 **Idle** — sẵn sàng nhận job
- 🟡 **Active** — đang chạy job
- 🔴 **Offline** — runner down → restart service

### Telegram alert khi runner offline (optional)

Setup cron trên VPS:
```bash
*/5 * * * * systemctl is-active actions.runner.*.service > /dev/null || \
  curl -s -X POST "https://api.telegram.org/bot<TOKEN>/sendMessage" \
  -d chat_id=<CHAT_ID> -d text="⚠️ GitHub runner is DOWN on VPS"
```

---

## 11. Bảo mật

### Checklist bảo mật self-hosted runner

- [ ] **KHÔNG** dùng self-hosted runner cho **public repo** (kẻ tấn công có thể fork + PR malicious code chạy trên VPS)
- [ ] User `runner` không có quyền sudo `ALL` — chỉ NOPASSWD cho whitelist commands
- [ ] Branch protection bật `Require PR review` cho `main`
- [ ] Secrets không đưa vào logs (`echo $SECRET` sẽ bị mask nhưng vẫn rủi ro)
- [ ] Workflow files cần review kỹ trong PR (ai sửa workflow = ai có thể RCE trên VPS)
- [ ] PM2 chạy bằng user `runner`, không phải `root`
- [ ] MongoDB/Redis bind `127.0.0.1` (xem [deployment-ubuntu-vps.md](./deployment-ubuntu-vps.md) Section 4)
- [ ] Runner workdir KHÔNG chứa env files production — chỉ build code

### Auto-update runner

GitHub release runner version mới định kỳ. Runner tự update khi:
```bash
cd ~/actions-runner
sudo ./svc.sh stop
./config.sh remove --token <NEW_TOKEN>
# Download version mới
# Re-config + start
```

Hoặc bật auto-update qua GitHub UI: **Settings** → **Actions** → **Runner groups** → enable **auto-update** (nếu có plan support).

---

## 12. Optimization

### Cache pnpm store

Pnpm store mặc định ở `~/.local/share/pnpm/store`. Lần thứ 2 build sẽ rất nhanh nhờ content-addressable cache.

Verify cache hit:
```bash
sudo -u runner pnpm store status
```

### Skip CI cho commit không cần deploy

Thêm `[skip ci]` vào commit message:
```bash
git commit -m "docs: update README [skip ci]"
```

### Build matrix (nếu cần test multi-node version)

```yaml
strategy:
  matrix:
    node: [18, 20]
```

---

## 13. Troubleshooting

| Vấn đề | Nguyên nhân | Giải pháp |
|---|---|---|
| Runner offline trong GitHub UI | Service crashed | `sudo systemctl restart actions.runner.*.service` |
| `pnpm: command not found` trong workflow | PATH chưa load nvm | Thêm `export PATH=...` ở mỗi step hoặc dùng wrapper |
| `EACCES: permission denied` khi rsync | Sudo NOPASSWD chưa setup đúng | Verify `/etc/sudoers.d/runner` syntax bằng `visudo -c` |
| `pm2: command not found` | PM2 cài cho user khác | `sudo su - runner` rồi `npm install -g pm2` |
| Build OOM (out of memory) | RAM thấp | Thêm swap: `sudo fallocate -l 2G /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile` |
| Health check fail nhưng PM2 vẫn chạy | Endpoint sai hoặc API chưa ready | Verify `API_HEALTH_URL`, tăng `sleep` trước health check |
| Workflow stuck "Waiting for runner" | Không runner nào match labels | Check runner labels = `[self-hosted, linux, production]` |
| `git pull` fail trong workflow | Runner không có credentials | Dùng `actions/checkout@v4` thay vì `git pull` thủ công |
| Deploy thành công nhưng web hiện code cũ | Browser cache hoặc Nginx cache | Hard refresh, hoặc thêm cache bust trong Vite build |

---

## 14. Migration từ manual deploy sang CI/CD

Nếu hiện đang deploy thủ công bằng `deploy.sh` (Section 9 của plan kia), migration sang CI/CD:

1. **Setup runner trên VPS** (Section 4 plan này) — KHÔNG ảnh hưởng production hiện tại
2. **Test workflow trên branch riêng** trước khi merge:
   ```yaml
   on:
     push:
       branches: [main, ci-test]  # thêm test branch
   ```
3. **Push lên `ci-test`** → verify deploy chạy đúng
4. **Disable `deploy.sh`** thủ công sau khi CI/CD ổn định (rename thành `deploy.sh.manual.bak`)
5. **Document** cho team biết quy trình mới

---

## 15. Checklist tổng kết CI/CD

**VPS Setup:**
- [ ] User `runner` đã tạo + add docker group
- [ ] Node 18 + pnpm 8.6.10 cài qua nvm cho user runner
- [ ] Self-hosted runner đã cài + chạy systemd service
- [ ] System deps (`build-essential`, `libvips-dev`) đã cài
- [ ] NOPASSWD sudo cho runner đã setup
- [ ] `/var/www/hasaprint-api` + `/var/www/hasaprint-web` đã tạo + chown runner
- [ ] PM2 chạy bằng user runner + `pm2 save` + `pm2 startup`

**GitHub Setup:**
- [ ] Runner xuất hiện trong **Settings → Actions → Runners** với status Idle
- [ ] Repository secrets: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_DEPLOY_CHAT_ID`
- [ ] Branch protection cho `main` đã bật

**Workflow Files:**
- [ ] `.github/workflows/ci.yml` đã tạo (lint + typecheck)
- [ ] `.github/workflows/deploy.yml` đã tạo (build + deploy)
- [ ] Path Node trong workflow khớp với version cài (`~/.nvm/versions/node/v18.x.x/bin`)
- [ ] `API_HEALTH_URL` đã verify endpoint thực tế

**Verification:**
- [ ] Push commit test → workflow chạy thành công
- [ ] Telegram nhận notification deploy
- [ ] Production API + Web vẫn chạy bình thường sau deploy
- [ ] PM2 process count không bị tăng (zero-downtime reload đúng)
- [ ] Rollback strategy đã test ít nhất 1 lần

---

## 16. Tài liệu liên quan

- [deployment-ubuntu-vps.md](./deployment-ubuntu-vps.md) — Plan deploy thủ công + setup VPS từ đầu
- [GitHub Docs — Self-hosted runners](https://docs.github.com/en/actions/hosting-your-own-runners)
- [GitHub Docs — Security hardening](https://docs.github.com/en/actions/security-guides/security-hardening-for-github-actions)
- [PM2 Docs — Zero-downtime reload](https://pm2.keymetrics.io/docs/usage/cluster-mode/)

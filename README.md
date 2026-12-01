# HasaPrint — Order Management System

> **Nguồn gốc:** HasaPrint (`hasaprint.com`) fork từ dự án cũ PrintVerse ngày 16/11/2026 và là sản phẩm độc lập. Tên "PrintVerse" còn sót trong repo là di sản đang được đổi dần — xem `upgrate/hasaprint-rebrand-plan.md`.

Hệ thống quản lý đơn hàng fulfillment nội bộ cho ngành Print-on-Demand (POD) và Dropshipping.

**Tech Stack:** NestJS + Fastify | React + Vite + shadcn/ui + Tailwind | MongoDB | Redis | RabbitMQ | BullMQ

---

## Mục lục

- [Prerequisites](#prerequisites)
- [Quick Start](#quick-start)
- [Chi tiết Setup](#chi-tiết-setup)
  - [1. Clone & Install](#1-clone--install)
  - [2. Infrastructure Services](#2-infrastructure-services)
  - [3. Database (MongoDB)](#3-database-mongodb)
  - [4. API Server](#4-api-server)
  - [5. Web App](#5-web-app)
- [Seed Data](#seed-data)
- [Verify Setup](#verify-setup)
- [Scripts Reference](#scripts-reference)
- [Project Structure](#project-structure)
- [Deployment](#deployment)
- [Troubleshooting](#troubleshooting)
- [Documentation](#documentation)

---

## Prerequisites

Đảm bảo máy đã cài đặt:

| Tool | Version | Cách cài |
|------|---------|---------|
| **Node.js** | >= 18.0.0 | [nodejs.org](https://nodejs.org/) hoặc `nvm install 18` |
| **pnpm** | 8.6.10 | `npm install -g pnpm@8.6.10` |
| **Docker & Docker Compose** | Latest | [docker.com](https://www.docker.com/) |
| **MongoDB** | 6+ | Cloud ([MongoDB Atlas](https://www.mongodb.com/atlas)) hoặc local |
| **Git** | Latest | [git-scm.com](https://git-scm.com/) |

**Optional:**
- **PM2** — cho production deployment: `npm install -g pm2`
- **mongosh** — MongoDB shell để verify DB connection

---

## Quick Start

Cho ai muốn chạy nhanh nhất có thể:

```bash
# 1. Clone repo
git clone <repo-url> hasaprint && cd hasaprint

# 2. Install dependencies
pnpm install

# 3. Start infrastructure (Redis + RabbitMQ)
cd apps/api/docker && docker-compose up -d && cd ../../..

# 4. Setup env files
cp apps/api/.env.development.example apps/api/.env.development
cp apps/web/.env.example apps/web/.env

# 5. Edit env: set DB_URI trong apps/api/.env.development
# (xem phần "Database" bên dưới)

# 6. Run cả API + Web
pnpm dev
```

API: `http://localhost:3007/api/v1`
Web: `http://localhost:5173`
Swagger: `http://localhost:3007/documentation`

---

## Chi tiết Setup

### 1. Clone & Install

```bash
git clone <repo-url> hasaprint
cd hasaprint

# Install tất cả dependencies (root + apps + packages)
pnpm install
```

> **Lưu ý:** Lần đầu install sẽ tự động build các shared packages (`core`, `shared`) nhờ `postinstall` scripts.

Nếu gặp lỗi build shared packages:

```bash
# Reset và install lại
pnpm clean-dist
pnpm install
```

### 2. Infrastructure Services

Hệ thống cần **Redis** và **RabbitMQ** chạy trước khi start API.

#### Option A: Docker Compose (Recommended)

```bash
cd apps/api/docker
docker-compose up -d
```

Kết quả:

| Service | Port | Mô tả |
|---------|------|-------|
| **RabbitMQ** | `5672` (AMQP), `15672` (Management UI) | Message broker |
| **Redis** | `6379` | Cache + Job queue backend |

Verify:
```bash
# RabbitMQ Management UI
open http://localhost:15672    # guest/guest

# Redis
docker exec -it redis redis-cli -a 12345678 ping    # → PONG
```

#### Option B: Local Services

Nếu không dùng Docker, cài Redis và RabbitMQ trực tiếp:

```bash
# macOS
brew install redis rabbitmq
brew services start redis
brew services start rabbitmq
```

#### ELK Stack (Optional)

Chỉ cần khi muốn centralized logging:

```bash
cd apps/api/docker
docker-compose -f docker-compose-elk.yml up -d
```

Kibana: `http://localhost:5601`

### 3. Database (MongoDB)

#### Option A: MongoDB Atlas (Recommended cho dev)

1. Tạo free cluster tại [MongoDB Atlas](https://www.mongodb.com/atlas)
2. Tạo database user
3. Whitelist IP (`0.0.0.0/0` cho dev)
4. Copy connection string

#### Option B: Local MongoDB

```bash
# macOS
brew install mongodb-community
brew services start mongodb-community

# Docker
docker run -d --name mongodb -p 27017:27017 mongo:7
```

Connection string cho local: `mongodb://localhost:27017/hasaprint`

#### Cập nhật DB_URI

Mở `apps/api/.env.development` và set:

```env
DB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/hasaprint?retryWrites=true&w=majority
# hoặc local:
DB_URI=mongodb://localhost:27017/hasaprint
```

> **Quan trọng:** API sẽ exit ngay nếu `DB_URI` trống hoặc không set.

### 4. API Server

#### Setup Environment

```bash
cp apps/api/.env.development.example apps/api/.env.development
```

Mở `apps/api/.env.development` và cập nhật các giá trị **bắt buộc**:

| Variable | Bắt buộc | Cần thay đổi | Ghi chú |
|----------|----------|-------------|---------|
| `DB_URI` | Yes | **Yes** | MongoDB connection string |
| `REDIS_PASSWORD` | Yes | Nếu khác default | Default trong docker-compose: `12345678` |
| `REDIS_HOST` | Yes | Nếu không phải localhost | Default: `localhost` |
| `RabbitMQ_URI` | Yes | **Yes** | Ví dụ: `amqp://guest:guest@localhost:5672` |
| `JWT_PRIVATE_KEY` | Yes | Không cần (có sẵn) | RSA key cho development |
| `JWT_PUBLIC_KEY` | Yes | Không cần (có sẵn) | RSA key cho development |
| `PORT` | No | Không cần | Default: `3007` |
| `WEB_URL` | No | Không cần | Default: `http://localhost:5173` |

Các biến Provider API (`FLASHSHIP_*`, `GEARMENT_*`, etc.) có thể để trống nếu không cần test tích hợp provider.

#### Chạy API

```bash
# Từ root
pnpm dev:api

# Hoặc trực tiếp
cd apps/api
pnpm dev
```

API sẽ chạy ở `http://localhost:3007`

**Kiểm tra:**

```bash
# Swagger Documentation
open http://localhost:3007/documentation

# API health (sẽ trả về Swagger JSON)
curl http://localhost:3007/documentation-json
```

### 5. Web App

#### Setup Environment

```bash
cp apps/web/.env.example apps/web/.env
```

Mở `apps/web/.env` và set:

```env
NODE_ENV=development
VITE_API_URL=http://localhost:3007
```

> **Lưu ý:** `VITE_API_URL` KHÔNG bao gồm `/api/v1` — prefix này được thêm trong code (`callApi` function tự thêm `/v1/` vào mỗi request).

#### Chạy Web

```bash
# Từ root
pnpm dev:web

# Hoặc trực tiếp
cd apps/web
pnpm dev
```

Web sẽ chạy ở `http://localhost:5173`

#### Chạy cả hai cùng lúc

```bash
# Từ root — chạy API + Web song song
pnpm dev
```

---

## Seed Data

Sau khi setup DB, chạy seed để tạo dữ liệu ban đầu:

```bash
# Từ root
pnpm --filter ./apps/api seed

# Hoặc trực tiếp
cd apps/api
pnpm seed
```

Seed script hiện tại chạy `refreshOrderStatus()` — cập nhật trạng thái đơn hàng.

> **Lưu ý:** Seed cần `NODE_ENV` và `DB_URI` được set đúng. Script sẽ exit nếu thiếu.

---

## Verify Setup

Checklist để xác nhận mọi thứ hoạt động:

- [ ] **Docker services** — `docker ps` hiển thị RabbitMQ + Redis running
- [ ] **API start** — Terminal log hiện `server running on http://[::1]:3007`
- [ ] **Swagger** — `http://localhost:3007/documentation` load được
- [ ] **Web start** — Terminal log hiện `Local: http://localhost:5173/`
- [ ] **Web load** — Browser mở `http://localhost:5173` hiện trang login
- [ ] **API connection** — Login từ Web không bị network error
- [ ] **RabbitMQ** — `http://localhost:15672` truy cập được (guest/guest)
- [ ] **DB connection** — API log không hiện MongoDB connection error

---

## Scripts Reference

### Root (chạy từ thư mục gốc)

| Script | Command | Mô tả |
|--------|---------|-------|
| **Dev all** | `pnpm dev` | Chạy API + Web song song |
| **Dev API** | `pnpm dev:api` | Chỉ chạy API |
| **Dev Web** | `pnpm dev:web` | Chỉ chạy Web |
| **Build all** | `pnpm build` | Build tất cả packages + apps |
| **Build API** | `pnpm build:api` | Build chỉ API |
| **Build Web** | `pnpm build:web` | Build chỉ Web |
| **Deploy all** | `pnpm deploy` | Build all + PM2 reload |
| **Deploy API** | `pnpm be-deploy` | Build API + PM2 reload |
| **Deploy Web** | `pnpm fe-deploy` | Build Web only |
| **Lint** | `pnpm lint` | Lint tất cả |
| **Format** | `pnpm format` | Prettier format |
| **Spell check** | `pnpm spell` | Check spelling |
| **Clean** | `pnpm clean-node-modules` | Xóa tất cả node_modules |
| **Reset** | `pnpm reset` | Clean dist + reinstall API |

### API (`apps/api/`)

| Script | Command | Mô tả |
|--------|---------|-------|
| **Dev** | `pnpm dev` | Dev mode with nodemon + SWC build |
| **Build** | `pnpm build` | NestJS build (SWC) + copy to dist-prod |
| **Start prod** | `pnpm start:prod` | Start từ dist-prod |
| **Seed** | `pnpm seed` | Chạy database seeder |
| **Test** | `pnpm test` | Run Jest tests |
| **Lint** | `pnpm lint` | ESLint check |

### Web (`apps/web/`)

| Script | Command | Mô tả |
|--------|---------|-------|
| **Dev** | `pnpm dev` | Vite dev server (HMR) |
| **Build** | `pnpm build` | Vite production build |
| **Preview** | `pnpm preview` | Preview production build |
| **Lint** | `pnpm lint` | ESLint check |

---

## Project Structure

```
hasaprint/
├── apps/
│   ├── api/                  ← NestJS Backend (40+ modules)
│   └── web/                  ← React Frontend (50+ pages)
├── packages/
│   ├── core/                 ← Shared NestJS utilities (guards, decorators, services)
│   ├── shared/               ← Shared types, DTOs, enums (API + Web dùng chung)
│   ├── ui/                   ← Shared UI components
│   ├── eslint-config-custom/ ← ESLint configs
│   └── tsconfig/             ← Shared TypeScript configs
├── documents/                ← System documentation
├── package.json              ← Root workspace config
├── pnpm-workspace.yaml       ← Workspace: apps/* + packages/*
└── turbo.json                ← Build pipeline
```

Chi tiết: xem [Project Structure](./documents/Foundation/Project_Structure.md)

---

## Deployment

### Production (PM2)

```bash
# Build + deploy API
pnpm be-deploy

# Build + deploy Web
pnpm fe-deploy

# Deploy all
pnpm deploy
```

### Docker

```bash
# Build API image
cd apps/api && docker build -t hasaprint-api .

# Build Web image (production)
cd apps/web && docker build -f docker/production/Dockerfile -t hasaprint-web .
```

Chi tiết: xem [Infrastructure & Deployment](./documents/Architecture/Infrastructure.md)

---

## Troubleshooting

### API không start được

**"NODE_ENV must be defined"**
```bash
# Đảm bảo file .env.development tồn tại
ls apps/api/.env.development
# Nếu chưa có:
cp apps/api/.env.development.example apps/api/.env.development
```

**"DB_URI must be defined"**
```bash
# Check DB_URI trong .env.development
grep DB_URI apps/api/.env.development
# Phải có giá trị, không được để trống
```

**MongoDB connection error**
- Kiểm tra MongoDB đang chạy
- Kiểm tra IP whitelist (nếu dùng Atlas)
- Kiểm tra connection string đúng format

### Redis connection error

```bash
# Check Redis đang chạy
docker ps | grep redis
# Nếu chưa chạy:
cd apps/api/docker && docker-compose up -d redis
```

### RabbitMQ connection error

```bash
# Check RabbitMQ đang chạy
docker ps | grep rabbitmq
# Nếu chưa chạy:
cd apps/api/docker && docker-compose up -d rabbitmq

# Verify connection
# RabbitMQ URI format: amqp://user:password@host:port
# Default docker: amqp://guest:guest@localhost:5672
```

### Web không connect được API

- Kiểm tra `VITE_API_URL` trong `apps/web/.env` đúng giá trị
- Kiểm tra API đang chạy ở đúng port
- `VITE_API_URL` KHÔNG bao gồm `/api/v1` (chỉ đến base URL, ví dụ: `http://localhost:3007`)

### Shared packages build error

```bash
# Rebuild shared packages
pnpm clean-dist
pnpm install

# Hoặc build riêng
pnpm dev:core
pnpm dev:shared
```

### Port conflicts

| Service | Default Port | Env Variable |
|---------|-------------|-------------|
| API | 3007 | `PORT` trong `.env.development` |
| Web | 5173 | Vite auto-increment nếu busy |
| RabbitMQ AMQP | 5672 | `RABBITMQ_AMQP_PORT` |
| RabbitMQ UI | 15672 | `RABBITMQ_WEB_PORT` |
| Redis | 6379 | `REDIS_PORT` |
| Elasticsearch | 9200 | `ELASTICSEARCH_PORT` |
| Kibana | 5601 | `KIBANA_PORT` |

### Git commit bị reject

Project sử dụng commitlint. Commit message phải theo format:

```
type(scope): subject

# Types: feat, fix, chore, docs, style, refactor, test, perf, ci, build, revert
# Ví dụ:
feat: add dropship order import
fix: correct tracking status update
chore: update dependencies
```

---

## Documentation

Tài liệu chi tiết nằm trong folder `documents/`:

| Document | Mô tả |
|----------|-------|
| [Glossary](./documents/Foundation/Glossary.md) | Bảng thuật ngữ nghiệp vụ |
| [System Overview](./documents/Foundation/System_Overview.md) | Tổng quan hệ thống, business flows |
| [Project Structure](./documents/Foundation/Project_Structure.md) | Cấu trúc thư mục chi tiết |
| [C4 Architecture](./documents/Architecture/C4_Model.md) | Architecture diagrams (C1, C2, C3) |
| [Infrastructure](./documents/Architecture/Infrastructure.md) | Docker, PM2, env variables |
| [Event-Driven](./documents/Architecture/Event_Driven.md) | RabbitMQ + BullMQ |
| [Auth System](./documents/Architecture/Auth_System.md) | JWT, Roles, Permissions |

### API Documentation (Swagger)

Khi API đang chạy: `http://localhost:3007/documentation`

---

## Commit Convention

| Type | Mô tả |
|------|-------|
| `feat` | Tính năng mới |
| `fix` | Sửa bug |
| `chore` | Công việc maintenance |
| `docs` | Cập nhật tài liệu |
| `style` | Format code (không thay đổi logic) |
| `refactor` | Refactor code |
| `test` | Thêm/sửa test |
| `perf` | Cải thiện performance |
| `ci` | CI/CD changes |
| `build` | Build system changes |
| `revert` | Revert commit trước |

---

## License

Private — Internal use only.

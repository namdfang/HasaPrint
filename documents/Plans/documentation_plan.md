> **Tài liệu lịch sử từ thời PrintVerse (trước 16/11/2026).** HasaPrint kế thừa codebase này; tên PrintVerse / `PV` và các giá trị hạ tầng bên dưới được giữ nguyên như lúc viết. Hiện trạng đổi tên: `upgrate/hasaprint-rebrand-plan.md`.

# Kế hoạch Tài liệu Hệ thống (Documentation Plan)

Tài liệu này phác thảo các thành phần cần thiết để một thành viên mới có thể hiểu được hệ thống, kiến trúc và phân tích thiết kế của project **PrintVerse** — một hệ thống quản lý đơn hàng fulfillment nội bộ (Print-on-Demand).

---

## Phase 1: Foundation (Nền tảng — Làm trước)

> Các tài liệu cơ sở mà tất cả phase sau sẽ tham chiếu tới.

### 1.1 Glossary & Domain Dictionary

- Bảng thuật ngữ nghiệp vụ: Dropship Order, Stock Order, Provider Order, Issue, Tracking, Transaction, Wallet...
- Định nghĩa các Actor: Admin, Staff, Provider, Store Owner...
- Mapping giữa thuật ngữ nghiệp vụ và tên module/entity trong code.
- **File:** `documents/Foundation/Glossary.md`

### 1.2 System Overview

- Bài toán mà hệ thống giải quyết và mục tiêu kinh doanh.
- Các Actor chính và vai trò của họ.
- Core Business Flows: vòng đời đơn hàng (Order Lifecycle), luồng fulfillment, luồng thanh toán.
- Use Case overview (high-level).
- Tech Stack và lý do lựa chọn từng công nghệ.
- **File:** `documents/Foundation/System_Overview.md`

### 1.3 Project Structure Guide

- Cấu trúc Monorepo (pnpm + Turborepo): `apps/`, `packages/`.
- Tổ chức module trong `apps/api` (NestJS modules).
- Tổ chức page/component trong `apps/web` (React + Vite).
- Shared packages: `packages/core`, `packages/shared`, `packages/ui`.
- Giải thích convention đặt tên file và folder.
- **File:** `documents/Foundation/Project_Structure.md`

---

## Phase 2: Architecture (Kiến trúc hệ thống)

> Mô tả cách hệ thống được thiết kế và vận hành ở mức kiến trúc.

### 2.1 C4 Model

- **C1 — System Context:** PrintVerse tương tác với các hệ thống bên ngoài nào (Print Providers, Payment, Shipping, Storage...).
- **C2 — Container:** Các container chính: API (NestJS/Fastify), Web (React/Vite), MongoDB, Redis, RabbitMQ, BullMQ, Elasticsearch.
- **C3 — Component:** Chi tiết các module quan trọng bên trong API container và cách chúng giao tiếp.
- Mỗi level kèm theo diagram (Mermaid hoặc PlantUML).
- **File:** `documents/Architecture/C4_Model.md`

### 2.2 Infrastructure & Deployment

- Docker Compose setup (dev environment: RabbitMQ, Redis, ELK stack).
- PM2 ecosystem configuration.
- Environment variables guide (giải thích từng biến quan trọng).
- Deployment flow: build → deploy cho cả API và Web.
- Môi trường: Development, Staging, Production.
- **File:** `documents/Architecture/Infrastructure.md`

### 2.3 Event-Driven Architecture

- RabbitMQ: exchanges, queues, routing keys, message format/contract.
- BullMQ: danh sách job queues, processors, retry/backoff strategy.
- Async communication patterns giữa các module.
- Diagram luồng message cho các flow quan trọng (order sync, webhook processing...).
- **File:** `documents/Architecture/Event_Driven.md`

### 2.4 Authentication & Authorization

- JWT flow: login, token refresh, guard middleware.
- Role & Permission system: cách phân quyền hoạt động.
- Custom Role mechanism: merchant tự tạo role.
- Passport strategy configuration.
- **File:** `documents/Architecture/Auth_System.md`

---

## Phase 3: Data & API

> Mô tả cấu trúc dữ liệu và giao diện lập trình.

### 3.1 Data Architecture

- MongoDB document schemas cho các collection chính (Order, Product, User, Store, Transaction...).
- Patterns sử dụng: Embedded vs Referenced documents.
- Index strategy và query optimization.
- Redis caching: những gì được cache, TTL, invalidation strategy.
- Data flow diagrams: dữ liệu di chuyển giữa các service như thế nào.
- **File:** `documents/Data/Data_Architecture.md`

### 3.2 API Documentation

- Swagger/OpenAPI reference (hệ thống đã có `setup-swagger.ts`).
- Core API patterns: pagination, filtering, sorting, error response format.
- Authentication headers & guard requirements cho từng nhóm endpoint.
- Error code catalog: danh sách mã lỗi và ý nghĩa.
- **File:** `documents/API/API_Overview.md`

### 3.3 Third-party Integrations

- **Print Providers** (Printify, Gearment, CustomCat, Merchize...):
  - API contract cho từng provider.
  - Webhook handling: nhận và xử lý webhook.
  - Order sync flow: đồng bộ đơn hàng với provider.
- **Storage:** Backblaze B2, AWS S3 — upload/download flow.
- **Email:** Gmail API / Nodemailer — template system, trigger conditions.
- **Notification:** Telegram bot — khi nào gửi, format message.
- **File:** `documents/API/Third_Party_Integrations.md`

---

## Phase 4: Business Modules (Nghiệp vụ cốt lõi)

> Tài liệu cho từng module nghiệp vụ chính — phần có giá trị cao nhất cho người mới.

### 4.1 Order Management

- Order lifecycle: Create → Assign Provider → Fulfill → Ship → Complete.
- Phân biệt Dropship Order vs Stock Order: khi nào dùng, flow khác nhau thế nào.
- Provider Order: cách hệ thống tạo và quản lý đơn với nhà cung cấp.
- Order Item management: trạng thái, cập nhật, xử lý lỗi.
- Issue management: các loại issue, flow xử lý.
- State machine diagrams cho order statuses.
- **File:** `documents/Modules/Order_Management.md`

### 4.2 Product & Catalog

- Product, Product Variant, Category: quan hệ và cách quản lý.
- Artwork management: upload, storage, liên kết với product.
- Product weight: tính toán và ảnh hưởng tới shipping.
- Folder Image: tổ chức hình ảnh.
- **File:** `documents/Modules/Product_Catalog.md`

### 4.3 Financial & Tracking

- Transaction & Wallet system: nạp tiền, trừ tiền, lịch sử giao dịch.
- Tracking flow: cập nhật tracking number, đồng bộ trạng thái vận chuyển.
- Store management: cấu hình store, liên kết với provider.
- Export system: xuất dữ liệu báo cáo.
- **File:** `documents/Modules/Financial_Tracking.md`

---

## Phase 5: Developer Experience

> Hướng dẫn thực hành cho developer tham gia dự án.

### 5.1 Getting Started

- Prerequisites: Node.js, pnpm, Docker, MongoDB...
- Clone repo và cài đặt dependencies.
- Setup môi trường local (env files, Docker services).
- Chạy API và Web ở chế độ development.
- Verify setup: các bước kiểm tra hệ thống hoạt động đúng.
- **File:** `documents/DeveloperGuide/Getting_Started.md`

### 5.2 Coding Standards & Patterns

- NestJS patterns: Module → Controller → Service → Repository → Entity.
- Frontend patterns: Zustand store, React Router v6, Ant Design components.
- Error handling conventions (exceptions, filters, interceptors).
- Testing approach: Jest setup, cách viết test.
- Git workflow: branch naming, commit convention (commitlint), PR process.
- **File:** `documents/DeveloperGuide/Coding_Standards.md`

### 5.3 How-to Guide

- Thêm một NestJS module mới trong API (step-by-step).
- Thêm một page mới trong Web app (step-by-step).
- Thêm một Print Provider mới (step-by-step).
- Thêm một job queue mới (BullMQ).
- Thêm một RabbitMQ consumer mới.
- **File:** `documents/DeveloperGuide/How_To_Guide.md`

### 5.4 ADR (Architecture Decision Records)

- Template cho ADR mới.
- Log các quyết định thiết kế quan trọng đã có: tại sao chọn MongoDB, tại sao dùng RabbitMQ + BullMQ, tại sao monorepo...
- **Folder:** `documents/DeveloperGuide/ADR/`
  - `documents/DeveloperGuide/ADR/template.md`
  - `documents/DeveloperGuide/ADR/001-monorepo-turborepo.md`
  - `documents/DeveloperGuide/ADR/002-mongodb-mongoose.md`
  - `documents/DeveloperGuide/ADR/003-rabbitmq-bullmq.md`
  - *(thêm theo thời gian)*

---

## Phase 6: Operations (Vận hành — Optional nhưng recommended)

> Tài liệu hỗ trợ vận hành và xử lý sự cố.

### 6.1 Monitoring & Logging

- ELK stack setup và cách sử dụng Kibana.
- Winston logging patterns: log levels, format, output.
- Health check endpoints.
- Alerting: Telegram notification cho critical errors.
- **File:** `documents/Operations/Monitoring.md`

### 6.2 Troubleshooting Guide

- Common issues và cách fix (DB connection, queue stuck, provider timeout...).
- Debug techniques: cách đọc log, trace request, check queue status.
- Rollback procedures.
- **File:** `documents/Operations/Troubleshooting.md`

---

## Tổng hợp danh sách file cần tạo

### Phase 1 — Foundation

- [x] `documents/Foundation/Glossary.md`
- [x] `documents/Foundation/System_Overview.md`
- [x] `documents/Foundation/Project_Structure.md`

### Phase 2 — Architecture

- [x] `documents/Architecture/C4_Model.md`
- [x] `documents/Architecture/Infrastructure.md`
- [x] `documents/Architecture/Event_Driven.md`
- [x] `documents/Architecture/Auth_System.md`

### Phase 3 — Data & API

- [ ] `documents/Data/Data_Architecture.md`
- [ ] `documents/API/API_Overview.md`
- [ ] `documents/API/Third_Party_Integrations.md`

### Phase 4 — Business Modules

- [ ] `documents/Modules/Order_Management.md`
- [ ] `documents/Modules/Product_Catalog.md`
- [ ] `documents/Modules/Financial_Tracking.md`

### Phase 5 — Developer Experience

- [ ] `documents/DeveloperGuide/Getting_Started.md`
- [ ] `documents/DeveloperGuide/Coding_Standards.md`
- [ ] `documents/DeveloperGuide/How_To_Guide.md`
- [ ] `documents/DeveloperGuide/ADR/template.md`
- [ ] `documents/DeveloperGuide/ADR/001-monorepo-turborepo.md`
- [ ] `documents/DeveloperGuide/ADR/002-mongodb-mongoose.md`
- [ ] `documents/DeveloperGuide/ADR/003-rabbitmq-bullmq.md`

### Phase 6 — Operations

- [ ] `documents/Operations/Monitoring.md`
- [ ] `documents/Operations/Troubleshooting.md`

---

## Thứ tự thực hiện & Dependencies

```
Phase 1 (Foundation)
  ├── 1.1 Glossary          ← Làm đầu tiên, các phase sau tham chiếu
  ├── 1.2 System Overview   ← Phụ thuộc Glossary
  └── 1.3 Project Structure ← Có thể làm song song với 1.2
        │
        ▼
Phase 2 (Architecture)          Phase 3 (Data & API)
  ├── 2.1 C4 Model               ├── 3.1 Data Architecture
  ├── 2.2 Infrastructure          ├── 3.2 API Overview
  ├── 2.3 Event-Driven            └── 3.3 Third-party Integrations
  └── 2.4 Auth System
        │                               │
        ▼                               ▼
Phase 4 (Business Modules)  ← Phụ thuộc Phase 2 + 3
  ├── 4.1 Order Management
  ├── 4.2 Product & Catalog
  └── 4.3 Financial & Tracking
        │
        ▼
Phase 5 (Developer Experience)
  ├── 5.1 Getting Started    ← Có thể làm sớm nếu cần onboard ngay
  ├── 5.2 Coding Standards
  ├── 5.3 How-to Guide       ← Phụ thuộc Phase 2 + 4
  └── 5.4 ADR
        │
        ▼
Phase 6 (Operations)         ← Làm cuối cùng
  ├── 6.1 Monitoring
  └── 6.2 Troubleshooting
```

> **Lưu ý:** Phase 2 và Phase 3 có thể thực hiện song song. Phase 5.1 (Getting Started) có thể ưu tiên làm sớm nếu đang có người mới cần onboard.

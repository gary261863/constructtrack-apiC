# ConstructTrack API
### Industrial Resource Management System

> A production-grade REST API for managing construction materials inventory with real-time stock alerts, full movement traceability, and consumption analytics.

Built with **NestJS · PostgreSQL · Prisma · Docker** following **Clean Architecture** principles.

---

## Features

| Feature | Description |
|---|---|
| 📦 **Dynamic Material Attributes** | Materials can be measured by weight (kg/ton), volume (m³/L) or count (units/boxes) |
| 🔄 **Full Traceability** | Every movement records who, what, when, which warehouse, project & cost center |
| 🚨 **Automatic Alerts** | Cron job checks inventory every 30 min and creates LOW_STOCK / OUT_OF_STOCK alerts |
| 📊 **Consumption Reports** | Date-range analytics per material, warehouse, project, and cost center |
| 🏗️ **Multi-Warehouse** | Manage multiple site warehouses with stock transfers |
| 💰 **Cost Tracking** | Material unit costs tracked per movement and aggregated per cost center |
| 🔐 **Role-Based Auth** | JWT + 5-level role hierarchy (SUPER_ADMIN → VIEWER) |
| 📚 **Swagger UI** | Interactive API docs at `/api/docs` |

---

## Tech Stack

```
NestJS 10          → Framework with modular architecture
PostgreSQL 16      → Relational database
Prisma 5           → Type-safe ORM with migrations
Docker Compose     → Local development environment
JWT + Passport     → Authentication & authorization
@nestjs/schedule   → Cron jobs for alert checking
Swagger/OpenAPI    → Auto-generated API documentation
class-validator    → Request DTO validation
```

---

## Architecture

```
src/
├── common/                    # Shared utilities
│   ├── decorators/            # @Public, @Roles, @CurrentUser
│   ├── filters/               # Global exception filter
│   ├── guards/                # JwtAuthGuard, RolesGuard
│   ├── interceptors/          # Unified response format
│   └── pipes/                 # Pagination DTO & helpers
│
├── config/                    # App configuration
├── prisma/                    # PrismaService (global)
│
└── modules/                   # Feature modules (Clean Architecture)
    ├── auth/
    │   ├── application/       # DTOs, use-cases (AuthService)
    │   └── infrastructure/    # JWT Strategy
    ├── materials/             # Material catalog + categories
    ├── warehouses/            # Warehouse management
    ├── inventory/             # Stock levels per warehouse
    ├── movements/             # Stock movements (traceability core)
    ├── alerts/                # Auto-alert system + cron job
    ├── reports/               # Consumption & analytics reports
    ├── projects/              # Projects + cost centers
    └── users/                 # User management
```

Each module follows the pattern:
```
module/
├── application/
│   ├── dtos/           → Input validation (class-validator)
│   └── use-cases/      → Business logic (Service)
├── infrastructure/     → External concerns (strategies, mappers)
├── module.controller.ts → HTTP layer
└── module.module.ts    → NestJS DI wiring
```

---

## Quick Start

### 1. Clone & Install
```bash
git clone <repo>
cd constructtrack-api
cp .env.example .env
npm install
```

### 2. Start Database
```bash
docker-compose up postgres -d
```

### 3. Run Migrations & Seed
```bash
npm run prisma:migrate
npm run prisma:seed
```

### 4. Start API
```bash
npm run start:dev
```

### 5. Open Swagger Docs
```
http://localhost:3000/api/docs
```

---

## Full Docker Setup
```bash
# Start everything (DB + pgAdmin + API)
docker-compose up -d

# View logs
docker-compose logs -f api

# Stop
docker-compose down
```

**pgAdmin** available at `http://localhost:5050`
- Email: `admin@constructtrack.com`
- Password: `admin`

---

## Test Credentials (after seed)

| Role | Email | Password |
|---|---|---|
| SUPER_ADMIN | admin@constructtrack.com | Admin123! |
| WAREHOUSE_MANAGER | manager@constructtrack.com | Manager123! |
| OPERATOR | operator@constructtrack.com | Operator123! |

---

## API Endpoints

### Auth
```
POST   /api/v1/auth/login           Login → get JWT token
POST   /api/v1/auth/register        Register new user
GET    /api/v1/auth/profile         Get own profile
```

### Materials
```
GET    /api/v1/materials                List with filters & pagination
POST   /api/v1/materials                Create material (with dynamic measurementType)
GET    /api/v1/materials/:id            Detail with inventory by warehouse
PATCH  /api/v1/materials/:id            Update
DELETE /api/v1/materials/:id            Soft delete
GET    /api/v1/materials/categories     List categories
POST   /api/v1/materials/categories     Create category
```

### Movements (Traceability Core)
```
POST   /api/v1/movements                Create movement (ENTRY/EXIT/TRANSFER/ADJUSTMENT/RETURN)
GET    /api/v1/movements                List with filters (materialId, warehouseId, projectId, dateFrom/To)
GET    /api/v1/movements/:id            Movement detail with full traceability chain
GET    /api/v1/movements/by-material/:id  Movements per material
GET    /api/v1/movements/by-project/:id   Movements per project
```

### Inventory
```
GET    /api/v1/inventory                Current stock (all warehouses)
GET    /api/v1/inventory/low-stock      Items below minimum threshold
GET    /api/v1/inventory/:id            Inventory detail with active alerts
PATCH  /api/v1/inventory/:id/thresholds Set min/max/reorder thresholds
```

### Alerts
```
GET    /api/v1/alerts                   List alerts (filter by status/type)
GET    /api/v1/alerts/summary           Active alert counts (dashboard widget)
POST   /api/v1/alerts/check             Manually trigger alert check
PATCH  /api/v1/alerts/:id/acknowledge   Acknowledge an alert
GET    /api/v1/alerts/rules             List alert rules
POST   /api/v1/alerts/rules             Create alert rule
DELETE /api/v1/alerts/rules/:id         Delete alert rule
```

### Reports
```
GET    /api/v1/reports/consumption      Consumption by date range (grouped by material & project)
GET    /api/v1/reports/stock-snapshot   Current stock snapshot with values
GET    /api/v1/reports/movement-history Full movement audit log for a period
GET    /api/v1/reports/cost-centers     Cost per cost center in a period
```

### Projects & Cost Centers
```
POST   /api/v1/projects                   Create project
GET    /api/v1/projects                   List projects
GET    /api/v1/projects/:id               Project detail with cost centers
POST   /api/v1/projects/cost-centers      Create cost center
GET    /api/v1/projects/cost-centers/list List cost centers (filter by projectId)
```

---

## Key Design Decisions

### Dynamic Measurement Types
Materials can be measured in three fundamentally different ways:
```typescript
enum MeasurementType {
  WEIGHT  // kg, ton, lb → cement, steel by weight
  VOLUME  // m³, L      → sand, gravel, liquids
  COUNT   // units       → rebar bars (with optional unitWeight/unitVolume)
}
```
This is stored in the `Material` model and validated on movements.

### Traceability Chain
Every `StockMovement` captures:
- **Who**: `requestedById` + `approvedById` (User)
- **What**: `materialId` + `quantity` + `unit`
- **From/To**: `warehouseId` + optional `destinationWarehouseId`
- **Why**: `projectId` + `costCenterId` + `referenceDoc` + `notes`
- **Stock snapshot**: `stockBefore` + `stockAfter` (immutable audit record)

### Auto-Alert System
The `AlertsService` runs a `@Cron(EVERY_30_MINUTES)` job that:
1. Loads all inventory records with their alert rules
2. Compares current stock against thresholds
3. Creates alerts if threshold crossed (avoids duplicates)
4. Auto-resolves alerts when stock recovers

### Role Hierarchy
```
SUPER_ADMIN (5) > ADMIN (4) > WAREHOUSE_MANAGER (3) > OPERATOR (2) > VIEWER (1)
```
Guards use numeric comparison so higher roles inherit lower-role permissions.

---

## Environment Variables

See `.env.example` for all available variables.

Key variables:
```bash
DATABASE_URL=postgresql://user:pass@localhost:5432/constructtrack_db
JWT_SECRET=your_secret_key
JWT_EXPIRES_IN=7d
ALERT_CHECK_INTERVAL_MINUTES=30
```

---

## License
MIT

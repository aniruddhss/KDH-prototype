# KDH PROJECT — Integrated Tender & Project Management System

Centralized internal web application for managing the complete KDH tender and project lifecycle:

`Tender Entry → EMD → Tender Results → EMD Release / Security Deposit → Work Order → 3A Documentation → Work Execution → Bills → Payments → Final Closure`

## Quick Start (Local Development)

1. Copy `.env.example` to `.env` and configure `DATABASE_URL` and `AUTH_SECRET`.
2. Install dependencies:
   ```bash
   pnpm install
   ```
3. Run Prisma migrations and seed roles, permissions, departments, and initial admin user:
   ```bash
   npx prisma migrate dev --name init
   npx prisma db seed
   ```
4. Start the development server:
   ```bash
   pnpm dev
   ```
5. Default seeded Admin login: `admin@kdhproject.local` / `Admin@12345` (change immediately in production).

## Production Deployment (Docker Compose + Caddy HTTPS)

1. Configure `.env` with production secrets (`DATABASE_URL`, `AUTH_SECRET`, `S3_*`, `SMTP_*`, `CRON_SECRET`, `DOMAIN_NAME`).
2. Start all services:
   ```bash
   docker compose up -d --build
   ```
3. Run database migrations inside the app container:
   ```bash
   docker compose exec nextjs-app npx prisma migrate deploy
   ```
4. Schedule daily deadline monitoring via host cron:
   ```cron
   0 8 * * * curl -fsS -X POST https://your-domain/api/cron/deadline-monitor -H "Authorization: Bearer $CRON_SECRET"
   ```

## Database Backups & Restore

- Automated daily compressed backups are written to `./backups/` by the `db-backup` container with 30-day retention.
- Sync `./backups/` to encrypted offsite storage (e.g. R2/S3 via `rclone` or `restic`).
- To test/restore a backup:
  ```bash
  ./docker/restore.sh ./backups/kdh_backup_YYYY-MM-DD_HH-MM-SS.sql.gz
  ```

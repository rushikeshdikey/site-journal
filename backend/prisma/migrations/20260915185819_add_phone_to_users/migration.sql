-- Add phone as required, globally unique.
-- Make email optional. Replace the (tenant_id, email) unique constraint with a
-- non-unique composite index on (tenant_id, email).

-- DropIndex
DROP INDEX IF EXISTS "users_tenantId_email_key";
DROP INDEX IF EXISTS "users_email_idx";

-- AlterTable
ALTER TABLE "users" ADD COLUMN "phone" TEXT NOT NULL;
ALTER TABLE "users" ALTER COLUMN "email" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");
CREATE INDEX "users_phone_idx" ON "users"("phone");
CREATE INDEX "users_tenant_id_email_idx" ON "users"("tenant_id", "email");

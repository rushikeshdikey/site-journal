-- CreateTable
CREATE TABLE "machinery_entries" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "site_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "machine" TEXT NOT NULL,
    "ownership" TEXT NOT NULL,
    "hours_worked" DECIMAL(18,4) NOT NULL DEFAULT 0,
    "idle_hours" DECIMAL(18,4) NOT NULL DEFAULT 0,
    "diesel_ltr" DECIMAL(18,4) NOT NULL DEFAULT 0,
    "remark" TEXT,
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "machinery_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "machinery_entries_tenant_id_site_id_date_idx" ON "machinery_entries"("tenant_id", "site_id", "date");

-- AddForeignKey
ALTER TABLE "machinery_entries" ADD CONSTRAINT "machinery_entries_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "machinery_entries" ADD CONSTRAINT "machinery_entries_site_id_fkey" FOREIGN KEY ("site_id") REFERENCES "sites"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "machinery_entries" ADD CONSTRAINT "machinery_entries_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

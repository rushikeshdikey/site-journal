-- CreateTable
CREATE TABLE "dpr_photos" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "dpr_id" UUID NOT NULL,
    "storage_key" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "content_type" TEXT NOT NULL,
    "caption" TEXT,
    "lat" DECIMAL(10,7),
    "lng" DECIMAL(10,7),
    "captured_at" TIMESTAMPTZ(6),
    "uploaded_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dpr_photos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "dpr_photos_tenant_id_dpr_id_idx" ON "dpr_photos"("tenant_id", "dpr_id");

-- AddForeignKey
ALTER TABLE "dpr_photos" ADD CONSTRAINT "dpr_photos_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dpr_photos" ADD CONSTRAINT "dpr_photos_dpr_id_fkey" FOREIGN KEY ("dpr_id") REFERENCES "dpr_reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dpr_photos" ADD CONSTRAINT "dpr_photos_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

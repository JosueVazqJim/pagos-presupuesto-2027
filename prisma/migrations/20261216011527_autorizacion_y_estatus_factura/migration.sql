/*
  Warnings:

  - You are about to drop the column `type` on the `payment_requests` table. All the data in the column will be lost.
  - Added the required column `invoice_status` to the `payment_requests` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "InvoiceStatus" AS ENUM ('REGISTRADA', 'PENDIENTE', 'NO_APLICA');

-- AlterEnum
ALTER TYPE "RequestStatus" ADD VALUE 'POR_AUTORIZAR';

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'SUPERVISOR';

-- AlterTable
ALTER TABLE "payment_requests" DROP COLUMN "type",
ADD COLUMN     "invoice_status" "InvoiceStatus" NOT NULL,
ALTER COLUMN "status" DROP DEFAULT;

-- AlterTable
ALTER TABLE "profiles" ADD COLUMN     "supervisor_id" UUID;

-- AlterTable
ALTER TABLE "suppliers" ALTER COLUMN "bank" DROP NOT NULL,
ALTER COLUMN "account_holder" DROP NOT NULL,
ALTER COLUMN "clabe" DROP NOT NULL;

-- DropEnum
DROP TYPE "RequestType";

-- CreateIndex
CREATE INDEX "profiles_supervisor_id_idx" ON "profiles"("supervisor_id");

-- AddForeignKey
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_supervisor_id_fkey" FOREIGN KEY ("supervisor_id") REFERENCES "profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

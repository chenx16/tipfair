-- AlterTable
ALTER TABLE "Shift" ADD COLUMN     "approvalKey" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Shift_approvalKey_key" ON "Shift"("approvalKey");


-- AlterTable
ALTER TABLE "PoolingRule" ADD COLUMN     "setAsidePercent" INTEGER,
ADD COLUMN     "setAsideStaffRoleId" TEXT;

-- AlterTable
ALTER TABLE "Shift" ADD COLUMN     "setAsidePercent" INTEGER;

-- AlterTable
ALTER TABLE "ShiftEntry" ADD COLUMN     "inSetAside" BOOLEAN NOT NULL DEFAULT false;

-- AddForeignKey
ALTER TABLE "PoolingRule" ADD CONSTRAINT "PoolingRule_setAsideStaffRoleId_fkey" FOREIGN KEY ("setAsideStaffRoleId") REFERENCES "StaffRole"("id") ON DELETE SET NULL ON UPDATE CASCADE;


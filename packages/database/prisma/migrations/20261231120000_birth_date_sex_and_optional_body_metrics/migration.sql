-- CreateEnum
CREATE TYPE "Sex" AS ENUM ('MALE', 'FEMALE');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "birth_date" DATE,
ADD COLUMN     "sex" "Sex";

-- AlterTable
ALTER TABLE "body_metrics" ALTER COLUMN "height_cm" DROP NOT NULL,
ALTER COLUMN "weight_kg" DROP NOT NULL;

-- AlterTable
ALTER TABLE "recorded_sets" ADD COLUMN "client_request_id" UUID;

-- CreateIndex
CREATE UNIQUE INDEX "uq_recorded_sets_user_client_request_id" ON "recorded_sets"("user_id", "client_request_id");

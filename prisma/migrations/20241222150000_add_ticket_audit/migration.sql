-- CreateEnum
CREATE TYPE "ticket_audit_action" AS ENUM ('CREATED', 'UPDATED', 'ASSIGNED', 'PRIORITY_CHANGED', 'STATUS_CHANGED');

-- CreateTable
CREATE TABLE "ticket_audit" (
    "id" UUID NOT NULL,
    "ticket_id" UUID NOT NULL,
    "actor_id" UUID,
    "action" "ticket_audit_action" NOT NULL,
    "field" TEXT,
    "previous_value" TEXT,
    "new_value" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ticket_audit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ticket_audit_ticket_id_created_at_idx" ON "ticket_audit"("ticket_id", "created_at");

-- AddForeignKey
ALTER TABLE "ticket_audit" ADD CONSTRAINT "ticket_audit_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_audit" ADD CONSTRAINT "ticket_audit_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

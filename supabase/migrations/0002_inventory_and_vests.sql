-- =============================================================================
-- TrackHub Enterprise — Migration 0002: Running Vest Package & Gear Inventory
-- Run via `npx prisma db push` OR paste into Supabase SQL Editor.
-- =============================================================================

ALTER TABLE "Order"
  ADD COLUMN IF NOT EXISTS "vestSize" TEXT NOT NULL DEFAULT 'M';

ALTER TABLE "Ticket"
  ADD COLUMN IF NOT EXISTS "vestSize" TEXT NOT NULL DEFAULT 'M',
  ADD COLUMN IF NOT EXISTS "vestCollected" BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS "vestCollectedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "vestIssuedById" TEXT REFERENCES "User"("id") ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS "InventoryItem" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT REFERENCES "Organization"("id") ON DELETE SET NULL,
  "eventId" TEXT REFERENCES "Event"("id") ON DELETE SET NULL,
  "name" TEXT NOT NULL,
  "category" TEXT NOT NULL DEFAULT 'VEST',
  "size" TEXT NOT NULL DEFAULT 'ONE_SIZE',
  "sku" TEXT NOT NULL UNIQUE,
  "quantityTotal" INTEGER NOT NULL DEFAULT 0,
  "quantityIssued" INTEGER NOT NULL DEFAULT 0,
  "quantityAvailable" INTEGER NOT NULL DEFAULT 0,
  "lowStockThreshold" INTEGER NOT NULL DEFAULT 10,
  "notes" TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "InventoryItem_category_size_idx" ON "InventoryItem"("category", "size");
CREATE INDEX IF NOT EXISTS "InventoryItem_organizationId_idx" ON "InventoryItem"("organizationId");
CREATE INDEX IF NOT EXISTS "InventoryItem_eventId_idx" ON "InventoryItem"("eventId");

CREATE TABLE IF NOT EXISTS "InventoryMovement" (
  "id" TEXT PRIMARY KEY,
  "itemId" TEXT NOT NULL REFERENCES "InventoryItem"("id") ON DELETE CASCADE,
  "ticketId" TEXT REFERENCES "Ticket"("id") ON DELETE SET NULL,
  "type" TEXT NOT NULL,
  "quantityDelta" INTEGER NOT NULL,
  "reason" TEXT NOT NULL DEFAULT '',
  "performedById" TEXT REFERENCES "User"("id") ON DELETE SET NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "InventoryMovement_itemId_idx" ON "InventoryMovement"("itemId");
CREATE INDEX IF NOT EXISTS "InventoryMovement_ticketId_idx" ON "InventoryMovement"("ticketId");

-- Lock down PostgREST RLS on new tables (Prisma uses service role / direct DB)
ALTER TABLE "InventoryItem" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "InventoryMovement" ENABLE ROW LEVEL SECURITY;

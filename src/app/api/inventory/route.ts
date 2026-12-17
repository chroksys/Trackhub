import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionUser } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

const VALID_CATEGORIES = ['VEST', 'BIB', 'MEDAL', 'TIMING_CHIP', 'ACCESSORY', 'OTHER'] as const;
const VALID_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'ONE_SIZE'] as const;

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user || !['ADMIN', 'ORGANIZER', 'GATE_STAFF'].includes(user.role)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const category = searchParams.get('category') || undefined;
  const orgScope =
    user.role === 'ORGANIZER' && user.organizationId
      ? { OR: [{ organizationId: user.organizationId }, { organizationId: null }] }
      : {};

  const items = await prisma.inventoryItem.findMany({
    where: {
      ...(category && VALID_CATEGORIES.includes(category as (typeof VALID_CATEGORIES)[number]) ? { category } : {}),
      ...orgScope,
    },
    include: {
      event: { select: { id: true, eventName: true } },
    },
    orderBy: [{ category: 'asc' }, { name: 'asc' }, { size: 'asc' }],
  });

  return NextResponse.json({ items });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || !['ADMIN', 'ORGANIZER'].includes(user.role)) {
    return NextResponse.json({ error: 'Admin or Organizer access required.' }, { status: 403 });
  }

  try {
    const body = await req.json();

    // One-click helper to initialize standard Running Vest sizes (XS - XXL)
    if (body.action === 'seed_vests') {
      const defaultQty = Math.max(0, Math.floor(Number(body.defaultQuantity ?? 50)));
      const eventId = body.eventId ? String(body.eventId).trim() : null;
      const vestSizes = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const;
      const created: string[] = [];

      for (const size of vestSizes) {
        const sku = eventId ? `VEST-${eventId.slice(-4).toUpperCase()}-${size}` : `VEST-${size}`;
        const existing = await prisma.inventoryItem.findUnique({ where: { sku } });
        if (!existing) {
          const item = await prisma.inventoryItem.create({
            data: {
              organizationId: user.organizationId || null,
              eventId,
              name: 'Official TrackHub Running Vest',
              category: 'VEST',
              size,
              sku,
              quantityTotal: defaultQty,
              quantityIssued: 0,
              quantityAvailable: defaultQty,
              lowStockThreshold: 10,
              notes: 'Included with athlete/event ticket package',
            },
          });
          if (defaultQty > 0) {
            await prisma.inventoryMovement.create({
              data: {
                itemId: item.id,
                type: 'RESTOCK',
                quantityDelta: defaultQty,
                reason: 'Initial running vest stock setup',
                performedById: user.id,
              },
            });
          }
          created.push(size);
        }
      }

      await logAudit({
        actorId: user.id,
        actorEmail: user.email,
        action: 'INVENTORY_SEEDED',
        entityType: 'InventoryItem',
        details: `Initialized running vest sizes (${created.join(', ') || 'already present'}) with ${defaultQty} units each`,
      });

      return NextResponse.json({ created, count: created.length }, { status: 201 });
    }

    const name = String(body.name || '').trim();
    if (name.length < 2) {
      return NextResponse.json({ error: 'Item name must be at least 2 characters.' }, { status: 400 });
    }

    const category = VALID_CATEGORIES.includes(body.category) ? body.category : 'VEST';
    const size = VALID_SIZES.includes(body.size) ? body.size : category === 'VEST' ? 'M' : 'ONE_SIZE';
    const quantity = Math.max(0, Math.floor(Number(body.quantity ?? 0)));
    const lowStockThreshold = Math.max(0, Math.floor(Number(body.lowStockThreshold ?? 10)));
    const eventId = body.eventId ? String(body.eventId).trim() : null;
    const notes = String(body.notes || '').trim();

    const baseSku =
      String(body.sku || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9-]/g, '') ||
      `${category}-${size}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

    const item = await prisma.$transaction(async (tx) => {
      const created = await tx.inventoryItem.create({
        data: {
          organizationId: user.organizationId || null,
          eventId,
          name,
          category,
          size,
          sku: baseSku,
          quantityTotal: quantity,
          quantityIssued: 0,
          quantityAvailable: quantity,
          lowStockThreshold,
          notes,
        },
      });

      if (quantity > 0) {
        await tx.inventoryMovement.create({
          data: {
            itemId: created.id,
            type: 'RESTOCK',
            quantityDelta: quantity,
            reason: 'Initial stock entry',
            performedById: user.id,
          },
        });
      }

      return created;
    });

    await logAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: 'INVENTORY_CREATED',
      entityType: 'InventoryItem',
      entityId: item.id,
      details: `Added ${item.name} (${item.category} / ${item.size}, SKU: ${item.sku}) — Qty: ${quantity}`,
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    const msg = (err as Error).message || 'Failed to add inventory item.';
    if (msg.includes('Unique constraint')) {
      return NextResponse.json({ error: 'An inventory item with that SKU already exists.' }, { status: 409 });
    }
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user || !['ADMIN', 'ORGANIZER'].includes(user.role)) {
    return NextResponse.json({ error: 'Admin or Organizer access required.' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const id = String(body.id || '').trim();
    const action = String(body.action || 'restock');
    const amount = Math.floor(Number(body.amount ?? 0));
    const reason = String(body.reason || '').trim();

    if (!id) {
      return NextResponse.json({ error: 'Inventory item ID is required.' }, { status: 400 });
    }

    const existing = await prisma.inventoryItem.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Inventory item not found.' }, { status: 404 });
    }
    if (user.role === 'ORGANIZER' && user.organizationId && existing.organizationId && existing.organizationId !== user.organizationId) {
      return NextResponse.json({ error: 'Forbidden: item belongs to another organization.' }, { status: 403 });
    }

    if (amount === 0) {
      return NextResponse.json({ error: 'Quantity change must be non-zero.' }, { status: 400 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "InventoryItem" WHERE id = ${id} FOR UPDATE`;
      const current = await tx.inventoryItem.findUnique({ where: { id } });
      if (!current) throw new Error('Inventory item not found.');

      let nextTotal = current.quantityTotal;
      let nextIssued = current.quantityIssued;
      let nextAvailable = current.quantityAvailable;
      let delta = amount;
      let moveType: 'RESTOCK' | 'ISSUE' | 'ADJUSTMENT' = 'RESTOCK';

      if (action === 'restock') {
        const addQty = Math.abs(amount);
        nextTotal += addQty;
        nextAvailable += addQty;
        delta = addQty;
        moveType = 'RESTOCK';
      } else if (action === 'issue') {
        const subQty = Math.abs(amount);
        if (current.quantityAvailable < subQty) {
          throw new Error(`Insufficient stock: only ${current.quantityAvailable} unit(s) available.`);
        }
        nextIssued += subQty;
        nextAvailable -= subQty;
        delta = -subQty;
        moveType = 'ISSUE';
      } else {
        // Direct stock adjustment
        nextAvailable = Math.max(0, current.quantityAvailable + amount);
        nextTotal = Math.max(nextIssued, current.quantityTotal + amount);
        moveType = 'ADJUSTMENT';
      }

      const saved = await tx.inventoryItem.update({
        where: { id },
        data: {
          quantityTotal: nextTotal,
          quantityIssued: nextIssued,
          quantityAvailable: nextAvailable,
        },
      });

      await tx.inventoryMovement.create({
        data: {
          itemId: id,
          type: moveType,
          quantityDelta: delta,
          reason: reason || (moveType === 'RESTOCK' ? 'Manual restock' : moveType === 'ISSUE' ? 'Manual gear handover' : 'Stock adjustment'),
          performedById: user.id,
        },
      });

      return saved;
    });

    await logAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: 'INVENTORY_UPDATED',
      entityType: 'InventoryItem',
      entityId: updated.id,
      details: `${action.toUpperCase()} ${updated.name} (${updated.size}) by ${amount} -> Available: ${updated.quantityAvailable}`,
    });

    return NextResponse.json({ item: updated });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message || 'Stock update failed.' }, { status: 400 });
  }
}

export async function DELETE(req: Request) {
  const user = await getSessionUser();
  if (!user || !['ADMIN', 'ORGANIZER'].includes(user.role)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id') || '';
  if (!id) return NextResponse.json({ error: 'Item ID required.' }, { status: 400 });

  try {
    const existing = await prisma.inventoryItem.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: 'Item not found.' }, { status: 404 });
    if (user.role === 'ORGANIZER' && user.organizationId && existing.organizationId && existing.organizationId !== user.organizationId) {
      return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
    }
    await prisma.inventoryItem.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch {
    return NextResponse.json({ error: 'Failed to delete inventory item.' }, { status: 400 });
  }
}

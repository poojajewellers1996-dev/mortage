import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/index.js';
import { partyLedgers, partyLedgerEntries } from '../db/schema.js';
import { eq, or, ilike, desc, asc, sql, and } from 'drizzle-orm';
import { authenticate } from '../middlewares/auth.middleware.js';
import { AuditService } from '../services/audit.service.js';

const partySchema = z.object({
  partyName: z.string().min(1, 'Party name is required').max(255),
  mobileNumber: z.string().max(30).optional().nullable(),
  notes: z.string().optional().nullable(),
  openingGoldWeight: z.union([z.number(), z.string()]).transform(v => Number(v) || 0),
  openingSilverWeight: z.union([z.number(), z.string()]).transform(v => Number(v) || 0),
});

const entrySchema = z.object({
  entryDate: z.string().default(() => new Date().toISOString().split('T')[0]),
  entryType: z.enum(['amount_rate_cut', 'metal_given', 'metal_added']),
  metalType: z.enum(['Gold', 'Silver']),
  amount: z.union([z.number(), z.string()]).optional().default(0).transform(v => Number(v) || 0),
  rateCut: z.union([z.number(), z.string()]).optional().default(0).transform(v => Number(v) || 0),
  rateUnit: z.enum(['per_1g', 'per_10g', 'per_1kg']).optional().default('per_1g'),
  weightGrams: z.union([z.number(), z.string()]).optional().default(0).transform(v => Number(v) || 0),
  remarks: z.string().optional().nullable(),
});

function computeWeightFromRateCut(
  amount: number,
  rateCut: number,
  rateUnit: 'per_1g' | 'per_10g' | 'per_1kg'
): number {
  if (amount <= 0 || rateCut <= 0) return 0;
  const divisor = rateUnit === 'per_10g' ? 10 : rateUnit === 'per_1kg' ? 1000 : 1;
  const ratePerGram = rateCut / divisor;
  if (ratePerGram <= 0) return 0;
  return Math.round((amount / ratePerGram) * 1000) / 1000;
}

async function recalculatePartyBalances(tx: any, partyId: string) {
  const [party] = await tx
    .select()
    .from(partyLedgers)
    .where(eq(partyLedgers.id, partyId))
    .limit(1);

  if (!party) return null;

  const entries = await tx
    .select()
    .from(partyLedgerEntries)
    .where(eq(partyLedgerEntries.partyId, partyId))
    .orderBy(asc(partyLedgerEntries.entryDate), asc(partyLedgerEntries.createdAt));

  let runningGold = parseFloat(String(party.openingGoldWeight || 0)) || 0;
  let runningSilver = parseFloat(String(party.openingSilverWeight || 0)) || 0;

  const entriesWithBalance = entries.map((e: any) => {
    const wt = parseFloat(String(e.weightGrams || 0)) || 0;
    const isAdd = e.entryType === 'metal_added';
    if (e.metalType === 'Silver') {
      runningSilver = isAdd ? runningSilver + wt : runningSilver - wt;
    } else {
      runningGold = isAdd ? runningGold + wt : runningGold - wt;
    }
    return {
      ...e,
      balanceAfterGold: runningGold.toFixed(3),
      balanceAfterSilver: runningSilver.toFixed(3),
    };
  });

  const [updatedParty] = await tx
    .update(partyLedgers)
    .set({
      currentGoldWeight: runningGold.toFixed(3),
      currentSilverWeight: runningSilver.toFixed(3),
      updatedAt: new Date(),
    })
    .where(eq(partyLedgers.id, partyId))
    .returning();

  return {
    party: updatedParty,
    entries: entriesWithBalance,
  };
}

export async function partyLedgerRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', authenticate);

  // GET /api/party-ledger - List all standalone party ledgers & summary stats
  fastify.get('/', async (request, reply) => {
    try {
      const query = request.query as { search?: string };

      let whereClause = undefined;
      if (query.search && query.search.trim()) {
        const term = `%${query.search.trim()}%`;
        whereClause = or(
          ilike(partyLedgers.partyName, term),
          ilike(partyLedgers.mobileNumber, term),
          ilike(partyLedgers.notes, term)
        );
      }

      const [parties, entryStats] = await Promise.all([
        db
          .select()
          .from(partyLedgers)
          .where(whereClause)
          .orderBy(desc(partyLedgers.updatedAt), asc(partyLedgers.partyName)),
        db
          .select({
            partyId: partyLedgerEntries.partyId,
            entriesCount: sql<number>`COUNT(*)::int`,
            totalAmountGiven: sql<number>`COALESCE(SUM(${partyLedgerEntries.amount}), 0)::double precision`,
          })
          .from(partyLedgerEntries)
          .groupBy(partyLedgerEntries.partyId),
      ]);

      const statsMap = new Map<string, { entriesCount: number; totalAmountGiven: number }>();
      for (const st of entryStats) {
        statsMap.set(st.partyId, {
          entriesCount: st.entriesCount || 0,
          totalAmountGiven: st.totalAmountGiven || 0,
        });
      }

      let totalOpeningGold = 0;
      let totalOpeningSilver = 0;
      let totalCurrentGold = 0;
      let totalCurrentSilver = 0;
      let totalAmountGiven = 0;

      const enriched = parties.map(p => {
        const st = statsMap.get(p.id) || { entriesCount: 0, totalAmountGiven: 0 };
        totalOpeningGold += parseFloat(String(p.openingGoldWeight || 0)) || 0;
        totalOpeningSilver += parseFloat(String(p.openingSilverWeight || 0)) || 0;
        totalCurrentGold += parseFloat(String(p.currentGoldWeight || 0)) || 0;
        totalCurrentSilver += parseFloat(String(p.currentSilverWeight || 0)) || 0;
        totalAmountGiven += st.totalAmountGiven;

        return {
          ...p,
          entriesCount: st.entriesCount,
          totalAmountGiven: st.totalAmountGiven.toFixed(2),
        };
      });

      return reply.send({
        success: true,
        data: enriched,
        summary: {
          totalParties: parties.length,
          totalOpeningGold: totalOpeningGold.toFixed(3),
          totalOpeningSilver: totalOpeningSilver.toFixed(3),
          totalCurrentGold: totalCurrentGold.toFixed(3),
          totalCurrentSilver: totalCurrentSilver.toFixed(3),
          totalAmountGiven: totalAmountGiven.toFixed(2),
        },
      });
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send({ success: false, error: 'Failed to load party ledgers' });
    }
  });

  // GET /api/party-ledger/:id - Get single party details + chronological ledger with running balances
  fastify.get('/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    try {
      const result = await recalculatePartyBalances(db, id);
      if (!result) {
        return reply.status(404).send({ success: false, error: 'Party ledger not found' });
      }

      return reply.send({
        success: true,
        data: {
          ...result.party,
          entries: result.entries.reverse(), // newest first for UI while keeping accurate running balances
        },
      });
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send({ success: false, error: 'Failed to fetch party ledger' });
    }
  });

  // POST /api/party-ledger - Create a new standalone party with opening gold/silver balance
  fastify.post('/', async (request, reply) => {
    const parse = partySchema.safeParse(request.body);
    if (!parse.success) {
      return reply.status(400).send({
        success: false,
        error: parse.error.errors[0]?.message || 'Validation failed',
      });
    }

    const data = parse.data;
    try {
      const openingGold = Number(data.openingGoldWeight || 0).toFixed(3);
      const openingSilver = Number(data.openingSilverWeight || 0).toFixed(3);
      const user = (request as any).user;

      const [created] = await db
        .insert(partyLedgers)
        .values({
          partyName: data.partyName.trim(),
          mobileNumber: data.mobileNumber ? data.mobileNumber.trim() : null,
          notes: data.notes ? data.notes.trim() : null,
          openingGoldWeight: openingGold,
          openingSilverWeight: openingSilver,
          currentGoldWeight: openingGold,
          currentSilverWeight: openingSilver,
          createdBy: user?.id || null,
        })
        .returning();

      void AuditService.log({
        userId: user?.id,
        action: 'CREATE_PARTY_LEDGER',
        entityName: 'party_ledgers',
        entityId: created.id,
        details: { partyName: created.partyName, openingGold, openingSilver },
        ipAddress: request.ip,
      });

      return reply.status(201).send({
        success: true,
        data: { ...created, entriesCount: 0, totalAmountGiven: '0.00' },
        message: `Party "${created.partyName}" created successfully!`,
      });
    } catch (err: any) {
      request.log.error(err);
      return reply.status(500).send({ success: false, error: err.message || 'Failed to create party' });
    }
  });

  // PUT /api/party-ledger/:id - Edit party details or opening balances & recalculate current balance
  fastify.put('/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const parse = partySchema.safeParse(request.body);
    if (!parse.success) {
      return reply.status(400).send({
        success: false,
        error: parse.error.errors[0]?.message || 'Validation failed',
      });
    }

    const data = parse.data;
    try {
      const existing = await db.select().from(partyLedgers).where(eq(partyLedgers.id, id)).limit(1);
      if (existing.length === 0) {
        return reply.status(404).send({ success: false, error: 'Party ledger not found' });
      }

      let updatedResult: any;
      await db.transaction(async tx => {
        await tx
          .update(partyLedgers)
          .set({
            partyName: data.partyName.trim(),
            mobileNumber: data.mobileNumber ? data.mobileNumber.trim() : null,
            notes: data.notes ? data.notes.trim() : null,
            openingGoldWeight: Number(data.openingGoldWeight || 0).toFixed(3),
            openingSilverWeight: Number(data.openingSilverWeight || 0).toFixed(3),
            updatedAt: new Date(),
          })
          .where(eq(partyLedgers.id, id));

        updatedResult = await recalculatePartyBalances(tx, id);
      });

      const user = (request as any).user;
      void AuditService.log({
        userId: user?.id,
        action: 'UPDATE_PARTY_LEDGER',
        entityName: 'party_ledgers',
        entityId: id,
        details: { partyName: data.partyName },
        ipAddress: request.ip,
      });

      return reply.send({
        success: true,
        data: updatedResult?.party,
        message: `Party "${data.partyName.trim()}" updated successfully!`,
      });
    } catch (err: any) {
      request.log.error(err);
      return reply.status(500).send({ success: false, error: err.message || 'Failed to update party' });
    }
  });

  // DELETE /api/party-ledger/:id - Delete a party ledger and its entries
  fastify.delete('/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    try {
      const existing = await db.select().from(partyLedgers).where(eq(partyLedgers.id, id)).limit(1);
      if (existing.length === 0) {
        return reply.status(404).send({ success: false, error: 'Party ledger not found' });
      }

      await db.delete(partyLedgers).where(eq(partyLedgers.id, id));

      const user = (request as any).user;
      void AuditService.log({
        userId: user?.id,
        action: 'DELETE_PARTY_LEDGER',
        entityName: 'party_ledgers',
        entityId: id,
        details: { partyName: existing[0].partyName },
        ipAddress: request.ip,
      });

      return reply.send({
        success: true,
        message: `Party "${existing[0].partyName}" deleted successfully.`,
      });
    } catch (err: any) {
      request.log.error(err);
      return reply.status(500).send({ success: false, error: err.message || 'Failed to delete party' });
    }
  });

  // POST /api/party-ledger/:id/entries - Add Rate Cut (Give Amount), Give Metal (Less), or Add Metal (+)
  fastify.post('/:id/entries', async (request, reply) => {
    const { id } = request.params as { id: string };
    const parse = entrySchema.safeParse(request.body);
    if (!parse.success) {
      return reply.status(400).send({
        success: false,
        error: parse.error.errors[0]?.message || 'Validation failed',
      });
    }

    const data = parse.data;

    let finalWeight = data.weightGrams;
    if (data.entryType === 'amount_rate_cut') {
      if (data.amount <= 0) {
        return reply.status(400).send({ success: false, error: 'Amount given must be greater than zero' });
      }
      if (data.rateCut <= 0 && finalWeight <= 0) {
        return reply.status(400).send({ success: false, error: 'Rate cut must be greater than zero' });
      }
      if (finalWeight <= 0) {
        finalWeight = computeWeightFromRateCut(data.amount, data.rateCut, data.rateUnit);
      }
    } else {
      if (finalWeight <= 0) {
        return reply.status(400).send({ success: false, error: 'Metal weight must be greater than zero' });
      }
    }

    if (finalWeight <= 0) {
      return reply.status(400).send({ success: false, error: 'Adjusted weight must be greater than zero' });
    }

    try {
      const existing = await db.select().from(partyLedgers).where(eq(partyLedgers.id, id)).limit(1);
      if (existing.length === 0) {
        return reply.status(404).send({ success: false, error: 'Party ledger not found' });
      }

      const user = (request as any).user;
      let createdEntry: any;
      let recalculated: any;

      await db.transaction(async tx => {
        const [inserted] = await tx
          .insert(partyLedgerEntries)
          .values({
            partyId: id,
            entryDate: data.entryDate,
            entryType: data.entryType,
            metalType: data.metalType,
            amount: data.entryType === 'amount_rate_cut' ? data.amount.toFixed(2) : '0.00',
            rateCut: data.entryType === 'amount_rate_cut' ? data.rateCut.toFixed(2) : '0.00',
            rateUnit: data.rateUnit,
            weightGrams: finalWeight.toFixed(3),
            remarks: data.remarks ? data.remarks.trim() : null,
            createdBy: user?.id || null,
          })
          .returning();

        createdEntry = inserted;
        recalculated = await recalculatePartyBalances(tx, id);
      });

      void AuditService.log({
        userId: user?.id,
        action: 'ADD_PARTY_LEDGER_ENTRY',
        entityName: 'party_ledger_entries',
        entityId: createdEntry.id,
        details: {
          partyId: id,
          entryType: data.entryType,
          metalType: data.metalType,
          amount: data.amount,
          rateCut: data.rateCut,
          weightGrams: finalWeight,
        },
        ipAddress: request.ip,
      });

      return reply.status(201).send({
        success: true,
        data: {
          entry: createdEntry,
          party: recalculated?.party,
          entries: recalculated?.entries ? [...recalculated.entries].reverse() : [],
        },
        message: 'Party ledger entry recorded and balance updated!',
      });
    } catch (err: any) {
      request.log.error(err);
      return reply.status(500).send({ success: false, error: err.message || 'Failed to record entry' });
    }
  });

  // PUT /api/party-ledger/:id/entries/:entryId - Edit entry & recalculate balances
  fastify.put('/:id/entries/:entryId', async (request, reply) => {
    const { id, entryId } = request.params as { id: string; entryId: string };
    const parse = entrySchema.safeParse(request.body);
    if (!parse.success) {
      return reply.status(400).send({
        success: false,
        error: parse.error.errors[0]?.message || 'Validation failed',
      });
    }

    const data = parse.data;
    let finalWeight = data.weightGrams;
    if (data.entryType === 'amount_rate_cut') {
      if (data.amount <= 0 || (data.rateCut <= 0 && finalWeight <= 0)) {
        return reply.status(400).send({ success: false, error: 'Valid amount and rate cut are required' });
      }
      if (finalWeight <= 0) {
        finalWeight = computeWeightFromRateCut(data.amount, data.rateCut, data.rateUnit);
      }
    } else if (finalWeight <= 0) {
      return reply.status(400).send({ success: false, error: 'Metal weight must be greater than zero' });
    }

    try {
      const existing = await db
        .select()
        .from(partyLedgerEntries)
        .where(and(eq(partyLedgerEntries.id, entryId), eq(partyLedgerEntries.partyId, id)))
        .limit(1);

      if (existing.length === 0) {
        return reply.status(404).send({ success: false, error: 'Entry not found' });
      }

      let recalculated: any;
      await db.transaction(async tx => {
        await tx
          .update(partyLedgerEntries)
          .set({
            entryDate: data.entryDate,
            entryType: data.entryType,
            metalType: data.metalType,
            amount: data.entryType === 'amount_rate_cut' ? data.amount.toFixed(2) : '0.00',
            rateCut: data.entryType === 'amount_rate_cut' ? data.rateCut.toFixed(2) : '0.00',
            rateUnit: data.rateUnit,
            weightGrams: finalWeight.toFixed(3),
            remarks: data.remarks ? data.remarks.trim() : null,
          })
          .where(eq(partyLedgerEntries.id, entryId));

        recalculated = await recalculatePartyBalances(tx, id);
      });

      return reply.send({
        success: true,
        data: {
          party: recalculated?.party,
          entries: recalculated?.entries ? [...recalculated.entries].reverse() : [],
        },
        message: 'Ledger entry updated and balance recalculated!',
      });
    } catch (err: any) {
      request.log.error(err);
      return reply.status(500).send({ success: false, error: err.message || 'Failed to update entry' });
    }
  });

  // DELETE /api/party-ledger/:id/entries/:entryId - Delete entry & recalculate balances
  fastify.delete('/:id/entries/:entryId', async (request, reply) => {
    const { id, entryId } = request.params as { id: string; entryId: string };
    try {
      const existing = await db
        .select()
        .from(partyLedgerEntries)
        .where(and(eq(partyLedgerEntries.id, entryId), eq(partyLedgerEntries.partyId, id)))
        .limit(1);

      if (existing.length === 0) {
        return reply.status(404).send({ success: false, error: 'Entry not found' });
      }

      let recalculated: any;
      await db.transaction(async tx => {
        await tx.delete(partyLedgerEntries).where(eq(partyLedgerEntries.id, entryId));
        recalculated = await recalculatePartyBalances(tx, id);
      });

      return reply.send({
        success: true,
        data: {
          party: recalculated?.party,
          entries: recalculated?.entries ? [...recalculated.entries].reverse() : [],
        },
        message: 'Ledger entry deleted and balance recalculated!',
      });
    } catch (err: any) {
      request.log.error(err);
      return reply.status(500).send({ success: false, error: err.message || 'Failed to delete entry' });
    }
  });
}

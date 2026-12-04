import { FastifyInstance } from 'fastify';
import { db } from '../db/index.js';
import { customers, pledges } from '../db/schema.js';
import { eq, sql, desc } from 'drizzle-orm';
import { authenticate } from '../middlewares/auth.middleware.js';
import { computePledgeStatus } from './pledge.routes.js';

async function fetchPledgeAggregates(todayStr: string) {
  const monthPrefix = todayStr.slice(0, 7);

  const [agg] = await db
    .select({
      totalActiveGirvi: sql<number>`COUNT(*) FILTER (WHERE ${pledges.status} NOT IN ('closed', 'cancelled'))::int`,
      totalClosedGirvi: sql<number>`COUNT(*) FILTER (WHERE ${pledges.status} = 'closed')::int`,
      totalLoanAmount: sql<number>`COALESCE(SUM(${pledges.totalLoanAmount}) FILTER (WHERE ${pledges.status} NOT IN ('closed', 'cancelled')), 0)::double precision`,
      totalJewelleryWeight: sql<number>`COALESCE(SUM(${pledges.totalNetWeight}) FILTER (WHERE ${pledges.status} NOT IN ('closed', 'cancelled')), 0)::double precision`,
      overduePledges: sql<number>`COUNT(*) FILTER (WHERE ${pledges.status} NOT IN ('closed', 'cancelled') AND ${pledges.dueDate} < ${todayStr}::date)::int`,
      pledgesDueToday: sql<number>`COUNT(*) FILTER (WHERE ${pledges.status} NOT IN ('closed', 'cancelled') AND ${pledges.dueDate} = ${todayStr}::date)::int`,
      pledgesDueThisMonth: sql<number>`COUNT(*) FILTER (WHERE ${pledges.status} NOT IN ('closed', 'cancelled') AND to_char(${pledges.dueDate}, 'YYYY-MM') = ${monthPrefix})::int`,
      totalGoldActivePledges: sql<number>`COUNT(*) FILTER (WHERE ${pledges.status} NOT IN ('closed', 'cancelled') AND COALESCE(${pledges.metalType}, 'Gold') = 'Gold')::int`,
      totalSilverActivePledges: sql<number>`COUNT(*) FILTER (WHERE ${pledges.status} NOT IN ('closed', 'cancelled') AND COALESCE(${pledges.metalType}, 'Gold') <> 'Gold')::int`,
      totalGoldWeight: sql<number>`COALESCE(SUM(${pledges.totalNetWeight}) FILTER (WHERE ${pledges.status} NOT IN ('closed', 'cancelled') AND COALESCE(${pledges.metalType}, 'Gold') = 'Gold'), 0)::double precision`,
      totalSilverWeight: sql<number>`COALESCE(SUM(${pledges.totalNetWeight}) FILTER (WHERE ${pledges.status} NOT IN ('closed', 'cancelled') AND COALESCE(${pledges.metalType}, 'Gold') <> 'Gold'), 0)::double precision`,
      totalGoldLoan: sql<number>`COALESCE(SUM(${pledges.totalLoanAmount}) FILTER (WHERE ${pledges.status} NOT IN ('closed', 'cancelled') AND COALESCE(${pledges.metalType}, 'Gold') = 'Gold'), 0)::double precision`,
      totalSilverLoan: sql<number>`COALESCE(SUM(${pledges.totalLoanAmount}) FILTER (WHERE ${pledges.status} NOT IN ('closed', 'cancelled') AND COALESCE(${pledges.metalType}, 'Gold') <> 'Gold'), 0)::double precision`,
      totalGoldPledges: sql<number>`COUNT(*) FILTER (WHERE COALESCE(${pledges.metalType}, 'Gold') = 'Gold')::int`,
      totalSilverPledges: sql<number>`COUNT(*) FILTER (WHERE COALESCE(${pledges.metalType}, 'Gold') <> 'Gold')::int`,
    })
    .from(pledges);

  return {
    totalActiveGirvi: agg?.totalActiveGirvi || 0,
    totalClosedGirvi: agg?.totalClosedGirvi || 0,
    totalLoanAmount: agg?.totalLoanAmount || 0,
    totalJewelleryWeight: agg?.totalJewelleryWeight || 0,
    overduePledges: agg?.overduePledges || 0,
    pledgesDueToday: agg?.pledgesDueToday || 0,
    pledgesDueThisMonth: agg?.pledgesDueThisMonth || 0,
    totalGoldActivePledges: agg?.totalGoldActivePledges || 0,
    totalSilverActivePledges: agg?.totalSilverActivePledges || 0,
    totalGoldWeight: agg?.totalGoldWeight || 0,
    totalSilverWeight: agg?.totalSilverWeight || 0,
    totalGoldLoan: agg?.totalGoldLoan || 0,
    totalSilverLoan: agg?.totalSilverLoan || 0,
    totalGoldPledges: agg?.totalGoldPledges || 0,
    totalSilverPledges: agg?.totalSilverPledges || 0,
  };
}

async function fetchMonthlyTrendData() {
  const now = new Date();
  const monthlyRegistrationsMap: Record<string, { count: number; loanAmount: number }> = {};
  let earliestKey = '';

  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = d.toISOString().slice(0, 7);
    if (!earliestKey) earliestKey = key;
    monthlyRegistrationsMap[key] = { count: 0, loanAmount: 0 };
  }

  const startDateStr = `${earliestKey}-01`;
  const monthKeyExpr = sql<string>`to_char(${pledges.pledgeDate}, 'YYYY-MM')`;

  const rows = await db
    .select({
      monthKey: monthKeyExpr,
      count: sql<number>`COUNT(*)::int`,
      loanAmount: sql<number>`COALESCE(SUM(${pledges.totalLoanAmount}), 0)::double precision`,
    })
    .from(pledges)
    .where(sql`${pledges.pledgeDate} >= ${startDateStr}::date`)
    .groupBy(monthKeyExpr);

  for (const r of rows) {
    if (monthlyRegistrationsMap[r.monthKey]) {
      monthlyRegistrationsMap[r.monthKey].count = r.count || 0;
      monthlyRegistrationsMap[r.monthKey].loanAmount = r.loanAmount || 0;
    }
  }

  return Object.entries(monthlyRegistrationsMap).map(([key, val]) => {
    const [year, month] = key.split('-');
    const dateObj = new Date(parseInt(year, 10), parseInt(month, 10) - 1, 1);
    return {
      month: dateObj.toLocaleString('default', { month: 'short' }),
      key,
      registrations: val.count,
      disbursements: val.loanAmount,
    };
  });
}

async function fetchRecentPledges() {
  const recentPledges = await db
    .select({
      pledge: pledges,
      customerName: customers.name,
      customerMobile: customers.mobileNumber,
    })
    .from(pledges)
    .leftJoin(customers, eq(pledges.customerId, customers.id))
    .orderBy(desc(pledges.createdAt))
    .limit(6);

  return recentPledges.map(r => ({
    ...r.pledge,
    status: computePledgeStatus(r.pledge.status, r.pledge.dueDate, r.pledge.closedDate),
    customerName: r.customerName,
    customerMobile: r.customerMobile,
  }));
}

export async function dashboardRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', authenticate);

  // GET /api/dashboard/overview (Combined summary + analytics in 1 fast call)
  fastify.get('/overview', async (request, reply) => {
    try {
      const todayStr = new Date().toISOString().split('T')[0];

      const [custCountRes, pledgeAgg, recentFormatted, monthlyTrend] = await Promise.all([
        db.select({ count: sql<number>`count(*)::int` }).from(customers),
        fetchPledgeAggregates(todayStr),
        fetchRecentPledges(),
        fetchMonthlyTrendData(),
      ]);

      const totalCustomers = custCountRes[0]?.count || 0;

      return reply.send({
        success: true,
        data: {
          summary: {
            totalCustomers,
            ...pledgeAgg,
            recentPledges: recentFormatted,
          },
          analytics: {
            monthlyTrend,
            statusDistribution: [
              { name: 'Active', value: pledgeAgg.totalActiveGirvi, color: '#0F1E36' },
              { name: 'Closed', value: pledgeAgg.totalClosedGirvi, color: '#10B981' },
              { name: 'Overdue', value: pledgeAgg.overduePledges, color: '#EF4444' },
            ],
          },
        },
      });
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send({ success: false, error: 'Failed to retrieve dashboard overview' });
    }
  });

  // GET /api/dashboard/summary
  fastify.get('/summary', async (request, reply) => {
    try {
      const todayStr = new Date().toISOString().split('T')[0];

      const [custCountRes, pledgeAgg, recentFormatted] = await Promise.all([
        db.select({ count: sql<number>`count(*)::int` }).from(customers),
        fetchPledgeAggregates(todayStr),
        fetchRecentPledges(),
      ]);

      const totalCustomers = custCountRes[0]?.count || 0;

      return reply.send({
        success: true,
        data: {
          totalCustomers,
          ...pledgeAgg,
          recentPledges: recentFormatted,
        },
      });
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send({ success: false, error: 'Failed to retrieve dashboard summary' });
    }
  });

  // GET /api/dashboard/analytics
  fastify.get('/analytics', async (request, reply) => {
    try {
      const todayStr = new Date().toISOString().split('T')[0];

      const [pledgeAgg, monthlyTrend] = await Promise.all([
        fetchPledgeAggregates(todayStr),
        fetchMonthlyTrendData(),
      ]);

      const statusDistribution = [
        { name: 'Active', value: pledgeAgg.totalActiveGirvi, color: '#0F1E36' },
        { name: 'Closed', value: pledgeAgg.totalClosedGirvi, color: '#10B981' },
        { name: 'Overdue', value: pledgeAgg.overduePledges, color: '#EF4444' },
      ];

      return reply.send({
        success: true,
        data: {
          monthlyTrend,
          statusDistribution,
        },
      });
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send({ success: false, error: 'Failed to retrieve analytics' });
    }
  });
}

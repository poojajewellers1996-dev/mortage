"use client";

import { DashboardAnalytics } from "@/types";
import { formatIndianCurrency } from "@/lib/number-to-words";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp } from "lucide-react";
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

interface DashboardChartsProps {
  analytics: DashboardAnalytics | null;
  totalActiveGirvi: number;
  totalClosedGirvi: number;
  overduePledges: number;
}

export function DashboardCharts({
  analytics,
  totalActiveGirvi,
  totalClosedGirvi,
  overduePledges,
}: DashboardChartsProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Monthly Registrations & Disbursements */}
      <Card className="rounded-2xl border-slate-200/90 shadow-sm lg:col-span-2">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-amber-600" />
            Monthly Girvi Registrations &amp; Disbursements
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-2">
          <div className="h-72 w-full">
            {analytics?.monthlyTrend && analytics.monthlyTrend.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.monthlyTrend}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="month" stroke="#64748B" fontSize={12} />
                  <YAxis stroke="#64748B" fontSize={12} />
                  <Tooltip
                    formatter={(val: any, name: string) => [
                      name === "disbursements" ? formatIndianCurrency(val) : val,
                      name === "disbursements" ? "Loan Amount" : "New Pledges",
                    ]}
                  />
                  <Legend />
                  <Bar
                    dataKey="registrations"
                    name="Pledges Count"
                    fill="#0F1E36"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="disbursements"
                    name="Disbursements (₹)"
                    fill="#D97706"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No trend data available yet
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Status Distribution Pie Chart */}
      <Card className="rounded-2xl border-slate-200/90 shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-bold text-slate-900">
            Vault Status Distribution
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-2 flex flex-col items-center">
          <div className="h-56 w-full">
            {analytics?.statusDistribution && (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={analytics.statusDistribution}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={75}
                    paddingAngle={3}
                  >
                    {analytics.statusDistribution.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="w-full text-center text-xs text-slate-500 pt-2 border-t border-slate-100">
            Active: <strong>{totalActiveGirvi}</strong> • Closed: <strong>{totalClosedGirvi}</strong> • Overdue: <strong>{overduePledges}</strong>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

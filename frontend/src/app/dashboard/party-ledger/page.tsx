"use client";

import React, { useState, useEffect, useMemo, Suspense } from "react";
import { PartyLedger } from "@/types";
import { api } from "@/lib/api";
import { formatIndianCurrency, formatWeight } from "@/lib/number-to-words";
import {
  PartyFormModal,
  PartyEntryModal,
  PartyStatementModal,
  DeletePartyModal,
} from "@/components/party-ledger/PartyLedgerModals";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";
import {
  BookOpen,
  Plus,
  Search,
  Scale,
  IndianRupee,
  ArrowDownRight,
  Eye,
  Pencil,
  Trash2,
  Users,
  Sparkles,
  ArrowUpDown,
} from "lucide-react";

type SortBy = "updatedAt" | "partyName" | "goldBalance" | "silverBalance";

function PartyLedgerPageInner() {
  const [parties, setParties] = useState<PartyLedger[]>([]);
  const [summary, setSummary] = useState({
    totalParties: 0,
    totalOpeningGold: "0.000",
    totalOpeningSilver: "0.000",
    totalCurrentGold: "0.000",
    totalCurrentSilver: "0.000",
    totalAmountGiven: "0.00",
  });
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortBy>("updatedAt");

  // Modals State
  const [isPartyFormOpen, setIsPartyFormOpen] = useState(false);
  const [editingParty, setEditingParty] = useState<PartyLedger | null>(null);

  const [entryModalState, setEntryModalState] = useState<{
    party: PartyLedger | null;
    mode: "amount_rate_cut" | "metal_given" | "metal_added";
  }>({ party: null, mode: "amount_rate_cut" });

  const [statementParty, setStatementParty] = useState<PartyLedger | null>(null);
  const [deletingParty, setDeletingParty] = useState<PartyLedger | null>(null);

  const fetchParties = (silent = false) => {
    if (!silent) setIsLoading(true);
    api
      .getPartyLedgers()
      .then((res) => {
        if (res.success) {
          setParties(res.data || []);
          if (res.summary) setSummary(res.summary);
        }
      })
      .catch((err) => {
        if (err?.statusCode === 404) {
          toast.error("Party Ledger backend API (/api/party-ledger) returned 404. Please check that Render backend has finished deploying the latest commit.");
        } else {
          toast.error(err.message || "Failed to load party ledgers.");
        }
      })
      .finally(() => {
        if (!silent) setIsLoading(false);
      });
  };

  useEffect(() => {
    fetchParties();
  }, []);

  // Recompute summary cards live whenever parties array updates
  const liveSummary = useMemo(() => {
    let totalCurrentGold = 0;
    let totalCurrentSilver = 0;
    let totalAmountGiven = 0;

    for (const p of parties) {
      totalCurrentGold += parseFloat(String(p.currentGoldWeight || 0)) || 0;
      totalCurrentSilver += parseFloat(String(p.currentSilverWeight || 0)) || 0;
      totalAmountGiven += parseFloat(String(p.totalAmountGiven || 0)) || 0;
    }

    return {
      totalParties: parties.length,
      totalCurrentGold: totalCurrentGold.toFixed(3),
      totalCurrentSilver: totalCurrentSilver.toFixed(3),
      totalAmountGiven: totalAmountGiven.toFixed(2),
    };
  }, [parties]);

  const filteredAndSortedParties = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? parties.filter(
          (p) =>
            p.partyName.toLowerCase().includes(q) ||
            (p.mobileNumber && p.mobileNumber.toLowerCase().includes(q)) ||
            (p.notes && p.notes.toLowerCase().includes(q))
        )
      : [...parties];

    return filtered.sort((a, b) => {
      if (sortBy === "partyName") {
        return a.partyName.localeCompare(b.partyName);
      }
      if (sortBy === "goldBalance") {
        return (
          (parseFloat(String(b.currentGoldWeight || 0)) || 0) -
          (parseFloat(String(a.currentGoldWeight || 0)) || 0)
        );
      }
      if (sortBy === "silverBalance") {
        return (
          (parseFloat(String(b.currentSilverWeight || 0)) || 0) -
          (parseFloat(String(a.currentSilverWeight || 0)) || 0)
        );
      }
      return new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime();
    });
  }, [parties, searchQuery, sortBy]);

  const syncUpdatedPartyInList = (updated: PartyLedger) => {
    setParties((prev) => prev.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)));
    if (statementParty && statementParty.id === updated.id) {
      setStatementParty((prev) => (prev ? { ...prev, ...updated } : null));
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/90">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 shadow-xs">
              <BookOpen className="h-5 w-5" />
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Party Ledger (पार्टी खाता)
            </h2>
            <Badge variant="outline" className="bg-slate-100 text-slate-700 border-slate-300 text-[10px] font-bold">
              Reference Only • Standalone
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Track party-wise Opening &amp; Current Gold/Silver balances, Amount Rate Cuts, and Metal Given adjustments
          </p>
        </div>

        <Button
          variant="gold"
          size="sm"
          onClick={() => {
            setEditingParty(null);
            setIsPartyFormOpen(true);
          }}
          className="gap-2 font-bold shadow-md shadow-amber-500/20 self-start sm:self-center"
        >
          <Plus className="h-4 w-4" />
          <span>Make New Party</span>
        </Button>
      </div>

      {/* Summary Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="rounded-2xl border-slate-200/90 shadow-sm p-4 bg-white">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Total Parties
            </span>
            <div className="p-2 rounded-xl bg-blue-50 text-blue-700">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">
            {liveSummary.totalParties}
          </p>
          <span className="text-[10px] text-slate-400">Independent reference accounts</span>
        </Card>

        <Card className="rounded-2xl border-amber-300 bg-gradient-to-br from-amber-500/10 via-amber-50 to-amber-100/40 shadow-sm p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-amber-900 uppercase tracking-wider">
              🪙 Current Gold Balance
            </span>
            <div className="p-2 rounded-xl bg-amber-500 text-slate-950 shadow-xs">
              <Scale className="h-4 w-4" />
            </div>
          </div>
          <p className="text-xl sm:text-2xl font-black text-amber-950 font-mono mt-2">
            {formatWeight(liveSummary.totalCurrentGold)}
          </p>
          <span className="text-[10px] text-amber-800 font-semibold">
            Remaining Gold across all parties
          </span>
        </Card>

        <Card className="rounded-2xl border-slate-300 bg-gradient-to-br from-slate-100/90 via-slate-50 to-slate-200/50 shadow-sm p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
              🥈 Current Silver Balance
            </span>
            <div className="p-2 rounded-xl bg-slate-800 text-white shadow-xs">
              <Scale className="h-4 w-4" />
            </div>
          </div>
          <p className="text-xl sm:text-2xl font-black text-slate-900 font-mono mt-2">
            {formatWeight(liveSummary.totalCurrentSilver)}
          </p>
          <span className="text-[10px] text-slate-600 font-semibold">
            Remaining Silver across all parties
          </span>
        </Card>

        <Card className="rounded-2xl border-emerald-200 bg-emerald-50/40 shadow-sm p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider">
              Amount Given (Rate Cut)
            </span>
            <div className="p-2 rounded-xl bg-emerald-100 text-emerald-800">
              <IndianRupee className="h-4 w-4" />
            </div>
          </div>
          <p className="text-xl sm:text-2xl font-black text-emerald-950 mt-2">
            {formatIndianCurrency(liveSummary.totalAmountGiven)}
          </p>
          <span className="text-[10px] text-emerald-700 font-medium">
            Total cash paid for metal rate cuts
          </span>
        </Card>
      </div>

      {/* Search & Filter Bar */}
      <Card className="rounded-2xl border-slate-200/90 shadow-sm">
        <CardContent className="p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search party name, mobile, or notes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 bg-slate-50/60"
            />
          </div>

          <div className="flex items-center gap-2">
            <ArrowUpDown className="h-4 w-4 text-slate-500 shrink-0" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortBy)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
            >
              <option value="updatedAt">Recently Updated</option>
              <option value="partyName">Party Name (A–Z)</option>
              <option value="goldBalance">Gold Balance (High–Low)</option>
              <option value="silverBalance">Silver Balance (High–Low)</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Party Ledger Table */}
      <Card className="rounded-2xl border-slate-200/90 shadow-sm overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Party Details</th>
                  <th className="px-4 py-3 text-right">Opening Gold</th>
                  <th className="px-4 py-3 text-right">Opening Silver</th>
                  <th className="px-4 py-3 text-right">Current Gold Bal.</th>
                  <th className="px-4 py-3 text-right">Current Silver Bal.</th>
                  <th className="px-4 py-3 text-right">Amt Given (₹)</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-xs text-slate-500">
                      <div className="flex flex-col items-center gap-2">
                        <div className="h-6 w-6 animate-spin rounded-full border-3 border-amber-600 border-t-transparent" />
                        <span>Loading Party Ledgers...</span>
                      </div>
                    </td>
                  </tr>
                ) : filteredAndSortedParties.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-14 text-center">
                      <div className="flex flex-col items-center gap-2 max-w-md mx-auto">
                        <Sparkles className="h-8 w-8 text-amber-500" />
                        <p className="text-sm font-bold text-slate-800">
                          {searchQuery ? "No matching parties found" : "No Party Ledgers Created Yet"}
                        </p>
                        <p className="text-xs text-slate-500">
                          Click <strong>Make New Party</strong> to set an Opening Balance in Gold &amp; Silver, record Amount Rate Cuts, or deduct Metal Given.
                        </p>
                        {!searchQuery && (
                          <Button
                            variant="gold"
                            size="sm"
                            onClick={() => {
                              setEditingParty(null);
                              setIsPartyFormOpen(true);
                            }}
                            className="mt-2 gap-1.5 font-bold"
                          >
                            <Plus className="h-4 w-4" />
                            <span>Make New Party</span>
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredAndSortedParties.map((p) => {
                    const curGold = parseFloat(String(p.currentGoldWeight || 0)) || 0;
                    const curSilver = parseFloat(String(p.currentSilverWeight || 0)) || 0;

                    return (
                      <tr
                        key={p.id}
                        className="hover:bg-amber-50/30 transition-colors"
                      >
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => setStatementParty(p)}
                            className="text-left group cursor-pointer"
                          >
                            <span className="font-bold text-slate-900 group-hover:text-amber-700 transition-colors block">
                              {p.partyName}
                            </span>
                            <span className="text-[11px] text-slate-500 block">
                              {p.mobileNumber ? `${p.mobileNumber} • ` : ""}
                              {p.entriesCount || 0} {(p.entriesCount || 0) === 1 ? "entry" : "entries"}
                              {p.notes ? ` • ${p.notes}` : ""}
                            </span>
                          </button>
                        </td>

                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-600">
                          {formatWeight(p.openingGoldWeight)}
                        </td>

                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-600">
                          {formatWeight(p.openingSilverWeight)}
                        </td>

                        <td className="px-4 py-3 text-right font-mono">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-lg text-xs font-black ${
                              curGold < 0
                                ? "bg-rose-100 text-rose-700"
                                : curGold === 0
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-amber-100 text-amber-950"
                            }`}
                          >
                            {formatWeight(curGold)}
                          </span>
                        </td>

                        <td className="px-4 py-3 text-right font-mono">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-lg text-xs font-black ${
                              curSilver < 0
                                ? "bg-rose-100 text-rose-700"
                                : curSilver === 0
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-slate-200 text-slate-900"
                            }`}
                          >
                            {formatWeight(curSilver)}
                          </span>
                        </td>

                        <td className="px-4 py-3 text-right font-mono text-xs font-bold text-emerald-800">
                          {formatIndianCurrency(p.totalAmountGiven || 0)}
                        </td>

                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1 flex-wrap">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setEntryModalState({ party: p, mode: "amount_rate_cut" })
                              }
                              className="h-7 px-2 text-[11px] font-bold text-amber-800 border-amber-300 bg-amber-50/70 hover:bg-amber-100 gap-1"
                              title="Give Amount & Rate Cut"
                            >
                              <IndianRupee className="h-3 w-3" />
                              <span>Give ₹</span>
                            </Button>

                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setEntryModalState({ party: p, mode: "metal_given" })
                              }
                              className="h-7 px-2 text-[11px] font-bold text-slate-800 border-slate-300 hover:bg-slate-100 gap-1"
                              title="Give Metal (Less from Balance)"
                            >
                              <ArrowDownRight className="h-3 w-3" />
                              <span>Give Metal</span>
                            </Button>

                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setStatementParty(p)}
                              className="h-7 px-2 text-xs text-slate-700 hover:bg-slate-100 gap-1"
                              title="View Full Ledger / Passbook"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span className="hidden xl:inline">Ledger</span>
                            </Button>

                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditingParty(p);
                                setIsPartyFormOpen(true);
                              }}
                              className="h-7 px-1.5 text-amber-700 hover:bg-amber-100/60"
                              title="Edit Party / Opening Balance"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>

                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setDeletingParty(p)}
                              className="h-7 px-1.5 text-rose-600 hover:bg-rose-50"
                              title="Delete Party"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* MODALS */}
      <PartyStatementModal
        isOpen={!!statementParty}
        party={statementParty}
        onClose={() => setStatementParty(null)}
        onQuickEntry={(p, mode) => setEntryModalState({ party: p, mode })}
        onEditParty={(p) => {
          setEditingParty(p);
          setIsPartyFormOpen(true);
        }}
        onPartyUpdated={(updated) => {
          syncUpdatedPartyInList(updated);
        }}
      />

      <PartyFormModal
        isOpen={isPartyFormOpen}
        party={editingParty}
        onClose={() => {
          setIsPartyFormOpen(false);
          setEditingParty(null);
        }}
        onSuccess={(savedParty, isEdit) => {
          if (isEdit) {
            syncUpdatedPartyInList(savedParty);
          } else {
            setParties((prev) => [savedParty, ...prev]);
          }
        }}
      />

      <PartyEntryModal
        isOpen={!!entryModalState.party}
        party={entryModalState.party}
        initialMode={entryModalState.mode}
        onClose={() => setEntryModalState({ party: null, mode: "amount_rate_cut" })}
        onSuccess={(updatedParty) => {
          syncUpdatedPartyInList(updatedParty);
          fetchParties(true);
        }}
      />

      <DeletePartyModal
        isOpen={!!deletingParty}
        party={deletingParty}
        onClose={() => setDeletingParty(null)}
        onSuccess={(deletedId) => {
          setParties((prev) => prev.filter((p) => p.id !== deletedId));
          if (statementParty?.id === deletedId) setStatementParty(null);
        }}
      />
    </div>
  );
}

export default function PartyLedgerPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-96 items-center justify-center">
          <div className="flex flex-col items-center space-y-3">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-amber-600 border-t-transparent" />
            <p className="text-sm text-slate-500 font-medium">Loading Party Ledger...</p>
          </div>
        </div>
      }
    >
      <PartyLedgerPageInner />
    </Suspense>
  );
}

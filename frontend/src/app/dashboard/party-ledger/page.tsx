"use client";

import React, { useState, useEffect, useMemo, Suspense } from "react";
import { PartyLedger, PartyLedgerEntry } from "@/types";
import { api } from "@/lib/api";
import { formatIndianCurrency, formatWeight } from "@/lib/number-to-words";
import {
  PartyFormModal,
  PartyEntryModal,
  DeletePartyModal,
  formatRateUnitLabel,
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
  ArrowUpRight,
  ArrowLeft,
  ChevronRight,
  Pencil,
  Trash2,
  Users,
  Sparkles,
  ArrowUpDown,
  Printer,
} from "lucide-react";

type SortBy = "updatedAt" | "partyName" | "goldBalance" | "silverBalance" | "amountBalance";
type EntryMode = "amount_rate_cut" | "amount_bill_add" | "metal_given" | "metal_added";

function PartyLedgerPageInner() {
  const [parties, setParties] = useState<PartyLedger[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortBy>("updatedAt");

  // Selected party workspace (null = show party names list)
  const [selectedParty, setSelectedParty] = useState<PartyLedger | null>(null);
  const [selectedEntries, setSelectedEntries] = useState<PartyLedgerEntry[]>([]);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [deletingEntryId, setDeletingEntryId] = useState<string | null>(null);

  // Modals State
  const [isPartyFormOpen, setIsPartyFormOpen] = useState(false);
  const [editingParty, setEditingParty] = useState<PartyLedger | null>(null);

  const [entryModalState, setEntryModalState] = useState<{
    isOpen: boolean;
    mode: EntryMode;
    editingEntry: PartyLedgerEntry | null;
  }>({ isOpen: false, mode: "amount_rate_cut", editingEntry: null });

  const [deletingParty, setDeletingParty] = useState<PartyLedger | null>(null);

  const fetchParties = (silent = false) => {
    if (!silent) setIsLoading(true);
    api
      .getPartyLedgers()
      .then((res) => {
        if (res.success) {
          setParties(res.data || []);
        }
      })
      .catch((err) => {
        if (err?.statusCode === 404) {
          toast.error("Party Ledger backend API (/api/party-ledger) returned 404.");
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

  const openPartyWorkspace = (party: PartyLedger) => {
    setSelectedParty(party);
    setSelectedEntries([]);
    setIsLoadingDetail(true);

    api
      .getPartyLedger(party.id)
      .then((res) => {
        if (res.success && res.data) {
          setSelectedParty(res.data);
          setSelectedEntries(res.data.entries || []);
          setParties((prev) =>
            prev.map((p) => (p.id === res.data.id ? { ...p, ...res.data } : p))
          );
        }
      })
      .catch((err) => {
        toast.error(err.message || "Failed to load party details.");
      })
      .finally(() => setIsLoadingDetail(false));
  };

  const liveSummary = useMemo(() => {
    let totalCurrentGold = 0;
    let totalCurrentSilver = 0;
    let totalCurrentAmount = 0;

    for (const p of parties) {
      totalCurrentGold += parseFloat(String(p.currentGoldWeight || 0)) || 0;
      totalCurrentSilver += parseFloat(String(p.currentSilverWeight || 0)) || 0;
      totalCurrentAmount += parseFloat(String(p.currentAmountBalance || 0)) || 0;
    }

    return {
      totalParties: parties.length,
      totalCurrentGold: totalCurrentGold.toFixed(3),
      totalCurrentSilver: totalCurrentSilver.toFixed(3),
      totalCurrentAmount: totalCurrentAmount.toFixed(2),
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
      if (sortBy === "amountBalance") {
        return (
          (parseFloat(String(b.currentAmountBalance || 0)) || 0) -
          (parseFloat(String(a.currentAmountBalance || 0)) || 0)
        );
      }
      return (
        new Date(b.updatedAt || b.createdAt).getTime() -
        new Date(a.updatedAt || a.createdAt).getTime()
      );
    });
  }, [parties, searchQuery, sortBy]);

  const handleDeleteEntry = async (entryId: string) => {
    if (!selectedParty) return;
    setDeletingEntryId(entryId);
    try {
      const res = await api.deletePartyLedgerEntry(selectedParty.id, entryId);
      if (res.success && res.data) {
        toast.success("Entry deleted and balance recalculated!");
        setSelectedParty(res.data.party);
        setSelectedEntries(res.data.entries || []);
        setParties((prev) =>
          prev.map((p) => (p.id === res.data.party.id ? { ...p, ...res.data.party } : p))
        );
        fetchParties(true);
      } else {
        toast.error((res as any).error || "Failed to delete entry.");
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to delete entry.");
    } finally {
      setDeletingEntryId(null);
    }
  };

  /* ------------------------------------------------------------------------ */
  /* SELECTED PARTY LEDGER WORKSPACE VIEW                                     */
  /* ------------------------------------------------------------------------ */
  if (selectedParty) {
    const curGold = parseFloat(String(selectedParty.currentGoldWeight || 0)) || 0;
    const curSilver = parseFloat(String(selectedParty.currentSilverWeight || 0)) || 0;
    const curAmount = parseFloat(String(selectedParty.currentAmountBalance || 0)) || 0;

    return (
      <div className="space-y-6 pb-12">
        {/* Top Bar with Back Button */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-200/90">
          <div className="flex items-start sm:items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setSelectedParty(null);
                setSelectedEntries([]);
                fetchParties(true);
              }}
              className="gap-1.5 font-semibold shrink-0 no-print"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>All Parties</span>
            </Button>

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                  {selectedParty.partyName}
                </h2>
                {selectedParty.mobileNumber && (
                  <Badge variant="outline" className="font-mono text-xs bg-slate-100 text-slate-700">
                    {selectedParty.mobileNumber}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {selectedParty.notes || "Standalone Party Reference Ledger • Gold & Silver Balance"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap no-print">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setEditingParty(selectedParty);
                setIsPartyFormOpen(true);
              }}
              className="gap-1.5 text-xs font-semibold text-amber-800 border-amber-300 hover:bg-amber-50"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Edit Opening</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => window.print()}
              className="gap-1.5 text-xs font-semibold"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDeletingParty(selectedParty)}
              className="gap-1.5 text-xs font-semibold text-rose-600 border-rose-200 hover:bg-rose-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete Party</span>
            </Button>
          </div>
        </div>

        {/* Balance Cards (Opening + Current Gold, Silver, Amount) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="rounded-2xl border-amber-300 bg-gradient-to-br from-amber-500/10 via-amber-50 to-amber-100/60 p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-900">
                🪙 Current Gold Balance
              </span>
              <span className="text-[10px] font-mono text-amber-800">
                Opening: {formatWeight(selectedParty.openingGoldWeight)}
              </span>
            </div>
            <p
              className={`text-2xl font-black font-mono mt-1.5 ${
                curGold < 0 ? "text-rose-600" : "text-amber-950"
              }`}
            >
              {formatWeight(curGold)}
            </p>
          </Card>

          <Card className="rounded-2xl border-slate-300 bg-gradient-to-br from-slate-100 to-slate-200/70 p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-700">
                🥈 Current Silver Balance
              </span>
              <span className="text-[10px] font-mono text-slate-600">
                Opening: {formatWeight(selectedParty.openingSilverWeight)}
              </span>
            </div>
            <p
              className={`text-2xl font-black font-mono mt-1.5 ${
                curSilver < 0 ? "text-rose-600" : "text-slate-950"
              }`}
            >
              {formatWeight(curSilver)}
            </p>
          </Card>

          <Card className="rounded-2xl border-sky-200 bg-gradient-to-br from-sky-50 to-indigo-50/70 p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-sky-900">
                ₹ Current Amount Balance
              </span>
              <span className="text-[10px] font-mono text-sky-700">
                Opening: {formatIndianCurrency(selectedParty.openingAmountBalance || 0)}
              </span>
            </div>
            <p
              className={`text-2xl font-black font-mono mt-1.5 ${
                curAmount < 0 ? "text-rose-600" : "text-sky-950"
              }`}
            >
              {formatIndianCurrency(curAmount)}
            </p>
          </Card>
        </div>

        {/* Transaction Entry Bar (Given / Taken / Rate Cut / Amount Bill) */}
        <Card className="rounded-2xl border-slate-200/90 shadow-sm no-print">
          <CardContent className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Record Entry for {selectedParty.partyName}
              </h3>
              <p className="text-xs text-slate-500">
                Choose whether you gave amount, took an amount bill (+ add), gave metal, or took metal
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() =>
                  setEntryModalState({
                    isOpen: true,
                    mode: "amount_rate_cut",
                    editingEntry: null,
                  })
                }
                className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs gap-1.5 shadow-sm"
              >
                <IndianRupee className="h-3.5 w-3.5" />
                <span>Give Amount (Rate Cut)</span>
              </Button>

              <Button
                type="button"
                size="sm"
                onClick={() =>
                  setEntryModalState({
                    isOpen: true,
                    mode: "amount_bill_add",
                    editingEntry: null,
                  })
                }
                className="bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs gap-1.5 shadow-sm"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Amount Bill (+ Add)</span>
              </Button>

              <Button
                type="button"
                size="sm"
                onClick={() =>
                  setEntryModalState({
                    isOpen: true,
                    mode: "metal_given",
                    editingEntry: null,
                  })
                }
                className="bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs gap-1.5 shadow-sm"
              >
                <ArrowDownRight className="h-3.5 w-3.5" />
                <span>Metal Given (Less)</span>
              </Button>

              <Button
                type="button"
                size="sm"
                onClick={() =>
                  setEntryModalState({
                    isOpen: true,
                    mode: "metal_added",
                    editingEntry: null,
                  })
                }
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs gap-1.5 shadow-sm"
              >
                <ArrowUpRight className="h-3.5 w-3.5" />
                <span>Metal Taken (+ Add)</span>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Passbook Entries Table */}
        <Card className="rounded-2xl border-slate-200/90 shadow-sm overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Passbook / Transaction History ({selectedEntries.length}{" "}
              {selectedEntries.length === 1 ? "entry" : "entries"})
            </span>
          </div>

          <CardContent className="p-0">
            {isLoadingDetail ? (
              <div className="py-12 flex flex-col items-center justify-center space-y-2">
                <div className="h-7 w-7 animate-spin rounded-full border-3 border-amber-600 border-t-transparent" />
                <p className="text-xs text-slate-500">Loading ledger entries...</p>
              </div>
            ) : selectedEntries.length === 0 ? (
              <div className="py-14 text-center space-y-2">
                <Sparkles className="h-8 w-8 text-amber-500 mx-auto" />
                <p className="text-sm font-bold text-slate-800">No transactions yet</p>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Use <strong>Give Amount (Rate Cut)</strong>, <strong>Metal Given (Less)</strong>, or{" "}
                  <strong>Metal Taken (+ Add)</strong> above to update this party&apos;s Gold &amp; Silver balance.
                </p>
              </div>
            ) : (
              (() => {
                const tally = selectedEntries.reduce(
                  (acc, entry) => {
                    const wt = parseFloat(String(entry.weightGrams || 0)) || 0;
                    const amt = parseFloat(String(entry.amount || 0)) || 0;
                    const isDirectAmount =
                      (entry.entryType === "amount_rate_cut" || entry.entryType === "amount_bill_add") &&
                      (entry.metalType === "Amount" || wt === 0);
                    const isAdd =
                      entry.entryType === "metal_added" || entry.entryType === "amount_bill_add";

                    if (isDirectAmount) {
                      if (isAdd) acc.inAmount += amt;
                      else acc.outAmount += amt;
                    } else if (entry.metalType === "Silver") {
                      if (isAdd) acc.inSilver += wt;
                      else acc.outSilver += wt;
                    } else {
                      if (isAdd) acc.inGold += wt;
                      else acc.outGold += wt;
                    }
                    return acc;
                  },
                  { inGold: 0, inSilver: 0, inAmount: 0, outGold: 0, outSilver: 0, outAmount: 0 }
                );

                return (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase text-slate-600">
                        <tr>
                          <th className="py-3 px-4">Date</th>
                          <th className="py-3 px-3">Particulars</th>
                          <th className="py-3 px-3 text-center">Metal / Type</th>
                          <th className="py-3 px-3 text-right">Rate / Purity</th>
                          <th className="py-3 px-4 text-right bg-emerald-50/70 text-emerald-900 border-x border-emerald-100">
                            Incoming (+)
                          </th>
                          <th className="py-3 px-4 text-right bg-rose-50/70 text-rose-900 border-r border-rose-100">
                            Outgoing (-)
                          </th>
                          <th className="py-3 px-3 text-right">Remaining Bal.</th>
                          <th className="py-3 px-3">Remarks</th>
                          <th className="py-3 px-4 text-center no-print">Edit / Del</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {selectedEntries.map((entry) => {
                          const wt = parseFloat(String(entry.weightGrams || 0)) || 0;
                          const isDirectAmount =
                            (entry.entryType === "amount_rate_cut" ||
                              entry.entryType === "amount_bill_add") &&
                            (entry.metalType === "Amount" || wt === 0);
                          const isAdd =
                            entry.entryType === "metal_added" ||
                            entry.entryType === "amount_bill_add";
                          const formattedValue = isDirectAmount
                            ? formatIndianCurrency(entry.amount)
                            : formatWeight(entry.weightGrams);

                          return (
                            <tr key={entry.id} className="hover:bg-slate-50/80 transition-colors">
                              <td className="py-3 px-4 font-mono text-slate-700 whitespace-nowrap">
                                {entry.entryDate}
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">
                                {entry.entryType === "amount_bill_add" ? (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-sky-900">
                                    {isDirectAmount ? "Amount Bill (+ ₹)" : "Amount Bill + Rate Cut"}
                                  </span>
                                ) : entry.entryType === "amount_rate_cut" ? (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900">
                                    {isDirectAmount ? "Direct ₹ Paid" : "Amount + Rate Cut"}
                                  </span>
                                ) : entry.entryType === "metal_given" ? (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-900">
                                    Metal Given
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                    Metal Taken
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-3 text-center">
                                {isDirectAmount ? (
                                  <Badge
                                    variant="outline"
                                    className="bg-sky-50 text-sky-900 border-sky-300 text-[10px]"
                                  >
                                    ₹ Amount
                                  </Badge>
                                ) : entry.metalType === "Silver" ? (
                                  <Badge
                                    variant="outline"
                                    className="bg-slate-100 text-slate-800 border-slate-300 text-[10px]"
                                  >
                                    🥈 Silver
                                  </Badge>
                                ) : (
                                  <Badge
                                    variant="outline"
                                    className="bg-amber-50 text-amber-900 border-amber-300 text-[10px]"
                                  >
                                    🪙 Gold
                                  </Badge>
                                )}
                              </td>
                              <td className="py-3 px-3 text-right font-mono text-[11px] text-slate-600 whitespace-nowrap">
                                {!isDirectAmount &&
                                (entry.entryType === "amount_rate_cut" ||
                                  entry.entryType === "amount_bill_add")
                                  ? `${formatIndianCurrency(entry.amount)} @ ${formatIndianCurrency(entry.rateCut)} ${formatRateUnitLabel(entry.rateUnit)}`
                                  : entry.grossWeight && entry.purityPercent
                                  ? `${formatWeight(entry.grossWeight)} × ${parseFloat(String(entry.purityPercent)).toFixed(2)}%`
                                  : "—"}
                              </td>

                              {/* INCOMING (+) COLUMN */}
                              <td className="py-3 px-4 text-right font-mono font-black whitespace-nowrap bg-emerald-50/35 border-x border-emerald-100/80 text-emerald-700">
                                {isAdd ? `+ ${formattedValue}` : <span className="text-slate-300 font-normal">—</span>}
                              </td>

                              {/* OUTGOING (-) COLUMN */}
                              <td className="py-3 px-4 text-right font-mono font-black whitespace-nowrap bg-rose-50/35 border-r border-rose-100/80 text-rose-600">
                                {!isAdd ? `- ${formattedValue}` : <span className="text-slate-300 font-normal">—</span>}
                              </td>

                              <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                                {isDirectAmount
                                  ? formatIndianCurrency(entry.balanceAfterAmount ?? 0)
                                  : entry.metalType === "Silver"
                                  ? `Ag: ${formatWeight(entry.balanceAfterSilver ?? 0)}`
                                  : `Au: ${formatWeight(entry.balanceAfterGold ?? 0)}`}
                              </td>
                              <td className="py-3 px-3 text-slate-600 italic max-w-[180px] truncate">
                                {entry.remarks || "—"}
                              </td>
                              <td className="py-3 px-4 text-center no-print">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEntryModalState({
                                        isOpen: true,
                                        mode: entry.entryType,
                                        editingEntry: entry,
                                      })
                                    }
                                    className="p-1.5 rounded text-amber-700 hover:bg-amber-100 transition-colors cursor-pointer"
                                    title="Edit Entry"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={deletingEntryId === entry.id}
                                    onClick={() => handleDeleteEntry(entry.id)}
                                    className="p-1.5 rounded text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-50"
                                    title="Delete Entry"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot className="bg-slate-50 border-t-2 border-slate-200 font-mono text-xs font-bold">
                        <tr>
                          <td colSpan={4} className="py-3 px-4 text-right uppercase tracking-wider text-[11px] text-slate-700">
                            Tally Totals (कुल जोड़):
                          </td>
                          <td className="py-3 px-4 text-right bg-emerald-50/70 border-x border-emerald-200 text-emerald-800 space-y-0.5">
                            {tally.inAmount > 0 && (
                              <div className="whitespace-nowrap">+ {formatIndianCurrency(tally.inAmount)}</div>
                            )}
                            {tally.inGold > 0 && (
                              <div className="whitespace-nowrap">Au: + {formatWeight(tally.inGold)}</div>
                            )}
                            {tally.inSilver > 0 && (
                              <div className="whitespace-nowrap">Ag: + {formatWeight(tally.inSilver)}</div>
                            )}
                            {tally.inAmount === 0 && tally.inGold === 0 && tally.inSilver === 0 && "—"}
                          </td>
                          <td className="py-3 px-4 text-right bg-rose-50/70 border-r border-rose-200 text-rose-700 space-y-0.5">
                            {tally.outAmount > 0 && (
                              <div className="whitespace-nowrap">- {formatIndianCurrency(tally.outAmount)}</div>
                            )}
                            {tally.outGold > 0 && (
                              <div className="whitespace-nowrap">Au: - {formatWeight(tally.outGold)}</div>
                            )}
                            {tally.outSilver > 0 && (
                              <div className="whitespace-nowrap">Ag: - {formatWeight(tally.outSilver)}</div>
                            )}
                            {tally.outAmount === 0 && tally.outGold === 0 && tally.outSilver === 0 && "—"}
                          </td>
                          <td className="py-3 px-3 text-right text-slate-900 space-y-0.5">
                            {curAmount !== 0 && (
                              <div className="whitespace-nowrap text-sky-900">{formatIndianCurrency(curAmount)}</div>
                            )}
                            {curGold !== 0 && (
                              <div className="whitespace-nowrap text-amber-900">Au: {formatWeight(curGold)}</div>
                            )}
                            {curSilver !== 0 && (
                              <div className="whitespace-nowrap text-slate-800">Ag: {formatWeight(curSilver)}</div>
                            )}
                          </td>
                          <td colSpan={2} className="py-3 px-3 text-[11px] font-sans font-normal text-slate-500">
                            Opening + Incoming − Outgoing
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                );
              })()
            )}
          </CardContent>
        </Card>

        {/* Modals for Selected Party */}
        <PartyFormModal
          isOpen={isPartyFormOpen}
          party={editingParty}
          onClose={() => {
            setIsPartyFormOpen(false);
            setEditingParty(null);
          }}
          onSuccess={(savedParty) => {
            setSelectedParty(savedParty);
            setParties((prev) =>
              prev.map((p) => (p.id === savedParty.id ? { ...p, ...savedParty } : p))
            );
            openPartyWorkspace(savedParty);
          }}
        />

        <PartyEntryModal
          isOpen={entryModalState.isOpen}
          party={selectedParty}
          initialMode={entryModalState.mode}
          editingEntry={entryModalState.editingEntry}
          onClose={() =>
            setEntryModalState({ isOpen: false, mode: "amount_rate_cut", editingEntry: null })
          }
          onSuccess={(updatedParty, updatedEntries) => {
            setSelectedParty(updatedParty);
            setSelectedEntries(updatedEntries);
            setParties((prev) =>
              prev.map((p) => (p.id === updatedParty.id ? { ...p, ...updatedParty } : p))
            );
            fetchParties(true);
          }}
        />

        <DeletePartyModal
          isOpen={!!deletingParty}
          party={deletingParty}
          onClose={() => setDeletingParty(null)}
          onSuccess={(deletedId) => {
            setParties((prev) => prev.filter((p) => p.id !== deletedId));
            setSelectedParty(null);
            setSelectedEntries([]);
          }}
        />
      </div>
    );
  }

  /* ------------------------------------------------------------------------ */
  /* PARTY NAMES DIRECTORY VIEW (CLICK PARTY NAME TO OPEN & ENTER DETAILS)    */
  /* ------------------------------------------------------------------------ */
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
            <Badge
              variant="outline"
              className="bg-slate-100 text-slate-700 border-slate-300 text-[10px] font-bold"
            >
              Reference Only • Standalone
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Click any party name below to view Gold &amp; Silver balances and record given / taken details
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

        <Card className="rounded-2xl border-sky-200 bg-sky-50/40 shadow-sm p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-sky-900 uppercase tracking-wider">
              ₹ Current Amount Balance
            </span>
            <div className="p-2 rounded-xl bg-sky-100 text-sky-800">
              <IndianRupee className="h-4 w-4" />
            </div>
          </div>
          <p className="text-xl sm:text-2xl font-black text-sky-950 font-mono mt-2">
            {formatIndianCurrency(liveSummary.totalCurrentAmount)}
          </p>
          <span className="text-[10px] text-sky-700 font-medium">
            Remaining ₹ Bill balance across parties
          </span>
        </Card>
      </div>

      {/* Search & Sort Bar */}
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
              <option value="amountBalance">₹ Amount Balance (High–Low)</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Clean Party Names List (Click any row to enter details) */}
      <Card className="rounded-2xl border-slate-200/90 shadow-sm overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3.5">Party Name</th>
                  <th className="px-4 py-3.5 text-right">Opening Gold</th>
                  <th className="px-4 py-3.5 text-right">Opening Silver</th>
                  <th className="px-4 py-3.5 text-right">Current Gold Bal.</th>
                  <th className="px-4 py-3.5 text-right">Current Silver Bal.</th>
                  <th className="px-4 py-3.5 text-right">Current Amt Bal. (₹)</th>
                  <th className="px-4 py-3.5 text-right w-12"></th>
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
                          Click <strong>Make New Party</strong> to create a party, then click on the party name to manage balances.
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
                    const curAmt = parseFloat(String(p.currentAmountBalance || 0)) || 0;

                    return (
                      <tr
                        key={p.id}
                        onClick={() => openPartyWorkspace(p)}
                        className="group hover:bg-amber-50/50 transition-colors cursor-pointer"
                      >
                        <td className="px-5 py-3.5">
                          <span className="font-bold text-slate-900 group-hover:text-amber-700 transition-colors block text-sm">
                            {p.partyName}
                          </span>
                          <span className="text-[11px] text-slate-500 block">
                            {p.mobileNumber ? `${p.mobileNumber} • ` : ""}
                            {p.entriesCount || 0} {(p.entriesCount || 0) === 1 ? "entry" : "entries"}
                            {p.notes ? ` • ${p.notes}` : ""}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-600">
                          {formatWeight(p.openingGoldWeight)}
                        </td>

                        <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-600">
                          {formatWeight(p.openingSilverWeight)}
                        </td>

                        <td className="px-4 py-3.5 text-right font-mono">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-black ${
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

                        <td className="px-4 py-3.5 text-right font-mono">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-black ${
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

                        <td className="px-4 py-3.5 text-right font-mono">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-black ${
                              curAmt < 0
                                ? "bg-rose-100 text-rose-700"
                                : curAmt === 0
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-sky-100 text-sky-900"
                            }`}
                          >
                            {formatIndianCurrency(curAmt)}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 text-right text-slate-400 group-hover:text-amber-600 transition-colors">
                          <ChevronRight className="h-4 w-4 ml-auto" />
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

      {/* Make New Party Modal */}
      <PartyFormModal
        isOpen={isPartyFormOpen}
        party={editingParty}
        onClose={() => {
          setIsPartyFormOpen(false);
          setEditingParty(null);
        }}
        onSuccess={(savedParty) => {
          setParties((prev) => [savedParty, ...prev]);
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

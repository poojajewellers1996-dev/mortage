"use client";

import React, { useState, useEffect, useMemo } from "react";
import { PartyLedger, PartyLedgerEntry } from "@/types";
import { api } from "@/lib/api";
import { formatIndianCurrency, formatWeight } from "@/lib/number-to-words";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  BookOpen,
  X,
  Plus,
  Coins,
  Scale,
  User,
  Phone,
  Pencil,
  Trash2,
  AlertTriangle,
  IndianRupee,
  ArrowDownRight,
  ArrowUpRight,
  Printer,
  Calendar,
  Save,
  Sparkles,
} from "lucide-react";

type RateUnit = "per_1g" | "per_10g" | "per_1kg";
type EntryType = "amount_rate_cut" | "metal_given" | "metal_added";
type MetalType = "Gold" | "Silver";

function formatRateUnitLabel(unit?: string): string {
  if (unit === "per_10g") return "/ 10g";
  if (unit === "per_1kg") return "/ 1kg";
  return "/ 1g";
}

/* -------------------------------------------------------------------------- */
/* 1. NEW / EDIT PARTY MODAL (WITH OPENING GOLD & SILVER BALANCE)             */
/* -------------------------------------------------------------------------- */
interface PartyFormModalProps {
  isOpen: boolean;
  party?: PartyLedger | null;
  onClose: () => void;
  onSuccess: (party: PartyLedger, isEdit: boolean) => void;
}

export function PartyFormModal({ isOpen, party, onClose, onSuccess }: PartyFormModalProps) {
  const isEdit = !!party;
  const [partyName, setPartyName] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [openingGoldWeight, setOpeningGoldWeight] = useState("0");
  const [openingSilverWeight, setOpeningSilverWeight] = useState("0");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (party) {
        setPartyName(party.partyName || "");
        setMobileNumber(party.mobileNumber || "");
        setNotes(party.notes || "");
        setOpeningGoldWeight(String(party.openingGoldWeight ?? "0"));
        setOpeningSilverWeight(String(party.openingSilverWeight ?? "0"));
      } else {
        setPartyName("");
        setMobileNumber("");
        setNotes("");
        setOpeningGoldWeight("");
        setOpeningSilverWeight("");
      }
    }
  }, [isOpen, party]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partyName.trim()) {
      toast.error("Please enter the Party Name.");
      return;
    }

    const goldVal = parseFloat(openingGoldWeight || "0");
    const silverVal = parseFloat(openingSilverWeight || "0");
    if (isNaN(goldVal) || isNaN(silverVal)) {
      toast.error("Please enter valid opening balance weights.");
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        partyName: partyName.trim(),
        mobileNumber: mobileNumber.trim() || undefined,
        notes: notes.trim() || undefined,
        openingGoldWeight: goldVal,
        openingSilverWeight: silverVal,
      };

      const res = isEdit && party
        ? await api.updatePartyLedger(party.id, payload)
        : await api.createPartyLedger(payload);

      if (res.success && res.data) {
        toast.success(res.message || (isEdit ? "Party updated!" : "New party created!"));
        onSuccess(res.data, isEdit);
        onClose();
      } else {
        toast.error((res as any).error || "Failed to save party.");
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to save party.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#0B1326] via-[#142240] to-[#1D3158] p-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center">
              <BookOpen className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h3 className="font-bold text-base">
                {isEdit ? "Edit Party & Opening Balance" : "Make New Party (नई पार्टी जोड़ें)"}
              </h3>
              <p className="text-[11px] text-slate-300">
                Standalone Gold &amp; Silver reference balance • Not linked to Girvi
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-300 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="partyName" className="text-xs font-bold uppercase text-slate-700">
              Party Name (पार्टी का नाम) <span className="text-rose-500">*</span>
            </Label>
            <div className="relative">
              <User className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                id="partyName"
                placeholder="e.g. Shree Laxmi Bullion / Rajesh Karigar"
                value={partyName}
                onChange={(e) => setPartyName(e.target.value)}
                className="pl-9 font-semibold"
                autoFocus
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="partyMobile" className="text-xs font-bold uppercase text-slate-700">
                Mobile Number (Optional)
              </Label>
              <div className="relative">
                <Phone className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  id="partyMobile"
                  placeholder="e.g. 9876543210"
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="partyNotes" className="text-xs font-bold uppercase text-slate-700">
                Reference / Notes (Optional)
              </Label>
              <Input
                id="partyNotes"
                placeholder="e.g. Zaveri Bazaar Bullion"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          {/* Opening Balance Gold & Silver */}
          <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-950 flex items-center gap-1.5">
                <Scale className="h-4 w-4 text-amber-600" />
                Opening Balance (प्रारंभिक शेष)
              </span>
              <span className="text-[10px] font-semibold text-amber-700">In Grams (g)</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="openingGold" className="text-xs font-bold text-amber-900">
                  🪙 Opening Gold (g)
                </Label>
                <Input
                  id="openingGold"
                  type="number"
                  step="0.001"
                  placeholder="0.000"
                  value={openingGoldWeight}
                  onChange={(e) => setOpeningGoldWeight(e.target.value)}
                  className="bg-white border-amber-300 font-mono font-bold text-amber-950"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="openingSilver" className="text-xs font-bold text-slate-800">
                  🥈 Opening Silver (g)
                </Label>
                <Input
                  id="openingSilver"
                  type="number"
                  step="0.001"
                  placeholder="0.000"
                  value={openingSilverWeight}
                  onChange={(e) => setOpeningSilverWeight(e.target.value)}
                  className="bg-white border-slate-300 font-mono font-bold text-slate-900"
                />
              </div>
            </div>

            {isEdit && (
              <p className="text-[11px] text-amber-800 bg-white/80 border border-amber-200/80 rounded-lg px-2.5 py-1.5">
                Updating opening balance automatically recalculates this party&apos;s current remaining Gold &amp; Silver balance across all recorded entries.
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="gold"
              size="sm"
              disabled={isSubmitting}
              className="gap-1.5 font-bold px-4"
            >
              <Save className="h-4 w-4" />
              <span>{isSubmitting ? "Saving..." : isEdit ? "Save Changes" : "Create Party"}</span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. PARTY ENTRY MODAL (GIVE AMOUNT + RATE CUT / GIVE METAL LESS / ADD)      */
/* -------------------------------------------------------------------------- */
interface PartyEntryModalProps {
  isOpen: boolean;
  party: PartyLedger | null;
  initialMode?: EntryType;
  editingEntry?: PartyLedgerEntry | null;
  onClose: () => void;
  onSuccess: (updatedParty: PartyLedger, updatedEntries: PartyLedgerEntry[]) => void;
}

export function PartyEntryModal({
  isOpen,
  party,
  initialMode = "amount_rate_cut",
  editingEntry = null,
  onClose,
  onSuccess,
}: PartyEntryModalProps) {
  const isEdit = !!editingEntry;

  const [entryType, setEntryType] = useState<EntryType>(initialMode);
  const [metalType, setMetalType] = useState<MetalType>("Gold");
  const [entryDate, setEntryDate] = useState("");
  const [amount, setAmount] = useState("");
  const [rateCut, setRateCut] = useState("");
  const [rateUnit, setRateUnit] = useState<RateUnit>("per_1g");
  const [weightGrams, setWeightGrams] = useState("");
  const [isWeightManuallyEdited, setIsWeightManuallyEdited] = useState(false);
  const [remarks, setRemarks] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const today = new Date().toISOString().split("T")[0];

    if (editingEntry) {
      setEntryType(editingEntry.entryType);
      setMetalType(editingEntry.metalType);
      setEntryDate(editingEntry.entryDate || today);
      setAmount(
        editingEntry.entryType === "amount_rate_cut" ? String(editingEntry.amount || "") : ""
      );
      setRateCut(
        editingEntry.entryType === "amount_rate_cut" ? String(editingEntry.rateCut || "") : ""
      );
      setRateUnit((editingEntry.rateUnit as RateUnit) || "per_1g");
      setWeightGrams(String(editingEntry.weightGrams || ""));
      setIsWeightManuallyEdited(true);
      setRemarks(editingEntry.remarks || "");
    } else {
      setEntryType(initialMode);
      setMetalType("Gold");
      setEntryDate(today);
      setAmount("");
      setRateCut("");
      setRateUnit("per_1g");
      setWeightGrams("");
      setIsWeightManuallyEdited(false);
      setRemarks("");
    }
  }, [isOpen, initialMode, editingEntry]);

  // Auto-calculate adjusted metal weight when Amount Given or Rate Cut changes
  useEffect(() => {
    if (entryType !== "amount_rate_cut" || isWeightManuallyEdited) return;
    const amt = parseFloat(amount || "0");
    const rate = parseFloat(rateCut || "0");
    if (amt > 0 && rate > 0) {
      const divisor = rateUnit === "per_10g" ? 10 : rateUnit === "per_1kg" ? 1000 : 1;
      const ratePerGram = rate / divisor;
      if (ratePerGram > 0) {
        const calcWeight = (amt / ratePerGram).toFixed(3);
        setWeightGrams(calcWeight);
        return;
      }
    }
    setWeightGrams("");
  }, [entryType, amount, rateCut, rateUnit, isWeightManuallyEdited]);

  const currentGold = parseFloat(String(party?.currentGoldWeight || 0)) || 0;
  const currentSilver = parseFloat(String(party?.currentSilverWeight || 0)) || 0;
  const activeCurrentBalance = metalType === "Gold" ? currentGold : currentSilver;
  const enteredWeight = parseFloat(weightGrams || "0") || 0;

  // If editing an existing entry of the same metal, exclude its old impact for accurate live preview
  const baseBalanceForPreview = useMemo(() => {
    if (!editingEntry || editingEntry.metalType !== metalType) {
      return activeCurrentBalance;
    }
    const oldWt = parseFloat(String(editingEntry.weightGrams || 0)) || 0;
    return editingEntry.entryType === "metal_added"
      ? activeCurrentBalance - oldWt
      : activeCurrentBalance + oldWt;
  }, [editingEntry, metalType, activeCurrentBalance]);

  const projectedBalance =
    entryType === "metal_added"
      ? baseBalanceForPreview + enteredWeight
      : baseBalanceForPreview - enteredWeight;

  if (!isOpen || !party) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const amtNum = parseFloat(amount || "0");
    const rateNum = parseFloat(rateCut || "0");
    const wtNum = parseFloat(weightGrams || "0");

    if (entryType === "amount_rate_cut") {
      if (isNaN(amtNum) || amtNum <= 0) {
        toast.error("Please enter the Amount Given (₹).");
        return;
      }
      if ((isNaN(rateNum) || rateNum <= 0) && (isNaN(wtNum) || wtNum <= 0)) {
        toast.error("Please enter the Rate Cut (₹) to calculate metal weight.");
        return;
      }
      if (isNaN(wtNum) || wtNum <= 0) {
        toast.error("Final adjusted metal weight must be greater than zero.");
        return;
      }
    } else {
      if (isNaN(wtNum) || wtNum <= 0) {
        toast.error("Please enter a valid metal weight in grams.");
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const payload = {
        entryDate,
        entryType,
        metalType,
        amount: entryType === "amount_rate_cut" ? amtNum : 0,
        rateCut: entryType === "amount_rate_cut" ? rateNum : 0,
        rateUnit,
        weightGrams: wtNum,
        remarks: remarks.trim() || undefined,
      };

      const res =
        isEdit && editingEntry
          ? await api.updatePartyLedgerEntry(party.id, editingEntry.id, payload)
          : await api.addPartyLedgerEntry(party.id, payload);

      if (res.success && res.data) {
        toast.success(res.message || "Balance updated successfully!");
        onSuccess(res.data.party, res.data.entries);
        onClose();
      } else {
        toast.error((res as any).error || "Failed to save entry.");
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to save entry.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 my-6">
        {/* Header */}
        <div
          className={`p-4 text-white flex items-center justify-between ${
            entryType === "amount_rate_cut"
              ? "bg-gradient-to-r from-amber-600 via-amber-700 to-amber-800"
              : entryType === "metal_given"
              ? "bg-gradient-to-r from-slate-800 via-slate-900 to-slate-950"
              : "bg-gradient-to-r from-emerald-600 via-emerald-700 to-emerald-800"
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
              {entryType === "amount_rate_cut" ? (
                <IndianRupee className="w-5 h-5 text-white" />
              ) : (
                <Scale className="w-5 h-5 text-white" />
              )}
            </div>
            <div>
              <h3 className="font-bold text-base">
                {isEdit ? "Edit Ledger Entry" : party.partyName}
              </h3>
              <p className="text-[11px] text-white/85">
                Current Balance: Gold {formatWeight(currentGold)} • Silver {formatWeight(currentSilver)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/80 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Entry Type Tabs */}
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => {
                setEntryType("amount_rate_cut");
                setIsWeightManuallyEdited(false);
              }}
              className={`px-2.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                entryType === "amount_rate_cut"
                  ? "bg-amber-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              ₹ Give Amount (Rate Cut)
            </button>
            <button
              type="button"
              onClick={() => setEntryType("metal_given")}
              className={`px-2.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                entryType === "metal_given"
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Give Metal (Less)
            </button>
            <button
              type="button"
              onClick={() => setEntryType("metal_added")}
              className={`px-2.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                entryType === "metal_added"
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              + Add Metal (+)
            </button>
          </div>

          {/* Metal Selection + Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold uppercase text-slate-700">
                Select Metal (धातु चुनें) <span className="text-rose-500">*</span>
              </Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMetalType("Gold");
                    if (rateUnit === "per_1kg") setRateUnit("per_1g");
                  }}
                  className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    metalType === "Gold"
                      ? "bg-amber-100 border-amber-500 text-amber-950 shadow-xs ring-1 ring-amber-400"
                      : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <span>🪙</span>
                  <span>Gold</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMetalType("Silver")}
                  className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    metalType === "Silver"
                      ? "bg-slate-200 border-slate-600 text-slate-950 shadow-xs ring-1 ring-slate-500"
                      : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <span>🥈</span>
                  <span>Silver</span>
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="entryDate" className="text-xs font-bold uppercase text-slate-700">
                Date (दिनांक) <span className="text-rose-500">*</span>
              </Label>
              <div className="relative">
                <Calendar className="absolute left-3 top-2.5 h-4 w-4 text-slate-400 pointer-events-none" />
                <Input
                  id="entryDate"
                  type="date"
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                  className="pl-9 font-mono text-sm"
                  required
                />
              </div>
            </div>
          </div>

          {/* Conditional Inputs: Amount + Rate Cut OR Direct Metal Weight */}
          {entryType === "amount_rate_cut" ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="entryAmount" className="text-xs font-bold text-amber-950">
                    Amount Given (₹) <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    id="entryAmount"
                    type="number"
                    step="0.01"
                    placeholder="e.g. 50000"
                    value={amount}
                    onChange={(e) => {
                      setIsWeightManuallyEdited(false);
                      setAmount(e.target.value);
                    }}
                    className="bg-white border-amber-300 font-mono font-bold text-slate-900"
                    autoFocus
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="entryRateCut" className="text-xs font-bold text-amber-950">
                      Rate Cut (₹) <span className="text-rose-500">*</span>
                    </Label>
                    <div className="flex items-center gap-1">
                      {(["per_1g", "per_10g", "per_1kg"] as RateUnit[]).map((u) => (
                        <button
                          key={u}
                          type="button"
                          onClick={() => {
                            setIsWeightManuallyEdited(false);
                            setRateUnit(u);
                          }}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors cursor-pointer ${
                            rateUnit === u
                              ? "bg-amber-600 text-white"
                              : "bg-white text-slate-600 border border-slate-200 hover:bg-amber-50"
                          }`}
                        >
                          {u === "per_1g" ? "1g" : u === "per_10g" ? "10g" : "1kg"}
                        </button>
                      ))}
                    </div>
                  </div>
                  <Input
                    id="entryRateCut"
                    type="number"
                    step="0.01"
                    placeholder={
                      rateUnit === "per_10g"
                        ? "e.g. 80000"
                        : rateUnit === "per_1kg"
                        ? "e.g. 95000"
                        : metalType === "Gold"
                        ? "e.g. 8000"
                        : "e.g. 95"
                    }
                    value={rateCut}
                    onChange={(e) => {
                      setIsWeightManuallyEdited(false);
                      setRateCut(e.target.value);
                    }}
                    className="bg-white border-amber-300 font-mono font-bold text-slate-900"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between">
                  <Label htmlFor="adjustedWeight" className="text-xs font-bold text-amber-950">
                    Cut {metalType} Weight (Adjusted Final Weight in Grams)
                  </Label>
                  {isWeightManuallyEdited && (
                    <button
                      type="button"
                      onClick={() => setIsWeightManuallyEdited(false)}
                      className="text-[10px] font-bold text-amber-700 underline cursor-pointer"
                    >
                      Auto-calculate
                    </button>
                  )}
                </div>
                <Input
                  id="adjustedWeight"
                  type="number"
                  step="0.001"
                  placeholder="0.000"
                  value={weightGrams}
                  onChange={(e) => {
                    setIsWeightManuallyEdited(true);
                    setWeightGrams(e.target.value);
                  }}
                  className="bg-white border-amber-400 font-mono font-black text-amber-950 text-base"
                  required
                />
                <p className="text-[11px] text-amber-800">
                  Formula: Amount ÷ Rate ({formatRateUnitLabel(rateUnit)}) = {weightGrams || "0.000"} g deducted from {metalType} balance.
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
              <Label htmlFor="metalWeightInput" className="text-xs font-bold text-slate-800">
                {entryType === "metal_given"
                  ? `${metalType} Weight Given — Less from Balance (grams)`
                  : `${metalType} Weight Added to Balance (grams)`}{" "}
                <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="metalWeightInput"
                type="number"
                step="0.001"
                placeholder="e.g. 12.500"
                value={weightGrams}
                onChange={(e) => setWeightGrams(e.target.value)}
                className="bg-white border-slate-300 font-mono font-black text-slate-900 text-base"
                autoFocus
                required
              />
            </div>
          )}

          {/* Live Remaining Balance Preview */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="space-y-0.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                {metalType} Balance Adjustment Preview
              </span>
              <span className="text-slate-700 font-medium">
                {formatWeight(baseBalanceForPreview)}{" "}
                <span className={entryType === "metal_added" ? "text-emerald-700 font-bold" : "text-rose-600 font-bold"}>
                  {entryType === "metal_added" ? "+" : "-"} {formatWeight(enteredWeight)}
                </span>
              </span>
            </div>
            <div className="text-left sm:text-right">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                Remaining {metalType} Balance
              </span>
              <span
                className={`text-base font-black font-mono ${
                  projectedBalance < 0
                    ? "text-rose-600"
                    : metalType === "Gold"
                    ? "text-amber-800"
                    : "text-slate-900"
                }`}
              >
                {formatWeight(projectedBalance)}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="entryRemarks" className="text-xs font-bold uppercase text-slate-700">
              Remarks / Note (Optional)
            </Label>
            <Input
              id="entryRemarks"
              placeholder="e.g. Cash paid for 10g gold rate cut / Fine bar given"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="gold"
              size="sm"
              disabled={isSubmitting}
              className="gap-1.5 font-bold px-4"
            >
              <Save className="h-4 w-4" />
              <span>
                {isSubmitting
                  ? "Updating..."
                  : isEdit
                  ? "Update Entry"
                  : entryType === "amount_rate_cut"
                  ? "Save & Adjust Balance"
                  : entryType === "metal_given"
                  ? "Save & Less Metal"
                  : "Save & Add Metal"}
              </span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. PARTY PASSBOOK / LEDGER HISTORY MODAL                                   */
/* -------------------------------------------------------------------------- */
interface PartyStatementModalProps {
  isOpen: boolean;
  party: PartyLedger | null;
  onClose: () => void;
  onQuickEntry: (party: PartyLedger, mode: EntryType) => void;
  onEditParty: (party: PartyLedger) => void;
  onPartyUpdated: (party: PartyLedger) => void;
}

export function PartyStatementModal({
  isOpen,
  party,
  onClose,
  onQuickEntry,
  onEditParty,
  onPartyUpdated,
}: PartyStatementModalProps) {
  const [detailParty, setDetailParty] = useState<PartyLedger | null>(party);
  const [entries, setEntries] = useState<PartyLedgerEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [editingEntry, setEditingEntry] = useState<PartyLedgerEntry | null>(null);
  const [deletingEntryId, setDeletingEntryId] = useState<string | null>(null);
  const loadedPartyIdRef = React.useRef<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      loadedPartyIdRef.current = null;
      return;
    }
    if (party?.id) {
      const isInitialPartyOpen = loadedPartyIdRef.current !== party.id;
      loadedPartyIdRef.current = party.id;
      setDetailParty(party);
      if (isInitialPartyOpen) {
        setIsLoading(true);
      }
      api
        .getPartyLedger(party.id)
        .then((res) => {
          if (res.success && res.data) {
            setDetailParty(res.data);
            setEntries(res.data.entries || []);
          }
        })
        .catch((err) => {
          toast.error(err.message || "Failed to load party ledger.");
        })
        .finally(() => {
          if (isInitialPartyOpen) setIsLoading(false);
        });
    }
  }, [isOpen, party?.id, party?.updatedAt]);

  if (!isOpen || !detailParty) return null;

  const handleDeleteEntry = async (entryId: string) => {
    setDeletingEntryId(entryId);
    try {
      const res = await api.deletePartyLedgerEntry(detailParty.id, entryId);
      if (res.success && res.data) {
        toast.success("Entry deleted and balance recalculated!");
        setDetailParty(res.data.party);
        setEntries(res.data.entries || []);
        onPartyUpdated(res.data.party);
      } else {
        toast.error((res as any).error || "Failed to delete entry.");
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to delete entry.");
    } finally {
      setDeletingEntryId(null);
    }
  };

  const curGold = parseFloat(String(detailParty.currentGoldWeight || 0)) || 0;
  const curSilver = parseFloat(String(detailParty.currentSilverWeight || 0)) || 0;

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
        <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
          {/* Header */}
          <div className="bg-gradient-to-r from-[#0B1326] via-[#142240] to-[#1D3158] p-4 sm:p-5 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5 text-amber-400" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-black text-lg text-white">{detailParty.partyName}</h3>
                  {detailParty.mobileNumber && (
                    <span className="text-xs bg-white/10 px-2 py-0.5 rounded-md text-slate-200 font-mono">
                      {detailParty.mobileNumber}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-300 mt-0.5">
                  {detailParty.notes || "Standalone Party Reference Ledger • Gold & Silver Remaining Balance"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-center">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onEditParty(detailParty)}
                className="bg-white/10 border-white/20 text-white hover:bg-white/20 text-xs gap-1.5 h-8"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Edit Opening</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => window.print()}
                className="bg-white/10 border-white/20 text-white hover:bg-white/20 text-xs gap-1.5 h-8"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print</span>
              </Button>
              <button
                type="button"
                onClick={onClose}
                className="text-slate-300 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Balance Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 p-4 bg-slate-50 border-b border-slate-200 shrink-0">
            <div className="bg-white rounded-xl border border-slate-200 p-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                Opening Gold
              </span>
              <p className="text-base font-bold font-mono text-slate-800 mt-0.5">
                {formatWeight(detailParty.openingGoldWeight)}
              </p>
            </div>

            <div className="bg-gradient-to-br from-amber-50 to-amber-100/70 rounded-xl border border-amber-300 p-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-900 block">
                🪙 Current Gold Balance
              </span>
              <p
                className={`text-lg font-black font-mono mt-0.5 ${
                  curGold < 0 ? "text-rose-600" : "text-amber-950"
                }`}
              >
                {formatWeight(curGold)}
              </p>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                Opening Silver
              </span>
              <p className="text-base font-bold font-mono text-slate-800 mt-0.5">
                {formatWeight(detailParty.openingSilverWeight)}
              </p>
            </div>

            <div className="bg-gradient-to-br from-slate-100 to-slate-200/70 rounded-xl border border-slate-300 p-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-700 block">
                🥈 Current Silver Balance
              </span>
              <p
                className={`text-lg font-black font-mono mt-0.5 ${
                  curSilver < 0 ? "text-rose-600" : "text-slate-950"
                }`}
              >
                {formatWeight(curSilver)}
              </p>
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-white border-b border-slate-200 shrink-0">
            <span className="text-xs font-bold text-slate-600">
              Ledger Passbook ({entries.length} {entries.length === 1 ? "entry" : "entries"})
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => onQuickEntry(detailParty, "amount_rate_cut")}
                className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold gap-1.5 h-8"
              >
                <IndianRupee className="h-3.5 w-3.5" />
                <span>Give Amount (Rate Cut)</span>
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => onQuickEntry(detailParty, "metal_given")}
                className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold gap-1.5 h-8"
              >
                <ArrowDownRight className="h-3.5 w-3.5" />
                <span>Give Metal (Less)</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onQuickEntry(detailParty, "metal_added")}
                className="border-emerald-300 text-emerald-800 hover:bg-emerald-50 text-xs font-bold gap-1.5 h-8"
              >
                <ArrowUpRight className="h-3.5 w-3.5" />
                <span>+ Add Metal</span>
              </Button>
            </div>
          </div>

          {/* Entries Table */}
          <div className="flex-1 overflow-y-auto p-4">
            {isLoading ? (
              <div className="py-12 flex flex-col items-center justify-center space-y-2">
                <div className="h-7 w-7 animate-spin rounded-full border-3 border-amber-600 border-t-transparent" />
                <p className="text-xs text-slate-500">Loading ledger entries...</p>
              </div>
            ) : entries.length === 0 ? (
              <div className="py-12 text-center space-y-2 border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
                <Sparkles className="h-8 w-8 text-amber-500 mx-auto" />
                <p className="text-sm font-bold text-slate-700">No entries recorded yet</p>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Use <strong>Give Amount (Rate Cut)</strong> or <strong>Give Metal (Less)</strong> above to adjust the remaining Gold &amp; Silver balance.
                </p>
              </div>
            ) : (
              <div className="border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase text-slate-600">
                    <tr>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Transaction Type</th>
                      <th className="py-2.5 px-3 text-center">Metal</th>
                      <th className="py-2.5 px-3 text-right">Amount Given</th>
                      <th className="py-2.5 px-3 text-right">Rate Cut</th>
                      <th className="py-2.5 px-3 text-right">Weight Adj.</th>
                      <th className="py-2.5 px-3 text-right">Remaining Bal.</th>
                      <th className="py-2.5 px-3">Remarks</th>
                      <th className="py-2.5 px-3 text-center no-print">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {entries.map((entry) => {
                      const isAdd = entry.entryType === "metal_added";
                      return (
                        <tr key={entry.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-2.5 px-3 font-mono text-slate-700 whitespace-nowrap">
                            {entry.entryDate}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {entry.entryType === "amount_rate_cut" ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900">
                                Amount + Rate Cut
                              </span>
                            ) : entry.entryType === "metal_given" ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-900">
                                Metal Given (Less)
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                + Metal Added
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            {entry.metalType === "Silver" ? (
                              <Badge variant="outline" className="bg-slate-100 text-slate-800 border-slate-300 text-[10px]">
                                🥈 Silver
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="bg-amber-50 text-amber-900 border-amber-300 text-[10px]">
                                🪙 Gold
                              </Badge>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900 whitespace-nowrap">
                            {entry.entryType === "amount_rate_cut"
                              ? formatIndianCurrency(entry.amount)
                              : "—"}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-600 whitespace-nowrap">
                            {entry.entryType === "amount_rate_cut"
                              ? `${formatIndianCurrency(entry.rateCut)} ${formatRateUnitLabel(entry.rateUnit)}`
                              : "—"}
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-mono font-black whitespace-nowrap ${
                              isAdd ? "text-emerald-700" : "text-rose-600"
                            }`}
                          >
                            {isAdd ? "+" : "-"} {formatWeight(entry.weightGrams)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                            {entry.metalType === "Silver"
                              ? `Ag: ${formatWeight(entry.balanceAfterSilver ?? 0)}`
                              : `Au: ${formatWeight(entry.balanceAfterGold ?? 0)}`}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 italic max-w-[180px] truncate">
                            {entry.remarks || "—"}
                          </td>
                          <td className="py-2.5 px-3 text-center no-print">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setEditingEntry(entry)}
                                className="p-1 rounded text-amber-700 hover:bg-amber-100 transition-colors cursor-pointer"
                                title="Edit Entry"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={deletingEntryId === entry.id}
                                onClick={() => handleDeleteEntry(entry.id)}
                                className="p-1 rounded text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-50"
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
                </table>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 shrink-0">
            <span>
              Reference Ledger Only • Opening + Entries = Remaining Balance
            </span>
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </div>

      {/* Edit Existing Entry Sub-modal */}
      <PartyEntryModal
        isOpen={!!editingEntry}
        party={detailParty}
        editingEntry={editingEntry}
        onClose={() => setEditingEntry(null)}
        onSuccess={(updatedParty, updatedEntries) => {
          setDetailParty(updatedParty);
          setEntries(updatedEntries);
          onPartyUpdated(updatedParty);
        }}
      />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. DELETE PARTY MODAL                                                      */
/* -------------------------------------------------------------------------- */
interface DeletePartyModalProps {
  isOpen: boolean;
  party: PartyLedger | null;
  onClose: () => void;
  onSuccess: (deletedId: string) => void;
}

export function DeletePartyModal({ isOpen, party, onClose, onSuccess }: DeletePartyModalProps) {
  const [isDeleting, setIsDeleting] = useState(false);

  if (!isOpen || !party) return null;

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      const res = await api.deletePartyLedger(party.id);
      if (res.success) {
        toast.success(`Party "${party.partyName}" deleted.`);
        onSuccess(party.id);
        onClose();
      } else {
        toast.error((res as any).error || "Failed to delete party.");
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to delete party.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="bg-rose-600 p-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5" />
            <h3 className="font-bold text-base">Delete Party Ledger</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs text-slate-700 leading-relaxed">
            Are you sure you want to permanently delete party{" "}
            <strong className="text-slate-900">{party.partyName}</strong> along with all its{" "}
            {party.entriesCount || 0} ledger entries? This action cannot be undone.
          </p>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isDeleting}>
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isDeleting}
              onClick={handleDelete}
              className="bg-rose-600 hover:bg-rose-700 text-white font-bold gap-1.5"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{isDeleting ? "Deleting..." : "Yes, Delete Party"}</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

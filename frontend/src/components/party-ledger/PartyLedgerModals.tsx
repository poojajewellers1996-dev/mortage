"use client";

import React, { useState, useEffect, useMemo } from "react";
import { PartyLedger, PartyLedgerEntry } from "@/types";
import { api } from "@/lib/api";
import { formatIndianCurrency, formatWeight } from "@/lib/number-to-words";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  BookOpen,
  X,
  Scale,
  User,
  Phone,
  Trash2,
  AlertTriangle,
  IndianRupee,
  Calendar,
  Save,
} from "lucide-react";

type RateUnit = "per_1g" | "per_10g" | "per_1kg";
type EntryType = "amount_rate_cut" | "amount_bill_add" | "metal_given" | "metal_added";
type MetalType = "Gold" | "Silver";

export function formatRateUnitLabel(unit?: string): string {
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
  const [openingAmountBalance, setOpeningAmountBalance] = useState("0");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (party) {
        setPartyName(party.partyName || "");
        setMobileNumber(party.mobileNumber || "");
        setNotes(party.notes || "");
        setOpeningGoldWeight(String(party.openingGoldWeight ?? "0"));
        setOpeningSilverWeight(String(party.openingSilverWeight ?? "0"));
        setOpeningAmountBalance(String(party.openingAmountBalance ?? "0"));
      } else {
        setPartyName("");
        setMobileNumber("");
        setNotes("");
        setOpeningGoldWeight("");
        setOpeningSilverWeight("");
        setOpeningAmountBalance("");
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
    const amtVal = parseFloat(openingAmountBalance || "0");
    if (isNaN(goldVal) || isNaN(silverVal) || isNaN(amtVal)) {
      toast.error("Please enter valid opening balance values.");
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
        openingAmountBalance: amtVal,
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

          {/* Opening Balance Gold, Silver & Amount */}
          <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-950 flex items-center gap-1.5">
                <Scale className="h-4 w-4 text-amber-600" />
                Opening Balance (प्रारंभिक शेष)
              </span>
              <span className="text-[10px] font-semibold text-amber-700">Gold / Silver (g) &amp; Amount (₹)</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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

              <div className="space-y-1.5">
                <Label htmlFor="openingAmount" className="text-xs font-bold text-emerald-900">
                  ₹ Opening Amount
                </Label>
                <Input
                  id="openingAmount"
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={openingAmountBalance}
                  onChange={(e) => setOpeningAmountBalance(e.target.value)}
                  className="bg-white border-emerald-300 font-mono font-bold text-emerald-950"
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
  const [useRateCut, setUseRateCut] = useState<boolean>(true);
  const [metalType, setMetalType] = useState<MetalType>("Gold");
  const [entryDate, setEntryDate] = useState("");
  const [amount, setAmount] = useState("");
  const [rateCut, setRateCut] = useState("");
  const [rateUnit, setRateUnit] = useState<RateUnit>("per_1g");
  const [grossWeight, setGrossWeight] = useState("");
  const [purityPercent, setPurityPercent] = useState("100");
  const [weightGrams, setWeightGrams] = useState("");
  const [isWeightManuallyEdited, setIsWeightManuallyEdited] = useState(false);
  const [remarks, setRemarks] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isAmountMode = entryType === "amount_rate_cut" || entryType === "amount_bill_add";
  const isAddingOperation = entryType === "amount_bill_add" || entryType === "metal_added";

  useEffect(() => {
    if (!isOpen) return;
    const today = new Date().toISOString().split("T")[0];

    if (editingEntry) {
      setEntryType(editingEntry.entryType);
      const hasMetalWeight =
        editingEntry.metalType !== "Amount" &&
        (parseFloat(String(editingEntry.weightGrams || 0)) || 0) > 0;
      setUseRateCut(hasMetalWeight);
      setMetalType(editingEntry.metalType === "Silver" ? "Silver" : "Gold");
      setEntryDate(editingEntry.entryDate || today);
      setAmount(
        editingEntry.entryType === "amount_rate_cut" || editingEntry.entryType === "amount_bill_add"
          ? String(editingEntry.amount || "")
          : ""
      );
      setRateCut(
        hasMetalWeight &&
          (editingEntry.entryType === "amount_rate_cut" || editingEntry.entryType === "amount_bill_add")
          ? String(editingEntry.rateCut || "")
          : ""
      );
      setRateUnit((editingEntry.rateUnit as RateUnit) || "per_1g");
      setGrossWeight(
        !hasMetalWeight
          ? ""
          : editingEntry.grossWeight
          ? String(editingEntry.grossWeight)
          : String(editingEntry.weightGrams || "")
      );
      setPurityPercent(
        editingEntry.purityPercent ? String(editingEntry.purityPercent) : "100"
      );
      setWeightGrams(hasMetalWeight ? String(editingEntry.weightGrams || "") : "");
      setIsWeightManuallyEdited(true);
      setRemarks(editingEntry.remarks || "");
    } else {
      setEntryType(initialMode);
      setUseRateCut(initialMode === "amount_rate_cut");
      setMetalType("Gold");
      setEntryDate(today);
      setAmount("");
      setRateCut("");
      setRateUnit("per_1g");
      setGrossWeight("");
      setPurityPercent("100");
      setWeightGrams("");
      setIsWeightManuallyEdited(false);
      setRemarks("");
    }
  }, [isOpen, initialMode, editingEntry]);

  // Auto-calculate adjusted metal weight for Amount + Rate Cut OR Gross Weight × Purity %
  useEffect(() => {
    if (isWeightManuallyEdited) return;

    if (isAmountMode) {
      if (!useRateCut) return;
      const amt = parseFloat(amount || "0");
      const rate = parseFloat(rateCut || "0");
      if (amt > 0 && rate > 0) {
        const divisor = rateUnit === "per_10g" ? 10 : rateUnit === "per_1kg" ? 1000 : 1;
        const ratePerGram = rate / divisor;
        if (ratePerGram > 0) {
          setWeightGrams((amt / ratePerGram).toFixed(3));
          return;
        }
      }
      setWeightGrams("");
      return;
    }

    // Metal Given / Metal Taken: Gross Weight × Purity % / 100 = Pure Weight
    const gross = parseFloat(grossWeight || "0");
    const purity = parseFloat(purityPercent || "0");
    if (gross > 0 && purity > 0) {
      setWeightGrams(((gross * purity) / 100).toFixed(3));
    } else {
      setWeightGrams("");
    }
  }, [
    isAmountMode,
    useRateCut,
    amount,
    rateCut,
    rateUnit,
    grossWeight,
    purityPercent,
    isWeightManuallyEdited,
  ]);

  const currentGold = parseFloat(String(party?.currentGoldWeight || 0)) || 0;
  const currentSilver = parseFloat(String(party?.currentSilverWeight || 0)) || 0;
  const currentAmount = parseFloat(String(party?.currentAmountBalance || 0)) || 0;

  const affectsMetal = !isAmountMode || useRateCut;
  const activeCurrentBalance = affectsMetal
    ? metalType === "Gold"
      ? currentGold
      : currentSilver
    : currentAmount;

  const enteredWeight = parseFloat(weightGrams || "0") || 0;
  const enteredAmount = parseFloat(amount || "0") || 0;
  const enteredDelta = affectsMetal ? enteredWeight : enteredAmount;

  // Exclude old entry's impact when editing for accurate live balance preview
  const baseBalanceForPreview = useMemo(() => {
    if (!editingEntry) return activeCurrentBalance;

    const oldWasAmount =
      (editingEntry.entryType === "amount_rate_cut" || editingEntry.entryType === "amount_bill_add") &&
      (editingEntry.metalType === "Amount" || (parseFloat(String(editingEntry.weightGrams || 0)) || 0) === 0);

    if (affectsMetal) {
      if (oldWasAmount || editingEntry.metalType !== metalType) return activeCurrentBalance;
      const oldWt = parseFloat(String(editingEntry.weightGrams || 0)) || 0;
      const oldWasAdd = editingEntry.entryType === "metal_added" || editingEntry.entryType === "amount_bill_add";
      return oldWasAdd ? activeCurrentBalance - oldWt : activeCurrentBalance + oldWt;
    } else {
      if (!oldWasAmount) return activeCurrentBalance;
      const oldAmt = parseFloat(String(editingEntry.amount || 0)) || 0;
      const oldWasAdd = editingEntry.entryType === "amount_bill_add";
      return oldWasAdd ? activeCurrentBalance - oldAmt : activeCurrentBalance + oldAmt;
    }
  }, [editingEntry, affectsMetal, metalType, activeCurrentBalance]);

  const projectedBalance = isAddingOperation
    ? baseBalanceForPreview + enteredDelta
    : baseBalanceForPreview - enteredDelta;

  if (!isOpen || !party) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const amtNum = parseFloat(amount || "0");
    const rateNum = parseFloat(rateCut || "0");
    const wtNum = parseFloat(weightGrams || "0");

    if (isAmountMode) {
      if (isNaN(amtNum) || amtNum <= 0) {
        toast.error(
          entryType === "amount_bill_add"
            ? "Please enter the Amount Bill (₹)."
            : "Please enter the Amount Given (₹)."
        );
        return;
      }
      if (useRateCut) {
        if ((isNaN(rateNum) || rateNum <= 0) && (isNaN(wtNum) || wtNum <= 0)) {
          toast.error("Please enter the Rate Cut (₹) to calculate metal weight.");
          return;
        }
        if (isNaN(wtNum) || wtNum <= 0) {
          toast.error("Final adjusted metal weight must be greater than zero.");
          return;
        }
      }
    } else {
      if (isNaN(wtNum) || wtNum <= 0) {
        toast.error("Please enter a valid metal weight in grams.");
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const grossNum = parseFloat(grossWeight || "0");
      const purityNum = parseFloat(purityPercent || "0");
      const payload = {
        entryDate,
        entryType,
        metalType: isAmountMode && !useRateCut ? ("Amount" as const) : metalType,
        amount: isAmountMode ? amtNum : 0,
        rateCut: isAmountMode && useRateCut ? rateNum : 0,
        rateUnit,
        grossWeight: !isAmountMode && grossNum > 0 ? grossNum : null,
        purityPercent: !isAmountMode && purityNum > 0 ? purityNum : null,
        weightGrams: isAmountMode ? (useRateCut ? wtNum : 0) : wtNum,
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
              : entryType === "amount_bill_add"
              ? "bg-gradient-to-r from-sky-600 via-sky-700 to-indigo-800"
              : entryType === "metal_given"
              ? "bg-gradient-to-r from-slate-800 via-slate-900 to-slate-950"
              : "bg-gradient-to-r from-emerald-600 via-emerald-700 to-emerald-800"
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
              {isAmountMode ? (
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
                Gold {formatWeight(currentGold)} • Silver {formatWeight(currentSilver)} • Amt{" "}
                {formatIndianCurrency(currentAmount)}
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
          {/* 4 Entry Type Tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => {
                setEntryType("amount_rate_cut");
                setUseRateCut(true);
                setIsWeightManuallyEdited(false);
              }}
              className={`px-2 py-2 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                entryType === "amount_rate_cut"
                  ? "bg-amber-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              ₹ Give Amount
            </button>
            <button
              type="button"
              onClick={() => {
                setEntryType("amount_bill_add");
                setUseRateCut(false);
                setIsWeightManuallyEdited(false);
              }}
              className={`px-2 py-2 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                entryType === "amount_bill_add"
                  ? "bg-sky-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              ₹ Amount Bill (+ Add)
            </button>
            <button
              type="button"
              onClick={() => setEntryType("metal_given")}
              className={`px-2 py-2 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                entryType === "metal_given"
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              ↓ Metal Given (Less)
            </button>
            <button
              type="button"
              onClick={() => setEntryType("metal_added")}
              className={`px-2 py-2 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                entryType === "metal_added"
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              ↑ Metal Taken (+ Add)
            </button>
          </div>

          {/* Optional Rate Cut Toggle when in Amount mode */}
          {isAmountMode && (
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-50 border border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setUseRateCut(false);
                  setRateCut("");
                  setWeightGrams("");
                }}
                className={`py-1.5 px-2.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                  !useRateCut
                    ? "bg-white text-slate-900 shadow-xs border border-slate-300"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                {entryType === "amount_bill_add"
                  ? "Direct ₹ Bill (Add to ₹ Balance)"
                  : "Direct ₹ Paid (Less ₹ Balance)"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setUseRateCut(true);
                  setIsWeightManuallyEdited(false);
                }}
                className={`py-1.5 px-2.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                  useRateCut
                    ? "bg-white text-amber-900 shadow-xs border border-amber-300"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                {entryType === "amount_bill_add"
                  ? "With Rate Cut (Add Gold/Silver)"
                  : "With Rate Cut (Less Gold/Silver)"}
              </button>
            </div>
          )}

          {/* Metal Selection (only when affecting Gold/Silver) + Date */}
          <div className={`grid grid-cols-1 ${affectsMetal ? "sm:grid-cols-2" : ""} gap-3`}>
            {affectsMetal && (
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
            )}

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

          {/* Conditional Inputs */}
          {isAmountMode ? (
            <div
              className={`rounded-xl border p-4 space-y-3 ${
                entryType === "amount_bill_add"
                  ? "border-sky-200 bg-sky-50/40"
                  : "border-amber-200 bg-amber-50/40"
              }`}
            >
              <div className={`grid grid-cols-1 ${useRateCut ? "sm:grid-cols-2" : ""} gap-3`}>
                <div className="space-y-1.5">
                  <Label htmlFor="entryAmount" className="text-xs font-bold text-slate-900">
                    {entryType === "amount_bill_add"
                      ? "Bill Amount Taken (₹)"
                      : "Amount Given (₹)"}{" "}
                    <span className="text-rose-500">*</span>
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
                    className="bg-white border-slate-300 font-mono font-bold text-slate-900 text-base"
                    autoFocus
                    required
                  />
                </div>

                {useRateCut && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="entryRateCut" className="text-xs font-bold text-slate-900">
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
                )}
              </div>

              {useRateCut && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="adjustedWeight" className="text-xs font-bold text-slate-900">
                      Adjusted {metalType} Weight (in Grams)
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
                  <p className="text-[11px] text-slate-600">
                    Formula: Amount ÷ Rate ({formatRateUnitLabel(rateUnit)}) = {weightGrams || "0.000"} g{" "}
                    {isAddingOperation ? "added to" : "deducted from"} {metalType} balance.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="grossWeightInput" className="text-xs font-bold text-slate-800">
                    Gross {metalType} Weight (g) <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    id="grossWeightInput"
                    type="number"
                    step="0.001"
                    placeholder="e.g. 56.600"
                    value={grossWeight}
                    onChange={(e) => {
                      setIsWeightManuallyEdited(false);
                      setGrossWeight(e.target.value);
                    }}
                    className="bg-white border-slate-300 font-mono font-bold text-slate-900 text-base"
                    autoFocus
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="purityPercentInput" className="text-xs font-bold text-slate-800">
                    Purity / Touch (%) <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    id="purityPercentInput"
                    type="number"
                    step="0.01"
                    placeholder="e.g. 72.15 (or 100)"
                    value={purityPercent}
                    onChange={(e) => {
                      setIsWeightManuallyEdited(false);
                      setPurityPercent(e.target.value);
                    }}
                    className="bg-white border-slate-300 font-mono font-bold text-slate-900 text-base"
                  />
                </div>
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between">
                  <Label htmlFor="metalWeightInput" className="text-xs font-bold text-slate-900">
                    Pure {metalType} Weight —{" "}
                    {entryType === "metal_given" ? "Less from Balance" : "Add to Balance"} (g){" "}
                    <span className="text-rose-500">*</span>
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
                  id="metalWeightInput"
                  type="number"
                  step="0.001"
                  placeholder="e.g. 40.837"
                  value={weightGrams}
                  onChange={(e) => {
                    setIsWeightManuallyEdited(true);
                    setWeightGrams(e.target.value);
                  }}
                  className="bg-white border-amber-400 font-mono font-black text-amber-950 text-base"
                  required
                />
                <p className="text-[11px] text-slate-600">
                  Formula: {grossWeight || "0"} g × {purityPercent || "100"}% ={" "}
                  <strong>{weightGrams || "0.000"} g</strong> pure {metalType}{" "}
                  {entryType === "metal_given" ? "deducted from" : "added to"} balance.
                </p>
              </div>
            </div>
          )}

          {/* Live Remaining Balance Preview */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="space-y-0.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                {affectsMetal
                  ? `${metalType} Balance Adjustment Preview`
                  : "₹ Amount Balance Adjustment Preview"}
              </span>
              <span className="text-slate-700 font-medium">
                {affectsMetal
                  ? formatWeight(baseBalanceForPreview)
                  : formatIndianCurrency(baseBalanceForPreview)}{" "}
                <span className={isAddingOperation ? "text-emerald-700 font-bold" : "text-rose-600 font-bold"}>
                  {isAddingOperation ? "+" : "-"}{" "}
                  {affectsMetal ? formatWeight(enteredDelta) : formatIndianCurrency(enteredDelta)}
                </span>
              </span>
            </div>
            <div className="text-left sm:text-right">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                {affectsMetal ? `Remaining ${metalType} Balance` : "Remaining ₹ Amount Balance"}
              </span>
              <span
                className={`text-base font-black font-mono ${
                  projectedBalance < 0
                    ? "text-rose-600"
                    : !affectsMetal
                    ? "text-sky-900"
                    : metalType === "Gold"
                    ? "text-amber-800"
                    : "text-slate-900"
                }`}
              >
                {affectsMetal
                  ? formatWeight(projectedBalance)
                  : formatIndianCurrency(projectedBalance)}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="entryRemarks" className="text-xs font-bold uppercase text-slate-700">
              Remarks / Note (Optional)
            </Label>
            <Input
              id="entryRemarks"
              placeholder="e.g. Bill #104 taken / Cash paid for rate cut / Fine bar given"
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
                  : entryType === "amount_bill_add"
                  ? "Save & Add Amount Bill"
                  : entryType === "amount_rate_cut"
                  ? useRateCut
                    ? "Save & Adjust Balance"
                    : "Save & Less Amount"
                  : entryType === "metal_given"
                  ? "Save & Less Metal"
                  : "Save & Add Taken Metal"}
              </span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. DELETE PARTY MODAL                                                      */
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

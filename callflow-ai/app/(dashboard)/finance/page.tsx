"use client";
// app/(dashboard)/finance/page.tsx
// Enterprise Finance & Accounting Suite (Phase 5)

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Header from "@/components/layout/Header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DollarSign, BookOpen, FileText, ShoppingCart, CreditCard, BarChart3,
  RefreshCw, Plus, CheckCircle2, AlertCircle, RotateCcw, Lock, Unlock
} from "lucide-react";

const fmt = (cents: number = 0) => `$${(cents / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function FinanceInner() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") || "overview";
  const [activeTab, setActiveTab] = useState(initialTab);

  useEffect(() => {
    const t = searchParams.get("tab");
    if (t) setActiveTab(t);
  }, [searchParams]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [stats, setStats] = useState<any>(null);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [entries, setEntries] = useState<any[]>([]);
  const [periods, setPeriods] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [arAging, setArAging] = useState<any>(null);
  const [customers, setCustomers] = useState<any[]>([]);
  const [bills, setBills] = useState<any[]>([]);
  const [apAging, setApAging] = useState<any>(null);
  const [vendors, setVendors] = useState<any[]>([]);
  const [bankAccounts, setBankAccounts] = useState<any[]>([]);
  const [bankTx, setBankTx] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [expenseCats, setExpenseCats] = useState<any[]>([]);
  const [reports, setReports] = useState<any>(null);
  const [taxRates, setTaxRates] = useState<any[]>([]);
  const [currencyRates, setCurrencyRates] = useState<any[]>([]);

  // Form states
  const [newAcct, setNewAcct] = useState({ code: "", name: "", type: "expense" });
  const [jeDesc, setJeDesc] = useState("");
  const [jeDebitAcct, setJeDebitAcct] = useState("");
  const [jeCreditAcct, setJeCreditAcct] = useState("");
  const [jeAmount, setJeAmount] = useState("");

  const [invCustomerId, setInvCustomerId] = useState("");
  const [invDesc, setInvDesc] = useState("");
  const [invAmount, setInvAmount] = useState("");
  const [invTaxRate, setInvTaxRate] = useState("0");

  const [vendorName, setVendorName] = useState("");
  const [billVendor, setBillVendor] = useState("");
  const [billDesc, setBillDesc] = useState("");
  const [billAmount, setBillAmount] = useState("");

  const [bankNameInput, setBankNameInput] = useState("");
  const [bankOpenBal, setBankOpenBal] = useState("0");
  const [txBankId, setTxBankId] = useState("");
  const [txType, setTxType] = useState("deposit");
  const [txDesc, setTxDesc] = useState("");
  const [txAmount, setTxAmount] = useState("");

  const [expCatId, setExpCatId] = useState("");
  const [expDesc, setExpDesc] = useState("");
  const [expAmount, setExpAmount] = useState("");

  const [taxName, setTaxName] = useState("");
  const [taxCode, setTaxCode] = useState("");
  const [taxPct, setTaxPct] = useState("");
  const [currTarget, setCurrTarget] = useState("");
  const [currRate, setCurrRate] = useState("");

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [
        statsRes, acctsRes, jeRes, perRes, invRes, custRes,
        billsRes, vendRes, bankRes, expRes, repRes, taxRes,
      ] = await Promise.all([
        fetch("/api/finance/stats"),
        fetch("/api/finance/accounts"),
        fetch("/api/finance/journal-entries"),
        fetch("/api/finance/periods"),
        fetch("/api/finance/invoices"),
        fetch("/api/customers"),
        fetch("/api/finance/bills"),
        fetch("/api/finance/vendors"),
        fetch("/api/finance/banking"),
        fetch("/api/finance/expenses"),
        fetch("/api/finance/reports"),
        fetch("/api/finance/tax-currency"),
      ]);

      if (!statsRes.ok) {
        const err = await statsRes.json().catch(() => ({}));
        throw new Error(err.message || "Failed to load Finance module");
      }

      const [
        sData, aData, jData, pData, iData, cData,
        bData, vData, bkData, eData, rData, tData,
      ] = await Promise.all([
        statsRes.json(),
        acctsRes.json(),
        jeRes.json(),
        perRes.json(),
        invRes.json(),
        custRes.ok ? custRes.json() : [],
        billsRes.json(),
        vendRes.json(),
        bankRes.json(),
        expRes.json(),
        repRes.json(),
        taxRes.json(),
      ]);

      setStats(sData);
      setAccounts(aData.accounts || []);
      setEntries(jData.entries || []);
      setPeriods(pData.periods || []);
      setInvoices(iData.invoices || []);
      setArAging(iData.aging || null);
      setCustomers(Array.isArray(cData) ? cData : cData.customers || []);
      setBills(bData.bills || []);
      setApAging(bData.aging || null);
      setVendors(vData.vendors || []);
      setBankAccounts(bkData.accounts || []);
      setBankTx(bkData.transactions || []);
      setExpenses(eData.expenses || []);
      setExpenseCats(eData.categories || []);
      setReports(rData);
      setTaxRates(tData.taxRates || []);
      setCurrencyRates(tData.currencyRates || []);
    } catch (e: any) {
      setError(e.message || "Failed to load finance data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4000);
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/finance/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newAcct),
    });
    const d = await res.json();
    if (!res.ok) { setError(d.message || "Failed to create account"); return; }
    setNewAcct({ code: "", name: "", type: "expense" });
    flash("GL Account created.");
    void loadAll();
  };

  const handlePostJournal = async (e: React.FormEvent) => {
    e.preventDefault();
    const cents = Math.round(Number(jeAmount) * 100);
    if (!jeDebitAcct || !jeCreditAcct || cents <= 0) {
      setError("Select debit account, credit account, and positive amount.");
      return;
    }
    const res = await fetch("/api/finance/journal-entries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        description: jeDesc,
        lines: [
          { accountId: jeDebitAcct, debitCents: cents, creditCents: 0 },
          { accountId: jeCreditAcct, debitCents: 0, creditCents: cents },
        ],
      }),
    });
    const d = await res.json();
    if (!res.ok) { setError(d.message || "Failed to post journal entry"); return; }
    setJeDesc(""); setJeAmount("");
    flash(`Posted ${d.entry.entryNumber}`);
    void loadAll();
  };

  const handleReverseEntry = async (journalEntryId: string) => {
    const res = await fetch("/api/finance/journal-entries", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reverse", journalEntryId, reason: "Manual reversal" }),
    });
    if (!res.ok) { const d = await res.json(); setError(d.message || "Reversal failed"); return; }
    flash("Journal entry reversed.");
    void loadAll();
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    const unitPriceCents = Math.round(Number(invAmount) * 100);
    const res = await fetch("/api/finance/invoices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerId: invCustomerId,
        lines: [{ description: invDesc || "Consulting Services", quantity: 1, unitPriceCents, taxRate: Number(invTaxRate) || 0 }],
      }),
    });
    const d = await res.json();
    if (!res.ok) { setError(d.message || "Failed to create invoice"); return; }
    setInvDesc(""); setInvAmount("");
    flash(`Invoice ${d.invoice.invoiceNumber} created & posted to GL.`);
    void loadAll();
  };

  const handlePayInvoice = async (invoiceId: string, amountCents: number) => {
    const res = await fetch("/api/finance/invoices", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ invoiceId, action: "record_payment", amountCents }),
    });
    if (!res.ok) { const d = await res.json(); setError(d.message || "Payment failed"); return; }
    flash("Invoice payment recorded & posted to GL.");
    void loadAll();
  };

  const handleCreateVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/finance/vendors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: vendorName }),
    });
    if (!res.ok) return;
    setVendorName("");
    flash("Vendor added.");
    void loadAll();
  };

  const handleCreateBill = async (e: React.FormEvent) => {
    e.preventDefault();
    const unitPriceCents = Math.round(Number(billAmount) * 100);
    const res = await fetch("/api/finance/bills", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        vendorName: billVendor,
        lines: [{ description: billDesc || "Vendor Expense", quantity: 1, unitPriceCents }],
      }),
    });
    const d = await res.json();
    if (!res.ok) { setError(d.message || "Failed to create bill"); return; }
    setBillVendor(""); setBillDesc(""); setBillAmount("");
    flash(`Bill ${d.bill.billNumber} created & posted to GL.`);
    void loadAll();
  };

  const handlePayBill = async (billId: string, amountCents: number) => {
    const res = await fetch("/api/finance/bills", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ billId, action: "record_payment", amountCents }),
    });
    if (!res.ok) { const d = await res.json(); setError(d.message || "Bill payment failed"); return; }
    flash("Vendor payment recorded & posted to GL.");
    void loadAll();
  };

  const handleCreateBank = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/finance/banking", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: bankNameInput, openingBalanceCents: Math.round(Number(bankOpenBal || 0) * 100) }),
    });
    if (!res.ok) return;
    setBankNameInput(""); setBankOpenBal("0");
    flash("Bank account added.");
    void loadAll();
  };

  const handleBankTx = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/finance/banking", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "transaction",
        bankAccountId: txBankId,
        type: txType,
        description: txDesc,
        amountCents: Math.round(Number(txAmount) * 100),
      }),
    });
    if (!res.ok) return;
    setTxDesc(""); setTxAmount("");
    flash("Bank transaction recorded.");
    void loadAll();
  };

  const handleReconcile = async (transactionId: string, reconciled: boolean) => {
    await fetch("/api/finance/banking", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transactionId, reconciled }),
    });
    void loadAll();
  };

  const handleSubmitExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/finance/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        categoryId: expCatId,
        description: expDesc,
        amountCents: Math.round(Number(expAmount) * 100),
      }),
    });
    if (!res.ok) return;
    setExpDesc(""); setExpAmount("");
    flash("Expense submitted.");
    void loadAll();
  };

  const handleExpenseStatus = async (expenseId: string, status: string) => {
    await fetch("/api/finance/expenses", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ expenseId, status }),
    });
    flash(`Expense marked ${status}.`);
    void loadAll();
  };

  const handleAddTax = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch("/api/finance/tax-currency", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: taxName, code: taxCode, ratePercent: Number(taxPct) }),
    });
    setTaxName(""); setTaxCode(""); setTaxPct("");
    void loadAll();
  };

  const handleAddCurrency = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch("/api/finance/tax-currency", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "currency", targetCurrency: currTarget, rate: Number(currRate) }),
    });
    setCurrTarget(""); setCurrRate("");
    void loadAll();
  };

  return (
    <div className="flex flex-col">
      <Header
        title="Finance & Accounting"
        description="Double-entry General Ledger, AR/AP, Banking, Expenses, Tax & Financial Statements"
      />

      <div className="space-y-6 p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Badge variant="outline" className={stats?.isTrialBalanced !== false ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30" : "bg-destructive/10 text-destructive"}>
              {stats?.isTrialBalanced !== false ? "Trial Balance: Balanced (Dr = Cr)" : "Trial Balance Mismatch"}
            </Badge>
          </div>
          <Button variant="outline" size="sm" onClick={loadAll} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-xs text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {notice && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-400">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="flex flex-wrap h-auto gap-1">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="accounting">Accounting & GL</TabsTrigger>
            <TabsTrigger value="ar">AR & Invoices</TabsTrigger>
            <TabsTrigger value="ap">AP & Vendors</TabsTrigger>
            <TabsTrigger value="banking">Banking & Expenses</TabsTrigger>
            <TabsTrigger value="reports">Reports & Tax</TabsTrigger>
          </TabsList>

          {/* OVERVIEW */}
          <TabsContent value="overview" className="space-y-4 mt-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
              {[
                { label: "Total Revenue", val: fmt(stats?.totalRevenueCents) },
                { label: "Total Expenses", val: fmt(stats?.totalExpenseCents) },
                { label: "Net Income", val: fmt(stats?.netIncomeCents) },
                { label: "Bank Balance", val: fmt(stats?.bankBalanceCents) },
                { label: "AR Outstanding", val: fmt(stats?.arOutstandingCents) },
                { label: "AP Outstanding", val: fmt(stats?.apOutstandingCents) },
              ].map((k) => (
                <Card key={k.label} className="border-border/60">
                  <CardContent className="p-4">
                    <p className="text-xs text-muted-foreground">{k.label}</p>
                    <p className="text-xl font-bold mt-1">{k.val}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* ACCOUNTING & GL */}
          <TabsContent value="accounting" className="space-y-6 mt-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader><CardTitle className="text-base">Post Balanced Journal Entry</CardTitle></CardHeader>
                <CardContent>
                  <form onSubmit={handlePostJournal} className="space-y-3">
                    <div><Label>Description</Label><Input value={jeDesc} onChange={(e) => setJeDesc(e.target.value)} required /></div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label>Debit Account</Label>
                        <Select value={jeDebitAcct} onValueChange={setJeDebitAcct}>
                          <SelectTrigger><SelectValue placeholder="Debit" /></SelectTrigger>
                          <SelectContent>{accounts.map((a) => <SelectItem key={a.id} value={a.id}>{a.code} {a.name}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label>Credit Account</Label>
                        <Select value={jeCreditAcct} onValueChange={setJeCreditAcct}>
                          <SelectTrigger><SelectValue placeholder="Credit" /></SelectTrigger>
                          <SelectContent>{accounts.map((a) => <SelectItem key={a.id} value={a.id}>{a.code} {a.name}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div><Label>Amount ($)</Label><Input type="number" step="0.01" min="0.01" value={jeAmount} onChange={(e) => setJeAmount(e.target.value)} required /></div>
                    <Button type="submit" size="sm"><Plus className="h-4 w-4 mr-1" /> Post Entry</Button>
                  </form>
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle className="text-base">Add Chart of Account</CardTitle></CardHeader>
                <CardContent>
                  <form onSubmit={handleCreateAccount} className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div><Label>Code</Label><Input value={newAcct.code} onChange={(e) => setNewAcct({ ...newAcct, code: e.target.value })} placeholder="6200" required /></div>
                      <div>
                        <Label>Type</Label>
                        <Select value={newAcct.type} onValueChange={(v) => setNewAcct({ ...newAcct, type: v })}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="asset">Asset</SelectItem>
                            <SelectItem value="liability">Liability</SelectItem>
                            <SelectItem value="equity">Equity</SelectItem>
                            <SelectItem value="revenue">Revenue</SelectItem>
                            <SelectItem value="expense">Expense</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div><Label>Account Name</Label><Input value={newAcct.name} onChange={(e) => setNewAcct({ ...newAcct, name: e.target.value })} required /></div>
                    <Button type="submit" size="sm"><Plus className="h-4 w-4 mr-1" /> Create Account</Button>
                  </form>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader><CardTitle className="text-base">Chart of Accounts ({accounts.length})</CardTitle></CardHeader>
              <CardContent className="space-y-1.5 max-h-64 overflow-y-auto text-xs">
                {accounts.map((a) => (
                  <div key={a.id} className="flex items-center justify-between border-b border-border/40 py-1.5">
                    <span><code className="font-mono mr-2">{a.code}</code>{a.name} <Badge variant="outline" className="ml-2">{a.type}</Badge></span>
                    <span className="font-mono font-semibold">{fmt(a.balanceCents)}</span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-base">Journal Entries ({entries.length})</CardTitle></CardHeader>
              <CardContent className="space-y-2 max-h-72 overflow-y-auto text-xs">
                {entries.map((je) => (
                  <div key={je.id} className="flex items-center justify-between rounded border border-border/40 p-2.5">
                    <div>
                      <p className="font-medium">{je.entryNumber} — {je.description}</p>
                      <p className="text-muted-foreground">Dr {fmt(je.totalDebitCents)} / Cr {fmt(je.totalCreditCents)} • Status: {je.status}</p>
                    </div>
                    {je.status === "posted" && (
                      <Button variant="outline" size="sm" onClick={() => handleReverseEntry(je.id)}>
                        <RotateCcw className="h-3 w-3 mr-1" /> Reverse
                      </Button>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* AR & INVOICES */}
          <TabsContent value="ar" className="space-y-6 mt-4">
            <Card>
              <CardHeader><CardTitle className="text-base">Create AR Invoice</CardTitle></CardHeader>
              <CardContent>
                <form onSubmit={handleCreateInvoice} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                  <div>
                    <Label>Customer</Label>
                    <Select value={invCustomerId} onValueChange={setInvCustomerId}>
                      <SelectTrigger><SelectValue placeholder="Select customer" /></SelectTrigger>
                      <SelectContent>{customers.map((c) => <SelectItem key={c.id} value={c.id}>{c.fullName}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div><Label>Description</Label><Input value={invDesc} onChange={(e) => setInvDesc(e.target.value)} placeholder="Monthly Retainer" required /></div>
                  <div><Label>Amount ($)</Label><Input type="number" step="0.01" min="0.01" value={invAmount} onChange={(e) => setInvAmount(e.target.value)} required /></div>
                  <div><Label>Tax (%)</Label><Input type="number" step="0.1" min="0" value={invTaxRate} onChange={(e) => setInvTaxRate(e.target.value)} /></div>
                  <Button type="submit" size="sm" className="sm:col-span-4 w-fit"><Plus className="h-4 w-4 mr-1" /> Issue Invoice</Button>
                </form>
              </CardContent>
            </Card>

            {arAging && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                <Card><CardContent className="p-3"><p className="text-muted-foreground">Current</p><p className="font-bold">{fmt(arAging.currentCents)}</p></CardContent></Card>
                <Card><CardContent className="p-3"><p className="text-muted-foreground">1-30 Days</p><p className="font-bold">{fmt(arAging.days1to30Cents)}</p></CardContent></Card>
                <Card><CardContent className="p-3"><p className="text-muted-foreground">31-60 Days</p><p className="font-bold">{fmt(arAging.days31to60Cents)}</p></CardContent></Card>
                <Card><CardContent className="p-3"><p className="text-muted-foreground">61-90 Days</p><p className="font-bold">{fmt(arAging.days61to90Cents)}</p></CardContent></Card>
                <Card><CardContent className="p-3"><p className="text-muted-foreground">90+ Days</p><p className="font-bold">{fmt(arAging.days90PlusCents)}</p></CardContent></Card>
              </div>
            )}

            <Card>
              <CardHeader><CardTitle className="text-base">AR Invoices ({invoices.length})</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-xs">
                {invoices.map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between rounded border border-border/40 p-3">
                    <div>
                      <p className="font-semibold">{inv.invoiceNumber} — {inv.customerName}</p>
                      <p className="text-muted-foreground">Total: {fmt(inv.totalCents)} • Due: {fmt(inv.amountDueCents)} • Status: {inv.status}</p>
                    </div>
                    {inv.amountDueCents > 0 && (
                      <Button size="sm" variant="outline" onClick={() => handlePayInvoice(inv.id, inv.amountDueCents)}>
                        Record Full Payment
                      </Button>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* AP & VENDORS */}
          <TabsContent value="ap" className="space-y-6 mt-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader><CardTitle className="text-base">Add Vendor</CardTitle></CardHeader>
                <CardContent>
                  <form onSubmit={handleCreateVendor} className="flex gap-2">
                    <Input value={vendorName} onChange={(e) => setVendorName(e.target.value)} placeholder="Vendor / Supplier Name" required />
                    <Button type="submit" size="sm">Add</Button>
                  </form>
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle className="text-base">Create AP Bill</CardTitle></CardHeader>
                <CardContent>
                  <form onSubmit={handleCreateBill} className="grid grid-cols-3 gap-2">
                    <Input value={billVendor} onChange={(e) => setBillVendor(e.target.value)} placeholder="Vendor Name" required />
                    <Input value={billDesc} onChange={(e) => setBillDesc(e.target.value)} placeholder="Description" required />
                    <Input type="number" step="0.01" min="0.01" value={billAmount} onChange={(e) => setBillAmount(e.target.value)} placeholder="Amount ($)" required />
                    <Button type="submit" size="sm" className="col-span-3 w-fit">Create Bill</Button>
                  </form>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader><CardTitle className="text-base">AP Bills ({bills.length})</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-xs">
                {bills.map((b) => (
                  <div key={b.id} className="flex items-center justify-between rounded border border-border/40 p-3">
                    <div>
                      <p className="font-semibold">{b.billNumber} — {b.vendorName}</p>
                      <p className="text-muted-foreground">Total: {fmt(b.totalCents)} • Due: {fmt(b.amountDueCents)} • Status: {b.status}</p>
                    </div>
                    {b.amountDueCents > 0 && (
                      <Button size="sm" variant="outline" onClick={() => handlePayBill(b.id, b.amountDueCents)}>
                        Pay Bill
                      </Button>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* BANKING & EXPENSES */}
          <TabsContent value="banking" className="space-y-6 mt-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader><CardTitle className="text-base">Bank & Cash Accounts</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  <form onSubmit={handleCreateBank} className="flex gap-2">
                    <Input value={bankNameInput} onChange={(e) => setBankNameInput(e.target.value)} placeholder="Account Name" required />
                    <Input type="number" step="0.01" value={bankOpenBal} onChange={(e) => setBankOpenBal(e.target.value)} placeholder="Opening $" className="w-28" />
                    <Button type="submit" size="sm">Add</Button>
                  </form>
                  <div className="space-y-1.5 text-xs">
                    {bankAccounts.map((ba) => (
                      <div key={ba.id} className="flex justify-between rounded border border-border/40 p-2">
                        <span>{ba.name} ({ba.currency})</span>
                        <span className="font-mono font-semibold">{fmt(ba.currentBalanceCents)}</span>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={handleBankTx} className="grid grid-cols-2 gap-2 pt-2 border-t border-border/40">
                    <Select value={txBankId} onValueChange={setTxBankId}>
                      <SelectTrigger><SelectValue placeholder="Bank Account" /></SelectTrigger>
                      <SelectContent>{bankAccounts.map((ba) => <SelectItem key={ba.id} value={ba.id}>{ba.name}</SelectItem>)}</SelectContent>
                    </Select>
                    <Select value={txType} onValueChange={setTxType}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent><SelectItem value="deposit">Deposit</SelectItem><SelectItem value="withdrawal">Withdrawal</SelectItem></SelectContent>
                    </Select>
                    <Input value={txDesc} onChange={(e) => setTxDesc(e.target.value)} placeholder="Description" required />
                    <Input type="number" step="0.01" min="0.01" value={txAmount} onChange={(e) => setTxAmount(e.target.value)} placeholder="Amount $" required />
                    <Button type="submit" size="sm" className="col-span-2 w-fit">Record Transaction</Button>
                  </form>
                  <div className="space-y-1 text-xs max-h-40 overflow-y-auto">
                    {bankTx.map((t) => (
                      <div key={t.id} className="flex items-center justify-between py-1 border-b border-border/30">
                        <span>{t.description} ({fmt(t.amountCents)})</span>
                        <Button size="sm" variant="ghost" onClick={() => handleReconcile(t.id, !t.reconciled)}>
                          {t.reconciled ? "Reconciled ✓" : "Reconcile"}
                        </Button>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle className="text-base">Expense Claims & Approvals</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  <form onSubmit={handleSubmitExpense} className="grid grid-cols-2 gap-2">
                    <Select value={expCatId} onValueChange={setExpCatId}>
                      <SelectTrigger><SelectValue placeholder="Category" /></SelectTrigger>
                      <SelectContent>{expenseCats.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                    </Select>
                    <Input type="number" step="0.01" min="0.01" value={expAmount} onChange={(e) => setExpAmount(e.target.value)} placeholder="Amount $" required />
                    <Input value={expDesc} onChange={(e) => setExpDesc(e.target.value)} placeholder="Expense description" className="col-span-2" required />
                    <Button type="submit" size="sm" className="col-span-2 w-fit">Submit Expense</Button>
                  </form>
                  <div className="space-y-1.5 text-xs max-h-64 overflow-y-auto">
                    {expenses.map((ex) => (
                      <div key={ex.id} className="flex items-center justify-between rounded border border-border/40 p-2">
                        <div>
                          <p className="font-medium">{ex.description} — {fmt(ex.amountCents)}</p>
                          <p className="text-muted-foreground">{ex.category?.name} • {ex.status}</p>
                        </div>
                        <div className="flex gap-1">
                          {ex.status === "submitted" && <Button size="sm" variant="outline" onClick={() => handleExpenseStatus(ex.id, "approved")}>Approve</Button>}
                          {ex.status === "approved" && <Button size="sm" variant="outline" onClick={() => handleExpenseStatus(ex.id, "paid")}>Pay & Post</Button>}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* REPORTS & TAX */}
          <TabsContent value="reports" className="space-y-6 mt-4">
            {reports && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
                <Card>
                  <CardHeader><CardTitle className="text-sm">Profit & Loss</CardTitle></CardHeader>
                  <CardContent className="space-y-1.5">
                    <div className="flex justify-between"><span>Total Revenue</span><span className="font-mono">{fmt(reports.profitAndLoss?.totalRevenueCents)}</span></div>
                    <div className="flex justify-between"><span>Total Expenses</span><span className="font-mono">{fmt(reports.profitAndLoss?.totalExpenseCents)}</span></div>
                    <div className="flex justify-between font-bold border-t pt-1"><span>Net Income</span><span className="font-mono">{fmt(reports.profitAndLoss?.netIncomeCents)}</span></div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader><CardTitle className="text-sm">Balance Sheet</CardTitle></CardHeader>
                  <CardContent className="space-y-1.5">
                    <div className="flex justify-between"><span>Total Assets</span><span className="font-mono">{fmt(reports.balanceSheet?.totalAssetsCents)}</span></div>
                    <div className="flex justify-between"><span>Total Liabilities</span><span className="font-mono">{fmt(reports.balanceSheet?.totalLiabilitiesCents)}</span></div>
                    <div className="flex justify-between font-bold border-t pt-1"><span>Total Equity</span><span className="font-mono">{fmt(reports.balanceSheet?.totalEquityCents)}</span></div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader><CardTitle className="text-sm">Cash Flow & Trial Balance</CardTitle></CardHeader>
                  <CardContent className="space-y-1.5">
                    <div className="flex justify-between"><span>Cash Inflows</span><span className="font-mono">{fmt(reports.cashFlow?.cashInflowsCents)}</span></div>
                    <div className="flex justify-between"><span>Cash Outflows</span><span className="font-mono">{fmt(reports.cashFlow?.cashOutflowsCents)}</span></div>
                    <div className="flex justify-between font-bold border-t pt-1"><span>Trial Debits = Credits</span><span>{reports.trialBalance?.isBalanced ? "Yes ✓" : "No ✗"}</span></div>
                  </CardContent>
                </Card>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader><CardTitle className="text-base">Configurable Tax Rates</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  <form onSubmit={handleAddTax} className="grid grid-cols-3 gap-2">
                    <Input value={taxName} onChange={(e) => setTaxName(e.target.value)} placeholder="VAT / Sales Tax" required />
                    <Input value={taxCode} onChange={(e) => setTaxCode(e.target.value)} placeholder="Code (VAT)" required />
                    <Input type="number" step="0.1" value={taxPct} onChange={(e) => setTaxPct(e.target.value)} placeholder="Rate %" required />
                    <Button type="submit" size="sm" className="col-span-3 w-fit">Add Tax Rate</Button>
                  </form>
                  <div className="space-y-1 text-xs">
                    {taxRates.map((t) => <div key={t.id} className="flex justify-between py-1 border-b border-border/30"><span>{t.code} — {t.name}</span><span>{t.ratePercent}%</span></div>)}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle className="text-base">Currency Exchange Rates (Base: USD)</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  <form onSubmit={handleAddCurrency} className="flex gap-2">
                    <Input value={currTarget} onChange={(e) => setCurrTarget(e.target.value)} placeholder="Target (EUR, PKR)" required />
                    <Input type="number" step="0.0001" value={currRate} onChange={(e) => setCurrRate(e.target.value)} placeholder="Rate" required />
                    <Button type="submit" size="sm">Add</Button>
                  </form>
                  <div className="space-y-1 text-xs">
                    {currencyRates.map((c) => <div key={c.id} className="flex justify-between py-1 border-b border-border/30"><span>{c.baseCurrency} → {c.targetCurrency}</span><span>{c.rate}</span></div>)}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

export default function FinanceDashboardPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Loading Finance & Accounting...</div>}>
      <FinanceInner />
    </Suspense>
  );
}

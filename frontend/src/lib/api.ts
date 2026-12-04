const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:5000";

interface FetchOptions extends RequestInit {
  params?: Record<string, string | number | boolean | undefined>;
}

export class ApiError extends Error {
  statusCode: number;
  details?: unknown;

  constructor(message: string, statusCode: number, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.details = details;
  }
}

export function getStoredAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem("girvi_token") || localStorage.getItem("girvi_token");
}

let lastWarmupAt = 0;
let preloadedDashboardOverview: { promise: Promise<{ success: boolean; data: any }>; ts: number } | null = null;

export function clearStoredAuth() {
  preloadedDashboardOverview = null;
  if (typeof window === "undefined") return;
  sessionStorage.removeItem("girvi_token");
  sessionStorage.removeItem("girvi_user");
  sessionStorage.removeItem("girvi_session_expires_at");
  sessionStorage.removeItem("girvi_last_active");
  sessionStorage.removeItem("girvi_login_date");
  localStorage.removeItem("girvi_token");
  localStorage.removeItem("girvi_user");
  localStorage.removeItem("girvi_session_expires_at");
  localStorage.removeItem("girvi_last_active");
  localStorage.removeItem("girvi_login_date");
  localStorage.removeItem("girvi_remember_me");
}

export async function apiFetch<T = any>(endpoint: string, options: FetchOptions = {}): Promise<T> {
  const { params, headers, ...restOptions } = options;

  let url = `${API_BASE}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;

  if (params) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== "") {
        searchParams.append(key, String(val));
      }
    });
    const queryString = searchParams.toString();
    if (queryString) {
      url += (url.includes("?") ? "&" : "?") + queryString;
    }
  }

  const token = getStoredAuthToken();

  // Pre-flight check: if session has expired by timestamp or crossed midnight into next day, abort
  if (typeof window !== "undefined" && token) {
    const loginDate =
      sessionStorage.getItem("girvi_login_date") ||
      localStorage.getItem("girvi_login_date");
    const todayDate = new Date().toDateString();

    if (loginDate && loginDate !== todayDate) {
      clearStoredAuth();
      if (!window.location.pathname.includes("/login")) {
        window.location.href = "/login?reason=daily_expiry";
      }
      throw new ApiError("Daily session expired. Please sign in for today's workday.", 401);
    }

    const expiresAt = Number(
      sessionStorage.getItem("girvi_session_expires_at") ||
      localStorage.getItem("girvi_session_expires_at") ||
      0
    );
    if (expiresAt > 0 && Date.now() > expiresAt) {
      clearStoredAuth();
      if (!window.location.pathname.includes("/login")) {
        window.location.href = "/login?reason=expired";
      }
      throw new ApiError("Session has expired for security", 401);
    }
  }

  const requestHeaders = new Headers(headers);
  if (restOptions.body && !requestHeaders.has("Content-Type") && !(restOptions.body instanceof FormData)) {
    requestHeaders.set("Content-Type", "application/json");
  }
  if (token && !requestHeaders.has("Authorization")) {
    requestHeaders.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(url, {
    ...restOptions,
    headers: requestHeaders,
  });

  const contentType = response.headers.get("content-type");
  const isJson = contentType && contentType.includes("application/json");
  const data = isJson ? await response.json() : await response.text();

  if (!response.ok) {
    if (response.status === 401 && typeof window !== "undefined") {
      clearStoredAuth();
      if (!window.location.pathname.includes("/login")) {
        window.location.href = "/login?reason=expired";
      }
    }
    const message = (isJson && data?.error) || response.statusText || "Request failed";
    throw new ApiError(message, response.status, isJson ? data?.details : data);
  }

  return data;
}

// API Endpoints Services
export const api = {
  // Warm up backend & DB connection pool silently before user submits login
  warmup: () => {
    if (typeof window === "undefined") return;
    const now = Date.now();
    if (now - lastWarmupAt < 15000) return;
    lastWarmupAt = now;
    fetch(`${API_BASE}/health`, { method: "GET", cache: "no-store" }).catch(() => {});
  },

  // Auth
  login: (credentials: { email: string; password: string; rememberMe?: boolean }) =>
    apiFetch<{ success: boolean; token: string; user: any; expiresIn?: number }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(credentials),
    }),
  logout: () => apiFetch<{ success: boolean }>("/api/auth/logout", { method: "POST" }),
  getMe: () => apiFetch<{ success: boolean; user: any }>("/api/auth/me"),
  changePassword: (data: { currentPassword: string; newPassword: string; confirmPassword: string }) =>
    apiFetch<{ success: boolean; message: string }>("/api/auth/change-password", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  // Customers
  getCustomers: (params?: { search?: string; page?: number; limit?: number }) =>
    apiFetch<{ success: boolean; data: any[]; pagination: any }>("/api/customers", { params }),
  getCustomer: (id: string) =>
    apiFetch<{ success: boolean; data: any }>(`/api/customers/${id}`),
  createCustomer: (customerData: any) =>
    apiFetch<{ success: boolean; data: any }>("/api/customers", {
      method: "POST",
      body: JSON.stringify(customerData),
    }),
  updateCustomer: (id: string, customerData: any) =>
    apiFetch<{ success: boolean; data: any }>(`/api/customers/${id}`, {
      method: "PUT",
      body: JSON.stringify(customerData),
    }),
  deleteCustomer: (id: string) =>
    apiFetch<{ success: boolean; message: string }>(`/api/customers/${id}`, {
      method: "DELETE",
    }),

  // Pledges
  getNextPledgeNumber: () =>
    apiFetch<{ success: boolean; nextNumber: string }>("/api/pledges/next-number"),
  getPledges: (params?: { search?: string; status?: string; metalType?: string; startDate?: string; endDate?: string; page?: number; limit?: number | string }) =>
    apiFetch<{ success: boolean; data: any[]; pagination: any }>("/api/pledges", { params }),
  getPledge: (id: string) =>
    apiFetch<{ success: boolean; data: any }>(`/api/pledges/${id}`),
  getPledgeReceipt: (id: string) =>
    apiFetch<{ success: boolean; data: any }>(`/api/pledges/${id}/receipt`),
  createPledge: (pledgeData: any) =>
    apiFetch<{ success: boolean; data: any; message: string }>("/api/pledges", {
      method: "POST",
      body: JSON.stringify(pledgeData),
    }),
  updatePledge: (id: string, updateData: any) =>
    apiFetch<{ success: boolean; data: any; message?: string }>(`/api/pledges/${id}`, {
      method: "PUT",
      body: JSON.stringify(updateData),
    }),
  closePledge: (id: string, closureData: { totalPaid: number; paymentMode?: string; remarks?: string; closedDate?: string }) =>
    apiFetch<{ success: boolean; message: string }>(`/api/pledges/${id}/close`, {
      method: "POST",
      body: JSON.stringify(closureData),
    }),
  undoClosePledge: (id: string) =>
    apiFetch<{ success: boolean; message: string; data?: any }>(`/api/pledges/${id}/undo-close`, {
      method: "POST",
    }),
  deletePledge: (id: string) =>
    apiFetch<{ success: boolean; message: string }>(`/api/pledges/${id}`, {
      method: "DELETE",
    }),
  getLockerStock: (params?: { metalType?: string; search?: string }) =>
    apiFetch<{
      success: boolean;
      data: any[];
      summary: {
        gold: {
          pledgesCount: number;
          articlesCount: number;
          totalGrossWeight: string;
          totalNetWeight: string;
          totalLoanAmount: number;
        };
        silver: {
          pledgesCount: number;
          articlesCount: number;
          totalGrossWeight: string;
          totalNetWeight: string;
          totalLoanAmount: number;
        };
        overall: {
          pledgesCount: number;
          articlesCount: number;
          totalGrossWeight: string;
          totalNetWeight: string;
          totalLoanAmount: number;
        };
      };
    }>("/api/pledges/stock", { params }),

  // Articles
  addArticle: (pledgeId: string, articleData: any) =>
    apiFetch<{ success: boolean; data: any }>(`/api/pledges/${pledgeId}/articles`, {
      method: "POST",
      body: JSON.stringify(articleData),
    }),
  updateArticle: (articleId: string, articleData: any) =>
    apiFetch<{ success: boolean; data: any }>(`/api/articles/${articleId}`, {
      method: "PUT",
      body: JSON.stringify(articleData),
    }),
  deleteArticle: (articleId: string) =>
    apiFetch<{ success: boolean; message: string }>(`/api/articles/${articleId}`, {
      method: "DELETE",
    }),

  // Payments
  getPayments: (params?: { pledgeId?: string; page?: number; limit?: number }) =>
    apiFetch<{ success: boolean; data: any[]; pagination: any }>("/api/payments", { params }),
  recordPayment: (paymentData: any) =>
    apiFetch<{ success: boolean; data: any; message: string }>("/api/payments", {
      method: "POST",
      body: JSON.stringify(paymentData),
    }),

  // Dashboard
  preloadDashboardOverview: () => {
    const promise = apiFetch<{ success: boolean; data: any }>("/api/dashboard/overview");
    // Prevent unhandled rejection if user navigates away before consuming
    promise.catch(() => {});
    preloadedDashboardOverview = { promise, ts: Date.now() };
    return promise;
  },
  getDashboardOverview: () => {
    if (preloadedDashboardOverview && Date.now() - preloadedDashboardOverview.ts < 10000) {
      const { promise } = preloadedDashboardOverview;
      preloadedDashboardOverview = null;
      return promise;
    }
    preloadedDashboardOverview = null;
    return apiFetch<{ success: boolean; data: any }>("/api/dashboard/overview");
  },
  getDashboardSummary: () =>
    apiFetch<{ success: boolean; data: any }>("/api/dashboard/summary"),
  getDashboardAnalytics: () =>
    apiFetch<{ success: boolean; data: any }>("/api/dashboard/analytics"),

  // Upload
  uploadPhoto: (data: { base64Data: string; fileName?: string; folder?: string; entityType?: string; entityId?: string }) =>
    apiFetch<{ success: boolean; data: { filePath: string; signedUrl: string } }>("/api/upload", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  // Settings
  getSettings: () =>
    apiFetch<{ success: boolean; data: any }>("/api/settings"),
  updateSettings: (settingsData: any) =>
    apiFetch<{ success: boolean; data: any; message: string }>("/api/settings", {
      method: "PUT",
      body: JSON.stringify(settingsData),
    }),

  // Re-Pledge (Bank Girvi)
  getRepledges: (params?: { status?: string; search?: string; bankName?: string; pledgerName?: string }) =>
    apiFetch<{ success: boolean; data: any[]; count: number }>("/api/repledges", { params }),
  getRepledge: (id: string) =>
    apiFetch<{ success: boolean; data: any }>(`/api/repledges/${id}`),
  createRepledge: (data: any) =>
    apiFetch<{ success: boolean; data: any; message: string }>("/api/repledges", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  updateRepledge: (id: string, data: any) =>
    apiFetch<{ success: boolean; data: any; message: string }>(`/api/repledges/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),
  releaseRepledge: (id: string, data: { releasedDate?: string; releaseRemarks?: string }) =>
    apiFetch<{ success: boolean; data: any; message: string }>(`/api/repledges/${id}/release`, {
      method: "POST",
      body: JSON.stringify(data),
    }),
  undoReleaseRepledge: (id: string) =>
    apiFetch<{ success: boolean; data: any; message: string }>(`/api/repledges/${id}/undo-release`, {
      method: "POST",
    }),
  deleteRepledge: (id: string) =>
    apiFetch<{ success: boolean; message: string }>(`/api/repledges/${id}`, {
      method: "DELETE",
    }),
  getRepledgeInterest: (id: string) =>
    apiFetch<{ success: boolean; data: any[]; totalInterestPaid: string }>(`/api/repledges/${id}/interest`),
  addRepledgeInterest: (
    id: string,
    data: {
      paymentDate: string;
      amount: number;
      forMonth?: string;
      paymentMode: string;
      referenceNumber?: string;
      remarks?: string;
    }
  ) =>
    apiFetch<{ success: boolean; data: any; totalInterestPaid: string; message: string }>(
      `/api/repledges/${id}/interest`,
      {
        method: "POST",
        body: JSON.stringify(data),
      }
    ),
  deleteRepledgeInterest: (id: string, paymentId: string) =>
    apiFetch<{ success: boolean; totalInterestPaid: string; message: string }>(
      `/api/repledges/${id}/interest/${paymentId}`,
      {
        method: "DELETE",
      }
    ),
  updateRepledgeInterest: (
    id: string,
    paymentId: string,
    data: {
      paymentDate: string;
      amount: number;
      forMonth?: string;
      paymentMode: string;
      referenceNumber?: string;
      remarks?: string;
    }
  ) =>
    apiFetch<{ success: boolean; data: any; totalInterestPaid: string; message: string }>(
      `/api/repledges/${id}/interest/${paymentId}`,
      {
        method: "PUT",
        body: JSON.stringify(data),
      }
    ),

  // Standalone Party Ledger (Gold / Silver Reference)
  getPartyLedgers: (params?: { search?: string }) =>
    apiFetch<{ success: boolean; data: any[]; summary: any }>("/api/party-ledger", { params }),
  getPartyLedger: (id: string) =>
    apiFetch<{ success: boolean; data: any }>(`/api/party-ledger/${id}`),
  createPartyLedger: (data: {
    partyName: string;
    mobileNumber?: string;
    notes?: string;
    openingGoldWeight: number;
    openingSilverWeight: number;
    openingAmountBalance?: number;
  }) =>
    apiFetch<{ success: boolean; data: any; message: string }>("/api/party-ledger", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  updatePartyLedger: (
    id: string,
    data: {
      partyName: string;
      mobileNumber?: string;
      notes?: string;
      openingGoldWeight: number;
      openingSilverWeight: number;
      openingAmountBalance?: number;
    }
  ) =>
    apiFetch<{ success: boolean; data: any; message: string }>(`/api/party-ledger/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),
  deletePartyLedger: (id: string) =>
    apiFetch<{ success: boolean; message: string }>(`/api/party-ledger/${id}`, {
      method: "DELETE",
    }),
  addPartyLedgerEntry: (
    id: string,
    data: {
      entryDate: string;
      entryType: "amount_rate_cut" | "amount_bill_add" | "metal_given" | "metal_added";
      metalType: "Gold" | "Silver" | "Amount";
      amount?: number;
      rateCut?: number;
      rateUnit?: "per_1g" | "per_10g" | "per_1kg";
      grossWeight?: number | null;
      purityPercent?: number | null;
      weightGrams?: number;
      remarks?: string;
    }
  ) =>
    apiFetch<{ success: boolean; data: { entry: any; party: any; entries: any[] }; message: string }>(
      `/api/party-ledger/${id}/entries`,
      {
        method: "POST",
        body: JSON.stringify(data),
      }
    ),
  updatePartyLedgerEntry: (
    id: string,
    entryId: string,
    data: {
      entryDate: string;
      entryType: "amount_rate_cut" | "amount_bill_add" | "metal_given" | "metal_added";
      metalType: "Gold" | "Silver" | "Amount";
      amount?: number;
      rateCut?: number;
      rateUnit?: "per_1g" | "per_10g" | "per_1kg";
      grossWeight?: number | null;
      purityPercent?: number | null;
      weightGrams?: number;
      remarks?: string;
    }
  ) =>
    apiFetch<{ success: boolean; data: { party: any; entries: any[] }; message: string }>(
      `/api/party-ledger/${id}/entries/${entryId}`,
      {
        method: "PUT",
        body: JSON.stringify(data),
      }
    ),
  deletePartyLedgerEntry: (id: string, entryId: string) =>
    apiFetch<{ success: boolean; data: { party: any; entries: any[] }; message: string }>(
      `/api/party-ledger/${id}/entries/${entryId}`,
      {
        method: "DELETE",
      }
    ),
};

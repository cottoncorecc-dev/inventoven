"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { DEFAULT_CURRENCIES } from "@/config/constants";
import type { CurrencyCode, CurrencyConfig } from "@/types";

interface CurrencyContextValue {
  currency: CurrencyCode;
  setCurrency: (code: CurrencyCode) => void;
  currencies: CurrencyConfig[];
}

const CurrencyContext = createContext<CurrencyContextValue>({
  currency: "PKR",
  setCurrency: () => {},
  currencies: DEFAULT_CURRENCIES,
});

const STORAGE_KEY = "inventoven_display_currency";

export function CurrencyProvider({
  initialCurrencies = DEFAULT_CURRENCIES,
  children,
}: {
  initialCurrencies?: CurrencyConfig[];
  children: React.ReactNode;
}) {
  const [currency, setCurrencyState] = useState<CurrencyCode>("PKR");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY) as CurrencyCode | null;
      if (saved && initialCurrencies.some((c) => c.code === saved && c.isActive)) {
        setCurrencyState(saved);
      }
    } catch {
      // Ignore storage access restrictions
    }
  }, [initialCurrencies]);

  const setCurrency = (code: CurrencyCode) => {
    setCurrencyState(code);
    try {
      window.localStorage.setItem(STORAGE_KEY, code);
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <CurrencyContext.Provider
      value={{ currency, setCurrency, currencies: initialCurrencies }}
    >
      {children}
    </CurrencyContext.Provider>
  );
}

export function useWebsiteCurrency() {
  return useContext(CurrencyContext);
}

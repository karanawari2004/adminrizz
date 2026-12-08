import i18n from "./i18n";
import { useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

const LOCALES = {
  en: "en-IN",
  es: "es-ES",
  fr: "fr-FR",
  de: "de-DE",
  pt: "pt-PT",
  zh: "zh-CN",
  ja: "ja-JP",
  ko: "ko-KR",
  ar: "ar-EG",
  it: "it-IT",
  ru: "ru-RU",
  hi: "hi-IN",
};

const CURRENCIES = {
  en: "INR",
  es: "EUR",
  fr: "EUR",
  de: "EUR",
  pt: "EUR",
  zh: "CNY",
  ja: "JPY",
  ko: "KRW",
  ar: "SAR",
  it: "EUR",
  ru: "RUB",
  hi: "INR",
};

const RATE_ENDPOINT = "https://open.er-api.com/v6/latest/INR";
const listeners = new Set();
let currencySnapshot = { status: "idle", rates: null, error: null };
let rateRequest;

const subscribeCurrency = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const publishCurrency = (next) => {
  currencySnapshot = next;
  listeners.forEach((listener) => listener());
};

export function getCurrencyCode() {
  const language = String(i18n.resolvedLanguage || i18n.language || "en").split("-")[0];
  return CURRENCIES[language] || CURRENCIES.en;
}

export function getLocale() {
  const language = String(i18n.resolvedLanguage || i18n.language || "en").split("-")[0];
  return LOCALES[language] || LOCALES.en;
}

export function formatNumber(value, options) {
  return new Intl.NumberFormat(getLocale(), options).format(Number(value) || 0);
}

export function formatCurrency(value, options = {}) {
  const selectedCurrency = getCurrencyCode();
  const hasRate = selectedCurrency === "INR" || currencySnapshot.rates?.[selectedCurrency];
  const currency = hasRate ? selectedCurrency : "INR";
  const rate = currency === "INR" ? 1 : currencySnapshot.rates[currency];
  const convertedValue = (Number(value) || 0) * rate;
  return new Intl.NumberFormat(getLocale(), {
    style: "currency",
    currency,
    ...options,
  }).format(convertedValue);
}

export function getCurrencyStatus() {
  return currencySnapshot;
}

export async function loadCurrencyRates() {
  if (rateRequest) return rateRequest;

  publishCurrency({ ...currencySnapshot, status: "loading", error: null });
  rateRequest = (async () => {
    try {
      const response = await fetch(RATE_ENDPOINT);
      if (!response.ok) {
        throw new Error(`Exchange-rate service returned HTTP ${response.status}.`);
      }

      const payload = await response.json();
      const requiredCurrencies = [...new Set(Object.values(CURRENCIES).filter((code) => code !== "INR"))];
      if (
        payload.result !== "success" ||
        payload.base_code !== "INR" ||
        requiredCurrencies.some((code) => !Number.isFinite(payload.rates?.[code]) || payload.rates[code] <= 0)
      ) {
        throw new Error("Exchange-rate service returned incomplete INR rates.");
      }

      publishCurrency({
        status: "ready",
        rates: payload.rates,
        updatedAt: payload.time_last_update_utc,
        error: null,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load exchange rates.";
      publishCurrency({ status: "error", rates: null, error: message });
    } finally {
      rateRequest = null;
    }
  })();

  return rateRequest;
}

export function useLocaleChange() {
  useTranslation();
  return useSyncExternalStore(subscribeCurrency, () => currencySnapshot, () => currencySnapshot);
}

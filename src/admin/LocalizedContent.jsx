import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { formatCurrency, useLocaleChange } from "./locale";

const TRANSLATABLE_ATTRIBUTES = [
  "alt",
  "aria-label",
  "data-label",
  "placeholder",
  "title",
];
const originalText = new WeakMap();
const lastText = new WeakMap();
const originalAttributes = new WeakMap();

export default function LocalizedContent({ children }) {
  const { t } = useTranslation();
  const currencySnapshot = useLocaleChange();

  useEffect(() => {
    const root = document.body;

    const translateText = (node) => {
      const parent = node.parentElement;
      if (!parent || /^(SCRIPT|STYLE|TEXTAREA|INPUT|CODE|PRE)$/.test(parent.tagName)) return;
      if (parent.closest("[contenteditable='true']")) return;

      const current = node.nodeValue;
      const previousLocalized = lastText.get(node);
      if (previousLocalized !== undefined && current !== previousLocalized) {
        originalText.set(node, current);
      } else if (!originalText.has(node)) {
        originalText.set(node, current);
      }

      const source = originalText.get(node);
      const leading = source.match(/^\s*/)[0];
      const trailing = source.match(/\s*$/)[0];
      const phrase = source.slice(leading.length, source.length - trailing.length || undefined);
      if (!phrase) return;

      const withCurrency = phrase.replace(/₹\s*([\d,]+(?:\.\d{1,2})?)/g, (match, amount) => {
        const numericAmount = Number(amount.replace(/,/g, ""));
        if (!Number.isFinite(numericAmount)) return match;
        const hasCents = amount.includes(".");
        return formatCurrency(numericAmount, {
          minimumFractionDigits: hasCents ? 2 : 0,
          maximumFractionDigits: hasCents ? 2 : 2,
        });
      });
      const localized = `${leading}${t(withCurrency, { defaultValue: withCurrency })}${trailing}`;
      lastText.set(node, localized);
      if (current !== localized) node.nodeValue = localized;
    };

    const translateElement = (element) => {
      for (const attribute of TRANSLATABLE_ATTRIBUTES) {
        const current = element.getAttribute(attribute);
        if (current === null) continue;

        let originals = originalAttributes.get(element);
        if (!originals) {
          originals = new Map();
          originalAttributes.set(element, originals);
        }
        const record = originals.get(attribute);
        const source = record && current === record.localized ? record.original : current;
        const localized = t(source, { defaultValue: source });
        originals.set(attribute, { original: source, localized });
        if (current !== localized) element.setAttribute(attribute, localized);
      }

      for (const node of element.childNodes) {
        if (node.nodeType === Node.TEXT_NODE) translateText(node);
        else if (node.nodeType === Node.ELEMENT_NODE) translateElement(node);
      }
    };

    translateElement(root);
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === "characterData") translateText(mutation.target);
        else if (mutation.type === "attributes") translateElement(mutation.target);
        else {
          for (const node of mutation.addedNodes) {
            if (node.nodeType === Node.TEXT_NODE) translateText(node);
            else if (node.nodeType === Node.ELEMENT_NODE) translateElement(node);
          }
        }
      }
    });

    observer.observe(root, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: TRANSLATABLE_ATTRIBUTES,
    });
    return () => observer.disconnect();
  }, [t, currencySnapshot]);

  return <div style={{ display: "contents" }}>{children}</div>;
}

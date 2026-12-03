import { useCallback, useEffect, useLayoutEffect, useRef } from "react";

const EDGE_PADDING = 8;
const THEME_ATTRIBUTES = [
  "data-theme",
  "data-bs-theme",
  "data-mode",
  "data-color-scheme",
  "data-darkmode",
];
const HIDDEN_STYLE = {
  position: "fixed",
  left: 0,
  top: 0,
  visibility: "hidden",
};

function readInheritedStyles(anchor) {
  const computed = window.getComputedStyle(anchor);
  const inherited = {
    colorScheme: computed.colorScheme,
    fontFamily: computed.fontFamily,
    fontSize: computed.fontSize,
  };

  for (let index = 0; index < computed.length; index += 1) {
    const property = computed.item(index);
    if (property.startsWith("--")) {
      inherited[property] = computed.getPropertyValue(property);
    }
  }

  return inherited;
}

function copyThemeAttributes(anchor, popover) {
  let themeNode = anchor;
  while (themeNode && !THEME_ATTRIBUTES.some((attribute) => themeNode.hasAttribute(attribute))) {
    themeNode = themeNode.parentElement;
  }

  THEME_ATTRIBUTES.forEach((attribute) => {
    const value = themeNode?.getAttribute(attribute);
    if (value === null || value === undefined) {
      popover.removeAttribute(attribute);
    } else if (popover.getAttribute(attribute) !== value) {
      popover.setAttribute(attribute, value);
    }
  });
}

function applyStyles(element, styles) {
  const properties = new Set();
  Object.entries(styles).forEach(([property, value]) => {
    const cssProperty = property.startsWith("--")
      ? property
      : property.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
    const cssValue = typeof value === "number" &&
      ["left", "top", "width", "maxHeight"].includes(property)
      ? `${value}px`
      : String(value);
    if (element.style.getPropertyValue(cssProperty) !== cssValue) {
      element.style.setProperty(cssProperty, cssValue);
    }
    properties.add(cssProperty);
  });
  return properties;
}

export default function useAnchoredPopover(
  open,
  close,
  anchorRef,
  popoverRef,
  {
    width,
    minWidth = 0,
    align = "left",
    gap = 8,
    matchAnchor = true,
    onEscape,
  } = {}
) {
  const inheritedStyles = useRef({});
  const appliedProperties = useRef(new Set());

  const place = useCallback(() => {
    const anchor = anchorRef.current;
    if (!open || !anchor) return;

    const rect = anchor.getBoundingClientRect();
    const visualViewport = window.visualViewport;
    const viewport = {
      left: visualViewport?.offsetLeft || 0,
      top: visualViewport?.offsetTop || 0,
      width: visualViewport?.width || document.documentElement.clientWidth || window.innerWidth,
      height: visualViewport?.height || document.documentElement.clientHeight || window.innerHeight,
    };
    const availableWidth = Math.max(0, viewport.width - EDGE_PADDING * 2);
    const naturalWidth = matchAnchor
      ? rect.width
      : popoverRef.current?.offsetWidth || rect.width;
    const desiredWidth = width ?? Math.max(naturalWidth, minWidth);
    const popoverWidth = Math.min(desiredWidth, availableWidth);
    const popoverHeight = popoverRef.current?.offsetHeight || 0;
    const below = Math.max(0, viewport.top + viewport.height - rect.bottom - gap - EDGE_PADDING);
    const above = Math.max(0, rect.top - viewport.top - gap - EDGE_PADDING);
    const placeAbove = popoverHeight > below && above > below;
    const maxHeight = placeAbove ? above : below;
    const wantedLeft = align === "right" ? rect.right - popoverWidth : rect.left;
    const left = Math.min(
      Math.max(viewport.left + EDGE_PADDING, wantedLeft),
      viewport.left + viewport.width - popoverWidth - EDGE_PADDING
    );
    const wantedTop = placeAbove
      ? rect.top - gap - Math.min(popoverHeight, maxHeight)
      : rect.bottom + gap;
    const top = Math.min(
      Math.max(viewport.top + EDGE_PADDING, wantedTop),
      viewport.top + viewport.height - EDGE_PADDING
    );
    const nextStyle = {
      position: "fixed",
      zIndex: 1000,
      boxSizing: "border-box",
      left,
      top,
      width: popoverWidth,
      maxHeight,
      visibility: "visible",
      ...inheritedStyles.current,
    };

    if (popoverRef.current) {
      copyThemeAttributes(anchor, popoverRef.current);
      appliedProperties.current = applyStyles(popoverRef.current, nextStyle);
    }
  }, [align, anchorRef, gap, matchAnchor, minWidth, open, popoverRef, width]);

  useLayoutEffect(() => {
    if (!open) {
      if (popoverRef.current) {
        appliedProperties.current.forEach((property) => {
          popoverRef.current.style.removeProperty(property);
        });
      }
      appliedProperties.current.clear();
      return;
    }
    if (anchorRef.current) {
      inheritedStyles.current = readInheritedStyles(anchorRef.current);
    }
    place();
  }, [anchorRef, open, place, popoverRef]);

  useEffect(() => {
    if (!open) return undefined;

    const dismissOutside = (event) => {
      if (
        anchorRef.current?.contains(event.target) ||
        popoverRef.current?.contains(event.target)
      ) return;
      close();
    };
    const dismissOnEscape = (event) => {
      if (event.key === "Escape") {
        onEscape?.(event);
        close();
      }
    };
    const refreshStyles = () => {
      if (anchorRef.current) {
        inheritedStyles.current = readInheritedStyles(anchorRef.current);
      }
      place();
    };

    const resizeObserver = typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver(place);
    if (resizeObserver) {
      if (anchorRef.current) resizeObserver.observe(anchorRef.current);
      if (popoverRef.current) resizeObserver.observe(popoverRef.current);
    }

    const mutationObserver = new MutationObserver(refreshStyles);
    let node = anchorRef.current;
    while (node) {
      mutationObserver.observe(node, {
        attributes: true,
        attributeFilter: ["class", "data-theme", "data-bs-theme", "data-mode", "style"],
      });
      node = node.parentElement;
    }

    let frameId;
    const trackAnchor = () => {
      place();
      frameId = window.requestAnimationFrame(trackAnchor);
    };
    frameId = window.requestAnimationFrame(trackAnchor);

    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    window.visualViewport?.addEventListener("resize", place);
    window.visualViewport?.addEventListener("scroll", place);
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("keydown", dismissOnEscape);

    return () => {
      window.cancelAnimationFrame(frameId);
      resizeObserver?.disconnect();
      mutationObserver.disconnect();
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      window.visualViewport?.removeEventListener("resize", place);
      window.visualViewport?.removeEventListener("scroll", place);
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("keydown", dismissOnEscape);
    };
  }, [anchorRef, close, onEscape, open, place, popoverRef]);

  return HIDDEN_STYLE;
}

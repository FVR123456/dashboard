import { useCallback, useEffect, useState } from "react";
import { sanitizeHttpUrl } from "@/utils/urls";

export interface CardLink {
  id: string;
  title: string;
  url: string;
}

export interface CardMetadata {
  coverColor?: string | null;
  links?: CardLink[];
}

export const TRELLO_COVER_COLORS = [
  { name: "Teal", value: "#0F766E" },
  { name: "Verde", value: "#16A34A" },
  { name: "Azul", value: "#2563EB" },
  { name: "Cian", value: "#0284C7" },
  { name: "Marino", value: "#10069F" },
  { name: "Rosa", value: "#E11D48" },
  { name: "Naranja", value: "#EA580C" },
  { name: "Ámbar", value: "#D97706" },
  { name: "Pizarra", value: "#475569" },
] as const;

const META_EVENT = "dashboard:cardmeta:updated";
const LABELS_MODE_EVENT = "dashboard:labelsmode:updated";
const EMPTY_META: CardMetadata = Object.freeze({});
const EMPTY_LINKS: CardLink[] = [];

const metaStorageKey = (userId: string) => `dashboard:cardmeta:${userId}`;
const labelsModeStorageKey = () => "dashboard:board:labels_mode";

interface MetaEventDetail {
  userId?: string;
  cardId?: string;
}

const metaCache = new Map<
  string,
  { raw: string | null; parsed: Record<string, CardMetadata> }
>();

function readAllMeta(userId: string): Record<string, CardMetadata> {
  try {
    const key = metaStorageKey(userId);
    const raw = localStorage.getItem(key);
    const cached = metaCache.get(key);
    if (cached && cached.raw === raw) {
      return cached.parsed;
    }
    if (!raw) {
      const empty: Record<string, CardMetadata> = {};
      metaCache.set(key, { raw: null, parsed: empty });
      return empty;
    }
    const parsed = JSON.parse(raw) as Record<string, CardMetadata>;
    const valid = parsed && typeof parsed === "object" ? parsed : {};
    metaCache.set(key, { raw, parsed: valid });
    return valid;
  } catch {
    return {};
  }
}

function writeAllMeta(
  userId: string,
  data: Record<string, CardMetadata>,
  cardId?: string,
) {
  try {
    const key = metaStorageKey(userId);
    const raw = JSON.stringify(data);
    localStorage.setItem(key, raw);
    metaCache.set(key, { raw, parsed: data });
    window.dispatchEvent(
      new CustomEvent<MetaEventDetail>(META_EVENT, {
        detail: { userId, cardId },
      }),
    );
  } catch {
    // ignorar error de cuota o inaccesibilidad
  }
}

export function getCardCover(userId: string, cardId: string): string | null {
  const all = readAllMeta(userId);
  return all[cardId]?.coverColor ?? null;
}

export function setCardCover(
  userId: string,
  cardId: string,
  color: string | null,
): void {
  const all = { ...readAllMeta(userId) };
  const current = { ...(all[cardId] ?? {}) };
  if (color) {
    current.coverColor = color;
    all[cardId] = current;
  } else {
    delete current.coverColor;
    if (Object.keys(current).length === 0) {
      delete all[cardId];
    } else {
      all[cardId] = current;
    }
  }
  writeAllMeta(userId, all, cardId);
}

export function getCardLinks(userId: string, cardId: string): CardLink[] {
  const all = readAllMeta(userId);
  return all[cardId]?.links ?? EMPTY_LINKS;
}

export function addCardLink(
  userId: string,
  cardId: string,
  link: CardLink,
): void {
  const safeUrl = sanitizeHttpUrl(link.url);
  if (!safeUrl) return;
  const all = { ...readAllMeta(userId) };
  const currentCard = { ...(all[cardId] ?? {}) };
  const currentLinks = currentCard.links ?? [];
  currentCard.links = [...currentLinks, { ...link, url: safeUrl }];
  all[cardId] = currentCard;
  writeAllMeta(userId, all, cardId);
}

export function removeCardLink(
  userId: string,
  cardId: string,
  linkId: string,
): void {
  const all = { ...readAllMeta(userId) };
  if (!all[cardId]?.links) return;
  const currentCard = { ...all[cardId] };
  currentCard.links = (currentCard.links ?? []).filter((l) => l.id !== linkId);
  if (currentCard.links.length === 0) delete currentCard.links;
  if (Object.keys(currentCard).length === 0) {
    delete all[cardId];
  } else {
    all[cardId] = currentCard;
  }
  writeAllMeta(userId, all, cardId);
}

/** Hook reactivo para obtener y actualizar los metadatos de una tarjeta */
export function useCardMeta(userId: string, cardId: string) {
  const [meta, setMeta] = useState<CardMetadata>(() => {
    const all = readAllMeta(userId);
    return all[cardId] ?? EMPTY_META;
  });

  useEffect(() => {
    setMeta(readAllMeta(userId)[cardId] ?? EMPTY_META);

    const onMetaEvent = (e: Event) => {
      const detail = (e as CustomEvent<MetaEventDetail>).detail;
      if (detail?.userId && detail.userId !== userId) return;
      if (detail?.cardId && detail.cardId !== cardId) return;
      const all = readAllMeta(userId);
      setMeta(all[cardId] ?? EMPTY_META);
    };

    const onStorage = (e: StorageEvent) => {
      if (e.key && e.key !== metaStorageKey(userId)) return;
      const all = readAllMeta(userId);
      setMeta(all[cardId] ?? EMPTY_META);
    };

    window.addEventListener(META_EVENT, onMetaEvent);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(META_EVENT, onMetaEvent);
      window.removeEventListener("storage", onStorage);
    };
  }, [userId, cardId]);

  const setCover = useCallback(
    (color: string | null) => {
      setCardCover(userId, cardId, color);
    },
    [userId, cardId],
  );

  const addLink = useCallback(
    (link: Omit<CardLink, "id">) => {
      const id = "link_" + Math.random().toString(36).substring(2, 9);
      addCardLink(userId, cardId, { ...link, id });
    },
    [userId, cardId],
  );

  const removeLink = useCallback(
    (linkId: string) => {
      removeCardLink(userId, cardId, linkId);
    },
    [userId, cardId],
  );

  return {
    coverColor: meta.coverColor ?? null,
    links: meta.links ?? EMPTY_LINKS,
    setCover,
    addLink,
    removeLink,
  };
}

/** Modo de visualización de etiquetas: 'expanded' muestra nombre, 'compact' solo barra de color */
export type LabelsMode = "expanded" | "compact";

export function getLabelsMode(): LabelsMode {
  try {
    return (
      (localStorage.getItem(labelsModeStorageKey()) as LabelsMode) || "expanded"
    );
  } catch {
    return "expanded";
  }
}

export function setLabelsMode(mode: LabelsMode): void {
  try {
    localStorage.setItem(labelsModeStorageKey(), mode);
    window.dispatchEvent(new CustomEvent(LABELS_MODE_EVENT));
  } catch {
    // ignorar
  }
}

export function useLabelsMode(): [LabelsMode, (mode: LabelsMode) => void] {
  const [mode, setModeState] = useState<LabelsMode>(() => getLabelsMode());

  useEffect(() => {
    const handler = () => {
      setModeState(getLabelsMode());
    };
    window.addEventListener(LABELS_MODE_EVENT, handler);
    return () => window.removeEventListener(LABELS_MODE_EVENT, handler);
  }, []);

  const setMode = useCallback((newMode: LabelsMode) => {
    setLabelsMode(newMode);
  }, []);

  return [mode, setMode];
}

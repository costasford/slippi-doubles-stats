// SPDX-License-Identifier: LGPL-3.0-or-later
// Original code for this project; see LICENSE.

// The visitor's replay folder and Melee ISO paths for Dolphin clip files (1 Jan 2027, the owner's answer: the page may ask
// once for the replay folder's full path and keep it in this browser, with a Forget link). Kept in localStorage under one
// key, never put in a URL, never sent anywhere; written only into the clip files the visitor saves.

import { useSyncExternalStore } from "react";

const KEY = "sds-dolphin";

export interface DolphinSetup {
  /** The replay folder's full path, as the visitor gave it (src/dolphinPlayback.mjs's cleanBase tidies it). */
  folder: string;
  /** The Melee ISO's full path, optional, for the "How to open it" command only. */
  iso?: string;
}

export function loadSetup(): DolphinSetup | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return raw && typeof raw.folder === "string" && raw.folder ? { folder: raw.folder, iso: typeof raw.iso === "string" && raw.iso ? raw.iso : undefined } : null;
  } catch {
    return null;
  }
}

// What the page's cards and dialog read, kept in step: a save or Forget here tells every subscriber, and another tab's
// change to the key arrives as a storage event. `memory` holds a setup whose write storage refused, so the visit still
// asks only once.
const listeners = new Set<() => void>();
let memory: DolphinSetup | null = null;
let snapshot: { raw: string; setup: DolphinSetup | null } | null = null;
const changed = () => {
  snapshot = null;
  for (const l of listeners) l();
};

/**
 * Keeps the setup, and says whether this browser's storage took it: false where storage was refused (private mode,
 * full, blocked), the setup then held in memory only, until the page is closed, and asked again next visit.
 */
export function saveSetup(setup: DolphinSetup): boolean {
  memory = setup.iso ? { folder: setup.folder, iso: setup.iso } : { folder: setup.folder };
  let stored = true;
  try {
    localStorage.setItem(KEY, JSON.stringify(memory));
  } catch {
    stored = false;
    // An older copy left in a full storage would otherwise be read back in place of the one just given (currentSetup).
    try {
      localStorage.removeItem(KEY);
    } catch {
      // Storage refused altogether: nothing there to read back.
    }
  }
  changed();
  return stored;
}

/**
 * Whether this browser's storage takes a write at all, asked before the first save so the dialog's first privacy line
 * is true where storage is refused (the re-check of 1 Jan 2027 found it said "kept in this browser" there).
 */
export function storageWorks(): boolean {
  try {
    const probe = "sds-dolphin-probe";
    localStorage.setItem(probe, "1");
    localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

export function forgetSetup(): void {
  memory = null;
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing kept to forget.
  }
  changed();
}

function currentSetup(): DolphinSetup | null {
  let raw = "";
  try {
    raw = localStorage.getItem(KEY) ?? "";
  } catch {
    raw = "";
  }
  if (snapshot && snapshot.raw === raw) return snapshot.setup;
  snapshot = { raw, setup: raw ? loadSetup() : memory };
  return snapshot.setup;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => event.key === KEY && changed();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** The setup kept in this browser, re-read whenever it is saved or forgotten here or in another tab. */
export function useDolphinSetup(): DolphinSetup | null {
  return useSyncExternalStore(subscribe, currentSetup, () => null);
}

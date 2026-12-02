import { create } from "zustand";
import { ROOT_ID, SHARED_WITH_ME_ID, type TreeMap } from "../lib/tree";
import { buildDemoTree } from "../lib/demo";
import type { LayoutKind } from "../layouts/types";

export type TypeFilter = "all" | "folder" | "image" | "video" | "pdf" | "docs";

const SIGNED_IN_KEY = "graphDrive.signedIn";
const TOKEN_KEY = "graphDrive.token";
const TOKEN_EXPIRES_AT_KEY = "graphDrive.tokenExpiresAt";
const TOKEN_TTL_MS = 50 * 60 * 1000;

function readStoredToken(): string | null {
  const token = localStorage.getItem(TOKEN_KEY);
  const expiresAt = Number(localStorage.getItem(TOKEN_EXPIRES_AT_KEY) ?? "0");
  if (!token || !expiresAt || Date.now() >= expiresAt) {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(TOKEN_EXPIRES_AT_KEY);
    return null;
  }
  return token;
}

type State = {
  token: string | null;
  demoMode: boolean;
  tree: TreeMap;
  selectedId: string | null;
  focusRootId: string;
  layout: LayoutKind;
  typeFilter: TypeFilter;
  expanded: Set<string>;
  showAllIds: Set<string>;
  sidebarOpen: boolean;
  selectedIds: Set<string>;
  darkMode: boolean;
  focusedNodeTarget: { id: string; seq: number } | null;
  setToken(token: string | null): void;
  enterDemoMode(): void;
  setTree(tree: TreeMap): void;
  select(id: string | null): void;
  setFocusRoot(id: string): void;
  setLayout(layout: LayoutKind): void;
  setTypeFilter(filter: TypeFilter): void;
  toggleExpand(id: string): void;
  expand(id: string): void;
  collapseAll(): void;
  expandAncestors(id: string): void;
  requestNodeFocus(id: string): void;
  showAll(id: string): void;
  reset(): void;
  setSidebarOpen(open: boolean): void;
  toggleSelectedId(id: string): void;
  clearSelectedIds(): void;
  toggleDarkMode(): void;
};

export const useStore = create<State>((set) => ({
  token: readStoredToken(),
  demoMode: false,
  tree: {},
  selectedId: null,
  focusRootId: ROOT_ID,
  layout: "hierarchical",
  typeFilter: "all",
  expanded: new Set([ROOT_ID]),
  showAllIds: new Set<string>(),
  sidebarOpen: true,
  selectedIds: new Set<string>(),
  darkMode: localStorage.getItem("darkMode") === "true",
  focusedNodeTarget: null,
  setToken: (token) => {
    if (token) {
      localStorage.setItem(SIGNED_IN_KEY, "true");
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(TOKEN_EXPIRES_AT_KEY, String(Date.now() + TOKEN_TTL_MS));
    } else {
      localStorage.removeItem(SIGNED_IN_KEY);
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(TOKEN_EXPIRES_AT_KEY);
    }
    set({ token, demoMode: false });
  },
  enterDemoMode: () => {
    const { tree, initialExpanded } = buildDemoTree();
    set({
      token: null,
      demoMode: true,
      tree,
      selectedId: null,
      focusRootId: ROOT_ID,
      typeFilter: "all",
      expanded: new Set(initialExpanded),
      showAllIds: new Set<string>(),
      sidebarOpen: true,
      selectedIds: new Set<string>(),
      focusedNodeTarget: null,
    });
  },
  setTree: (tree) => set({ tree }),
  select: (id) => set(id !== null ? { selectedId: id, sidebarOpen: true } : { selectedId: id }),
  setFocusRoot: (id) => set({ focusRootId: id }),
  setLayout: (layout) => set({ layout }),
  setTypeFilter: (typeFilter) => set({ typeFilter }),
  toggleExpand: (id) => set((s) => {
    const next = new Set(s.expanded);
    next.has(id) ? next.delete(id) : next.add(id);
    return { expanded: next };
  }),
  expand: (id) => set((s) => {
    const next = new Set(s.expanded);
    next.add(id);
    return { expanded: next };
  }),
  collapseAll: () => set((s) => ({
    expanded: new Set([s.focusRootId]),
  })),
  expandAncestors: (id) => set((s) => {
    const nextExpanded = new Set(s.expanded);
    const nextShowAll = new Set(s.showAllIds);
    const chain: string[] = [];
    let cur: string | null | undefined = id;
    const seen = new Set<string>();
    while (cur && !seen.has(cur)) {
      seen.add(cur);
      chain.push(cur);
      cur = s.tree[cur]?.parentId;
    }
    for (const anc of chain) {
      if (anc !== id) {
        nextExpanded.add(anc);
        nextShowAll.add(anc);
      }
    }
    let nextFocusRoot = s.focusRootId;
    if (!chain.includes(s.focusRootId)) {
      const top = chain[chain.length - 1];
      const sharedRoot = chain[chain.length - 2];
      if (top === SHARED_WITH_ME_ID && sharedRoot) {
        nextFocusRoot = sharedRoot;
        nextExpanded.add(nextFocusRoot);
      } else {
        nextFocusRoot = ROOT_ID;
        nextExpanded.add(ROOT_ID);
      }
    }
    return { expanded: nextExpanded, showAllIds: nextShowAll, focusRootId: nextFocusRoot };
  }),
  requestNodeFocus: (id) => set((s) => ({
    focusedNodeTarget: { id, seq: (s.focusedNodeTarget?.seq ?? 0) + 1 },
  })),
  showAll: (id) => set((s) => ({ showAllIds: new Set([...s.showAllIds, id]) })),
  reset: () => {
    localStorage.removeItem(SIGNED_IN_KEY);
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(TOKEN_EXPIRES_AT_KEY);
    set({
      token: null,
      demoMode: false,
      tree: {},
      selectedId: null,
      focusRootId: ROOT_ID,
      typeFilter: "all",
      expanded: new Set([ROOT_ID]),
      showAllIds: new Set(),
      sidebarOpen: true,
      selectedIds: new Set(),
      focusedNodeTarget: null,
    });
  },
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  toggleSelectedId: (id) => set((s) => {
    const next = new Set(s.selectedIds);
    next.has(id) ? next.delete(id) : next.add(id);
    return { selectedIds: next };
  }),
  clearSelectedIds: () => set({ selectedIds: new Set() }),
  toggleDarkMode: () => set((s) => {
    const next = !s.darkMode;
    localStorage.setItem("darkMode", String(next));
    return { darkMode: next };
  }),
}));

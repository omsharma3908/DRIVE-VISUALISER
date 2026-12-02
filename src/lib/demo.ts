import { mergeChildren, mergeSharedDrives, mergeSharedFolders, ROOT_ID, type TreeMap } from "./tree";
import type { DriveFile } from "../types/drive";

const FOLDER_MIME = "application/vnd.google-apps.folder";

type DemoAsset = {
  svgBg?: [string, string];
  svgLabel?: string;
  docTitle?: string;
  docBody?: string[];
  pdfLines?: string[];
};

const DEMO_ASSETS: Record<string, DemoAsset> = {
  "demo-img-1": { svgBg: ["#0284c7", "#38bdf8"], svgLabel: "Hero Banner v3" },
  "demo-img-2": { svgBg: ["#7c3aed", "#c084fc"], svgLabel: "Dark Theme Mockup" },
  "demo-img-3": { svgBg: ["#059669", "#34d399"], svgLabel: "Brand Palette" },
  "demo-img-4": { svgBg: ["#ea580c", "#fb923c"], svgLabel: "Launch Keynote" },
  "demo-img-5": { svgBg: ["#db2777", "#f472b6"], svgLabel: "Team Offsite 01" },
  "demo-img-6": { svgBg: ["#4f46e5", "#818cf8"], svgLabel: "Team Offsite 02" },
  "demo-img-7": { svgBg: ["#0d9488", "#2dd4bf"], svgLabel: "Summit Stage" },
  "demo-img-8": { svgBg: ["#ca8a04", "#facc15"], svgLabel: "Product Booth" },
  "demo-vid-1": { svgBg: ["#5b21b6", "#8b5cf6"], svgLabel: "Product Walkthrough (1080p)" },
  "demo-vid-2": { svgBg: ["#312e81", "#6366f1"], svgLabel: "Customer Story Cut" },
  "demo-pdf-1": {
    pdfLines: [
      "Graph Drive - Architecture Overview",
      "1. Interactive Node Graph powered by React Flow + Dagre/D3",
      "2. Lazy Drive v3 API Fetching with Batch Concurrency",
      "3. Collection Windows for Grouped Media & Bulk ZIP Export",
      "4. Zero-Write Read-Only Google OAuth 2.0 Scope",
    ],
  },
  "demo-pdf-2": {
    pdfLines: [
      "Brand Guidelines 2026",
      "Primary Palette: Warm Stone & Cobalt Blue",
      "Typography: Inter Sans + JetBrains Mono",
      "Usage: Keep graph node labels concise and legible.",
    ],
  },
  "demo-doc-1": {
    docTitle: "Q4 Product Roadmap",
    docBody: [
      "Objectives",
      "- Ship global file & folder search (Ctrl+K) across My Drive and Shared Drives.",
      "- Add node type filtering and breadcrumb navigation for deep directory trees.",
      "- Provide instant single-file downloads and Google Workspace PDF/XLSX exports.",
    ],
  },
  "demo-sheet-1": {
    docTitle: "Launch Metrics Tracker",
    docBody: [
      "Week 1: 1,420 active graphs  |  Avg depth: 4.2 folders",
      "Week 2: 2,890 active graphs  |  ZIP exports: 614",
      "Week 3: 4,310 active graphs  |  Retention: 68%",
    ],
  },
  "demo-slide-1": {
    docTitle: "Design Review Deck",
    docBody: [
      "Slide 1: Why visual Drive navigation beats nested lists",
      "Slide 2: Collection windows & batched thumbnail loading",
      "Slide 3: Keyboard-first workflows & Demo Mode",
    ],
  },
  "demo-doc-2": {
    docTitle: "API Rate-Limit Notes",
    docBody: [
      "Batch folder expansion is capped at 6 parallel Drive API calls.",
      "Large collections (>= 50 files) stagger thumbnail loading in 4 batches.",
    ],
  },
  "demo-notes-1": {
    docTitle: "README.txt",
    docBody: [
      "Welcome to Graph Drive Demo Mode!",
      "Try clicking folders, Ctrl/Cmd+K to search, filtering by type, or downloading a ZIP.",
    ],
  },
};

export function isDemoFileId(id: string): boolean {
  return id.startsWith("demo-") || id.startsWith("shared-drive:demo-");
}

function makeSvgDataUrl(bg: [string, string], label: string, isVideo = false): string {
  const safe = label.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420">
    <defs>
      <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${bg[0]}"/>
        <stop offset="100%" stop-color="${bg[1]}"/>
      </linearGradient>
    </defs>
    <rect width="640" height="420" fill="url(#g)"/>
    <circle cx="520" cy="95" r="72" fill="white" fill-opacity="0.14"/>
    <circle cx="130" cy="330" r="110" fill="white" fill-opacity="0.1"/>
    ${isVideo ? '<polygon points="295,165 295,245 365,205" fill="white" fill-opacity="0.9"/>' : ""}
    <rect x="36" y="330" width="568" height="54" rx="10" fill="black" fill-opacity="0.28"/>
    <text x="56" y="364" fill="white" font-family="system-ui, -apple-system, sans-serif" font-size="22" font-weight="600">${safe}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function getDemoThumbnailUrl(fileId: string): string | null {
  const asset = DEMO_ASSETS[fileId];
  if (!asset?.svgBg || !asset.svgLabel) return null;
  return makeSvgDataUrl(asset.svgBg, asset.svgLabel, fileId.startsWith("demo-vid-"));
}

export function getDemoDocContent(fileId: string): { title: string; lines: string[] } | null {
  const asset = DEMO_ASSETS[fileId];
  if (!asset?.docTitle || !asset.docBody) return null;
  return { title: asset.docTitle, lines: asset.docBody };
}

function escapePdfText(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function buildSimplePdfBlob(lines: string[]): Blob {
  const textOps = lines
    .map((line, i) => {
      const size = i === 0 ? 18 : 12;
      const y = 740 - i * 28;
      return `BT /F1 ${size} Tf 54 ${y} Td (${escapePdfText(line)}) Tj ET`;
    })
    .join("\n");

  const objs = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${textOps.length} >>\nstream\n${textOps}\nendstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objs) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
  return new Blob([pdf], { type: "application/pdf" });
}

export function getDemoBlob(fileId: string, mimeType: string, name: string): Blob {
  const asset = DEMO_ASSETS[fileId];
  if (mimeType === "application/pdf") {
    return buildSimplePdfBlob(asset?.pdfLines ?? [name, "Sample PDF generated in Demo Mode."]);
  }
  if (asset?.svgBg && asset.svgLabel) {
    const dataUrl = makeSvgDataUrl(asset.svgBg, asset.svgLabel, fileId.startsWith("demo-vid-"));
    const svg = decodeURIComponent(dataUrl.split(",")[1] ?? "");
    return new Blob([svg], { type: "image/svg+xml" });
  }
  const text = asset?.docBody ? `${asset.docTitle}\n\n${asset.docBody.join("\n")}` : `${name}\n\nSample file from Graph Drive Demo Mode.`;
  return new Blob([text], { type: "text/plain" });
}

export function getDemoBlobById(fileId: string): Blob {
  const asset = DEMO_ASSETS[fileId];
  if (asset?.pdfLines) return getDemoBlob(fileId, "application/pdf", fileId);
  if (asset?.svgBg) return getDemoBlob(fileId, "image/svg+xml", fileId);
  return getDemoBlob(fileId, "text/plain", fileId);
}

export function buildDemoTree(): { tree: TreeMap; initialExpanded: string[] } {
  const owner = [{ displayName: "Demo Workspace", emailAddress: "demo@graphdrive.app" }];

  const rootChildren: DriveFile[] = [
    { id: "demo-brand", name: "Brand Assets", mimeType: FOLDER_MIME, modifiedTime: "2026-05-10T10:15:00Z", owners: owner },
    { id: "demo-eng", name: "Engineering", mimeType: FOLDER_MIME, modifiedTime: "2026-05-11T16:40:00Z", owners: owner },
    { id: "demo-media", name: "Event Photos", mimeType: FOLDER_MIME, modifiedTime: "2026-05-08T09:00:00Z", owners: owner },
    { id: "demo-notes-1", name: "README.txt", mimeType: "text/plain", size: "1240", modifiedTime: "2026-05-12T08:30:00Z", owners: owner },
  ];

  const brandChildren: DriveFile[] = [
    { id: "demo-img-1", name: "hero-banner-v3.png", mimeType: "image/png", size: "2480120", modifiedTime: "2026-05-09T11:20:00Z", owners: owner },
    { id: "demo-img-2", name: "dark-theme-mockup.png", mimeType: "image/png", size: "1840310", modifiedTime: "2026-05-09T14:05:00Z", owners: owner },
    { id: "demo-img-3", name: "brand-palette.png", mimeType: "image/png", size: "920400", modifiedTime: "2026-05-07T09:45:00Z", owners: owner },
    { id: "demo-pdf-2", name: "Brand-Guidelines-2026.pdf", mimeType: "application/pdf", size: "4120800", modifiedTime: "2026-05-06T17:10:00Z", owners: owner },
    { id: "demo-slide-1", name: "Design Review Deck", mimeType: "application/vnd.google-apps.presentation", modifiedTime: "2026-05-11T12:00:00Z", owners: owner },
  ];

  const engChildren: DriveFile[] = [
    { id: "demo-specs", name: "API Specs", mimeType: FOLDER_MIME, modifiedTime: "2026-05-11T15:00:00Z", owners: owner },
    { id: "demo-pdf-1", name: "Architecture-Overview.pdf", mimeType: "application/pdf", size: "3185000", modifiedTime: "2026-05-12T09:10:00Z", owners: owner },
    { id: "demo-doc-1", name: "Q4 Product Roadmap", mimeType: "application/vnd.google-apps.document", modifiedTime: "2026-05-11T18:22:00Z", owners: owner },
    { id: "demo-sheet-1", name: "Launch Metrics Tracker", mimeType: "application/vnd.google-apps.spreadsheet", modifiedTime: "2026-05-12T07:50:00Z", owners: owner },
  ];

  const specsChildren: DriveFile[] = [
    { id: "demo-doc-2", name: "API Rate-Limit Notes", mimeType: "application/vnd.google-apps.document", modifiedTime: "2026-05-10T13:15:00Z", owners: owner },
  ];

  const mediaChildren: DriveFile[] = [
    { id: "demo-img-4", name: "launch-keynote.jpg", mimeType: "image/jpeg", size: "3450000", modifiedTime: "2026-05-04T19:30:00Z", owners: owner },
    { id: "demo-img-5", name: "team-offsite-01.jpg", mimeType: "image/jpeg", size: "2910000", modifiedTime: "2026-05-04T20:10:00Z", owners: owner },
    { id: "demo-img-6", name: "team-offsite-02.jpg", mimeType: "image/jpeg", size: "3120000", modifiedTime: "2026-05-04T20:14:00Z", owners: owner },
    { id: "demo-img-7", name: "summit-stage.jpg", mimeType: "image/jpeg", size: "2760000", modifiedTime: "2026-05-05T10:00:00Z", owners: owner },
    { id: "demo-img-8", name: "product-booth.jpg", mimeType: "image/jpeg", size: "2180000", modifiedTime: "2026-05-05T11:45:00Z", owners: owner },
    { id: "demo-vid-1", name: "product-walkthrough.mp4", mimeType: "video/mp4", size: "24800000", modifiedTime: "2026-05-06T15:20:00Z", owners: owner },
    { id: "demo-vid-2", name: "customer-story-cut.mp4", mimeType: "video/mp4", size: "18900000", modifiedTime: "2026-05-06T16:40:00Z", owners: owner },
  ];

  const sharedTeamChildren: DriveFile[] = [
    { id: "demo-shared-doc", name: "Team Onboarding Guide", mimeType: "application/vnd.google-apps.document", driveId: "demo-team", modifiedTime: "2026-05-09T09:00:00Z", owners: owner },
  ];

  let tree: TreeMap = {};
  tree = mergeChildren(tree, ROOT_ID, rootChildren, { groupLooseFiles: true });
  tree = mergeChildren(tree, "demo-brand", brandChildren);
  tree = mergeChildren(tree, "demo-eng", engChildren);
  tree = mergeChildren(tree, "demo-specs", specsChildren);
  tree = mergeChildren(tree, "demo-media", mediaChildren);
  tree = mergeSharedDrives(tree, [{ id: "demo-team", name: "Product Team" }]);
  tree = mergeChildren(tree, "shared-drive:demo-team", sharedTeamChildren, { groupLooseFiles: true });
  tree = mergeSharedFolders(tree, [
    { id: "demo-client-folder", name: "Client Deliverables", mimeType: FOLDER_MIME, modifiedTime: "2026-05-03T12:00:00Z", owners: owner },
  ]);
  tree = mergeChildren(tree, "demo-client-folder", [
    { id: "demo-client-pdf", name: "Signed-SOW.pdf", mimeType: "application/pdf", size: "1520000", modifiedTime: "2026-05-03T12:05:00Z", owners: owner },
  ]);

  return {
    tree,
    initialExpanded: [ROOT_ID, "demo-brand", "demo-eng", "demo-media"],
  };
}

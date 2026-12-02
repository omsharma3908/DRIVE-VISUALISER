import type { DriveFile, SharedDrive } from "../types/drive";
import { getDemoBlobById, getDemoThumbnailUrl, isDemoFileId } from "./demo";

const FIELDS =
  "nextPageToken,files(id,name,mimeType,parents,modifiedTime,size,driveId,webViewLink,owners(displayName,emailAddress))";

/** Thumbnail served via the Drive web UI — uses the browser's live Google session. */
export function thumbnailUrl(fileId: string, size = "w220-h165"): string {
  if (isDemoFileId(fileId)) {
    return getDemoThumbnailUrl(fileId) ?? "";
  }
  return `https://drive.google.com/thumbnail?id=${fileId}&sz=${size}`;
}

/** Open-in-Drive URL for any file. */
export function driveOpenUrl(file: DriveFile): string {
  if (file.webViewLink) return file.webViewLink;
  const docMap: Record<string, string> = {
    "application/vnd.google-apps.document":     "document",
    "application/vnd.google-apps.spreadsheet":  "spreadsheets",
    "application/vnd.google-apps.presentation": "presentation",
  };
  const seg = docMap[file.mimeType];
  return seg
    ? `https://docs.google.com/${seg}/d/${file.id}/edit`
    : `https://drive.google.com/file/d/${file.id}/view`;
}

const EXPORT_SPECS: Record<string, { mimeType: string; ext: string }> = {
  "application/vnd.google-apps.document": {
    mimeType: "application/pdf",
    ext: ".pdf",
  },
  "application/vnd.google-apps.spreadsheet": {
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ext: ".xlsx",
  },
  "application/vnd.google-apps.presentation": {
    mimeType: "application/pdf",
    ext: ".pdf",
  },
};

export function googleExportSpec(mimeType: string): { mimeType: string; ext: string } | null {
  return EXPORT_SPECS[mimeType] ?? null;
}

const DRIVE_FIELDS = "nextPageToken,drives(id,name)";
const BASE = "https://www.googleapis.com/drive/v3";

export type ListResult = { files: DriveFile[]; nextPageToken?: string };
export type SharedDriveResult = { drives: SharedDrive[]; nextPageToken?: string };
export type ListOptions = { driveId?: string };

export type DriveClient = {
  listChildren(parentId: string, pageToken?: string, options?: ListOptions): Promise<ListResult>;
  listSharedDrives(pageToken?: string): Promise<SharedDriveResult>;
  listSharedFolders(pageToken?: string): Promise<ListResult>;
  searchFiles(query: string, pageToken?: string): Promise<ListResult>;
  fetchBytes(fileId: string): Promise<Blob>;
  exportFile(fileId: string, exportMimeType: string): Promise<Blob>;
  embedUrl(file: DriveFile): string | null;
};

export function createDriveClient(getToken: () => string): DriveClient {
  const authHeaders = (): HeadersInit => ({ Authorization: `Bearer ${getToken()}` });

  return {
    async listChildren(parentId, pageToken, options) {
      const params = new URLSearchParams({
        q: `'${parentId}' in parents and trashed=false`,
        pageSize: "1000",
        fields: FIELDS,
        orderBy: "folder,name",
        includeItemsFromAllDrives: "true",
        supportsAllDrives: "true",
      });
      if (options?.driveId) {
        params.set("corpora", "drive");
        params.set("driveId", options.driveId);
      }
      if (pageToken) params.set("pageToken", pageToken);
      const url = `${BASE}/files?${params}`;
      const res = await fetch(url, { headers: authHeaders() });
      if (!res.ok) throw new Error(`Drive list failed: ${res.status} ${await res.text()}`);
      return res.json();
    },

    async listSharedFolders(pageToken) {
      const params = new URLSearchParams({
        q: "sharedWithMe=true and mimeType='application/vnd.google-apps.folder' and trashed=false",
        pageSize: "1000",
        fields: FIELDS,
        orderBy: "name",
      });
      if (pageToken) params.set("pageToken", pageToken);
      const res = await fetch(`${BASE}/files?${params}`, { headers: authHeaders() });
      if (!res.ok) throw new Error(`Shared folders list failed: ${res.status} ${await res.text()}`);
      return res.json();
    },

    async listSharedDrives(pageToken) {
      const params = new URLSearchParams({
        pageSize: "100",
        fields: DRIVE_FIELDS,
      });
      if (pageToken) params.set("pageToken", pageToken);
      const url = `${BASE}/drives?${params}`;
      const res = await fetch(url, { headers: authHeaders() });
      if (!res.ok) throw new Error(`Shared drives list failed: ${res.status} ${await res.text()}`);
      return res.json();
    },

    async searchFiles(query, pageToken) {
      const escaped = query.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
      const params = new URLSearchParams({
        q: `name contains '${escaped}' and trashed=false`,
        pageSize: "40",
        fields: FIELDS,
        orderBy: "modifiedTime desc",
        includeItemsFromAllDrives: "true",
        supportsAllDrives: "true",
      });
      if (pageToken) params.set("pageToken", pageToken);
      const res = await fetch(`${BASE}/files?${params}`, { headers: authHeaders() });
      if (!res.ok) throw new Error(`Drive search failed: ${res.status} ${await res.text()}`);
      return res.json();
    },

    async fetchBytes(fileId) {
      const url = `${BASE}/files/${fileId}?alt=media`;
      const res = await fetch(url, { headers: authHeaders() });
      if (!res.ok) throw new Error(`Drive download failed: ${res.status}`);
      return res.blob();
    },

    async exportFile(fileId, exportMimeType) {
      const params = new URLSearchParams({ mimeType: exportMimeType });
      const url = `${BASE}/files/${fileId}/export?${params}`;
      const res = await fetch(url, { headers: authHeaders() });
      if (!res.ok) throw new Error(`Drive export failed: ${res.status}`);
      return res.blob();
    },

    embedUrl(file) {
      const map: Record<string, string> = {
        "application/vnd.google-apps.document": "document",
        "application/vnd.google-apps.spreadsheet": "spreadsheets",
        "application/vnd.google-apps.presentation": "presentation",
      };
      const segment = map[file.mimeType];
      return segment ? `https://docs.google.com/${segment}/d/${file.id}/preview` : null;
    },
  };
}

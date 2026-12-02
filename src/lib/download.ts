import JSZip from "jszip";
import type { DriveFile } from "../types/drive";
import { googleExportSpec } from "./drive";
import { getDemoBlob, isDemoFileId } from "./demo";

async function fetchFileBlob(
  file: Pick<DriveFile, "id" | "name" | "mimeType">,
  token: string,
  demoMode: boolean
): Promise<{ blob: Blob; downloadName: string }> {
  if (demoMode || isDemoFileId(file.id)) {
    const spec = googleExportSpec(file.mimeType);
    const downloadName = spec && !file.name.endsWith(spec.ext) ? `${file.name}${spec.ext}` : file.name;
    return {
      blob: getDemoBlob(file.id, spec ? spec.mimeType : file.mimeType, file.name),
      downloadName,
    };
  }

  const spec = googleExportSpec(file.mimeType);
  if (spec) {
    const params = new URLSearchParams({ mimeType: spec.mimeType });
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${file.id}/export?${params}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!res.ok) throw new Error(`Failed to export ${file.name}: ${res.status}`);
    const downloadName = file.name.endsWith(spec.ext) ? file.name : `${file.name}${spec.ext}`;
    return { blob: await res.blob(), downloadName };
  }

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) throw new Error(`Failed to fetch ${file.name}: ${res.status}`);
  return { blob: await res.blob(), downloadName: file.name };
}

function triggerBrowserDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function downloadSingleFile(
  file: Pick<DriveFile, "id" | "name" | "mimeType">,
  token: string,
  demoMode = false
): Promise<void> {
  const { blob, downloadName } = await fetchFileBlob(file, token, demoMode);
  triggerBrowserDownload(blob, downloadName);
}

export async function downloadFilesAsZip(
  entries: { id: string; name: string; mimeType?: string }[],
  token: string,
  zipName = "files.zip",
  demoMode = false
): Promise<void> {
  const zip = new JSZip();

  await Promise.all(
    entries.map(async (entry) => {
      const { blob, downloadName } = await fetchFileBlob(
        { id: entry.id, name: entry.name, mimeType: entry.mimeType ?? "application/octet-stream" },
        token,
        demoMode
      );
      zip.file(downloadName, blob);
    })
  );

  const content = await zip.generateAsync({ type: "blob" });
  triggerBrowserDownload(content, zipName);
}

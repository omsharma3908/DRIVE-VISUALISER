import { useMemo } from "react";
import { createDriveClient } from "../../lib/drive";
import { getDemoDocContent, isDemoFileId } from "../../lib/demo";
import type { DriveFile } from "../../types/drive";

export default function GoogleDocPreview({ file }: { file: DriveFile }) {
  const client = useMemo(() => createDriveClient(() => ""), []);
  if (isDemoFileId(file.id)) {
    const content = getDemoDocContent(file.id);
    return (
      <div className="p-4 h-full overflow-auto bg-stone-50 dark:bg-stone-950/60">
        <div className="rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 p-4 shadow-sm space-y-2.5">
          <span className="inline-block text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-300">
            Demo Document Preview
          </span>
          <h3 className="text-sm font-semibold text-stone-800 dark:text-stone-100">
            {content?.title ?? file.name}
          </h3>
          <div className="space-y-1.5 text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
            {(content?.lines ?? ["Sample Google Workspace preview."]).map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </div>
        </div>
      </div>
    );
  }
  const url = client.embedUrl(file);
  if (!url) return <p className="text-stone-400 text-xs">No preview available.</p>;
  return (
    <iframe
      src={url}
      title={file.name}
      className="w-full h-full border-0"
      allow="autoplay"
      sandbox="allow-scripts allow-same-origin"
    />
  );
}

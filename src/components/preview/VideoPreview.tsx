import { useEffect, useState } from "react";
import { createDriveClient } from "../../lib/drive";
import { getDemoThumbnailUrl, isDemoFileId } from "../../lib/demo";
import { useStore } from "../../store/useStore";

export default function VideoPreview({ fileId }: { fileId: string }) {
  const token = useStore((s) => s.token);
  const [src, setSrc] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const isDemo = isDemoFileId(fileId);
  const demoThumb = isDemo ? getDemoThumbnailUrl(fileId) : null;

  useEffect(() => {
    if (isDemo) return;
    let cancelled = false;
    let createdUrl: string | null = null;
    setSrc(null);
    setErr(null);
    (async () => {
      try {
        const client = createDriveClient(() => token ?? "");
        const blob = await client.fetchBytes(fileId);
        createdUrl = URL.createObjectURL(blob);
        if (!cancelled) {
          setSrc(createdUrl);
        } else {
          URL.revokeObjectURL(createdUrl);
        }
      } catch (e) {
        if (!cancelled) setErr(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [fileId, isDemo, token]);

  if (isDemo) {
    return (
      <div className="w-full flex flex-col items-center gap-2 p-2">
        {demoThumb && <img src={demoThumb} alt="Demo video preview" className="w-full rounded-lg border border-stone-200 dark:border-stone-700" />}
        <p className="text-[11px] text-stone-500 dark:text-stone-400 text-center">
          Demo video preview (real MP4 playback is active when connected to Google Drive).
        </p>
      </div>
    );
  }

  if (err) return <p className="text-red-600 dark:text-red-400 text-xs">{err}</p>;
  if (!src) return <p className="text-stone-400 dark:text-stone-500 text-xs animate-pulse">Loading video...</p>;
  return <video src={src} controls className="max-w-full max-h-full mx-auto block" />;
}

"use client";

import { useState } from "react";
import { downloadFile } from "@/lib/api";

export default function StudentDownloadButton({
  fileUrl,
  fileName,
  label = "Unduh file",
}: {
  fileUrl: string;
  fileName?: string;
  label?: string;
}) {
  const [isDownloading, setIsDownloading] = useState(false);
  const [error, setError] = useState("");

  async function handleDownload() {
    setError("");
    setIsDownloading(true);
    try {
      await downloadFile(fileUrl, fileName || label);
    } catch (downloadError) {
      setError(downloadError instanceof Error ? downloadError.message : "File tidak dapat diunduh.");
    } finally {
      setIsDownloading(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => void handleDownload()}
        disabled={isDownloading}
        className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-brand/25 bg-white px-3.5 py-2 text-sm font-semibold text-brand-dark shadow-sm transition-colors hover:border-brand/40 hover:bg-brand/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-wait disabled:opacity-60 motion-reduce:transition-none"
      >
        <svg aria-hidden="true" className="size-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4" />
        </svg>
        {isDownloading ? "Mengunduh..." : label}
      </button>
      {error && <p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import StudentDownloadButton from "@/components/siswa/StudentDownloadButton";
import PageHeader from "@/components/admin/PageHeader";
import { apiFetchList } from "@/lib/api";
import type { MaterialItem } from "@/types/types/learning";

function formatDate(value?: string): string {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "-"
    : new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(date);
}

export default function SiswaMaterialsPage() {
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [pageError, setPageError] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadMaterials() {
      try {
        const result = await apiFetchList<MaterialItem>("/api/materials");
        if (isMounted) setMaterials(result);
      } catch (error) {
        if (isMounted) {
          setPageError(error instanceof Error ? error.message : "Daftar materi gagal dimuat.");
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    void loadMaterials();
    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <div className="mx-auto max-w-[1440px] pb-8">
      <div className="mb-7 overflow-hidden rounded-3xl border border-brand/10 bg-gradient-to-br from-white via-white to-brand/10 p-5 shadow-sm sm:p-7">
        <PageHeader
          eyebrow="Ruang belajar"
          title="Materi belajar"
          description="Buka dan unduh materi yang dibagikan guru untuk kelas Anda."
        />
      </div>

      {pageError && (
        <p role="alert" className="mb-5 rounded-xl border border-red-300 bg-white px-4 py-3 text-sm text-red-700">
          Materi belum dapat dimuat. {pageError}
        </p>
      )}

      {isLoading ? (
        <div aria-label="Memuat materi" aria-busy="true" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="motion-safe:animate-pulse h-48 rounded-xl border border-line bg-white" />
          ))}
        </div>
      ) : materials.length === 0 ? (
        <div className="rounded-3xl border border-line/80 bg-white px-5 py-14 text-center shadow-sm">
          <h2 className="font-[family-name:var(--font-fraunces)] text-xl font-semibold">Belum ada materi</h2>
          <p className="mt-2 text-sm text-muted">Materi dari guru akan muncul di halaman ini.</p>
        </div>
      ) : (
        <section aria-label="Daftar materi" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {materials.map((material) => (
            <article key={material.ID} className="group flex min-h-56 flex-col rounded-2xl border border-line/80 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-md motion-reduce:transform-none motion-reduce:transition-none sm:p-6">
              <span className="grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-brand/15 to-brand/5 text-brand transition-colors group-hover:bg-brand/15">
                <svg aria-hidden="true" className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 3.5h8l4 4V20a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1zM14 3.5V8h4M9 12h6M9 16h6" />
                </svg>
              </span>
              <h2 className="mt-4 text-lg font-semibold">{material.Title}</h2>
              <p className="mt-2 flex-1 whitespace-pre-line text-sm leading-6 text-muted">
                {material.Description?.trim() || "Materi belajar dari guru."}
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                <span className="text-xs text-muted">
                  {material.FileName || "Materi"}{material.CreatedAt ? ` · ${formatDate(material.CreatedAt)}` : ""}
                </span>
                {material.ContentURL ? (
                  <StudentDownloadButton fileUrl={material.ContentURL} fileName={material.FileName} />
                ) : (
                  <span className="text-xs text-muted">File belum tersedia</span>
                )}
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}

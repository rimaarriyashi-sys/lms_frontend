"use client";

import { useEffect, useMemo, useState } from "react";
import EmptyState from "@/components/admin/EmptyState";
import PageHeader from "@/components/admin/PageHeader";
import Pagination from "@/components/admin/Pagination";
import SearchInput from "@/components/admin/SearchInput";
import TableSkeleton from "@/components/admin/TableSkeleton";
import { apiFetchList } from "@/lib/api";
import type { ViewerQuiz } from "@/types/types/learning";

const pageSize = 12;

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "-"
    : new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(date);
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Daftar kuis dan ujian gagal dimuat.";
}

export default function ViewerQuizzesPage() {
  const [quizzes, setQuizzes] = useState<ViewerQuiz[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadQuizzes() {
      try {
        const result = await apiFetchList<ViewerQuiz>("/api/viewer/quizzes");
        if (active) setQuizzes(result);
      } catch (loadError) {
        if (active) setError(getErrorMessage(loadError));
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void loadQuizzes();
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("id");
    if (!term) return quizzes;
    return quizzes.filter((item) =>
      [item.title, item.quiz_type, item.subject_name, item.class_name, item.teacher_name]
        .some((value) => value.toLocaleLowerCase("id").includes(term)),
    );
  }, [quizzes, search]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const visible = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="mx-auto max-w-[1440px] pb-8">
      <div className="mb-7 overflow-hidden rounded-3xl border border-brand/10 bg-gradient-to-br from-white via-white to-brand/10 p-5 shadow-sm sm:p-7">
        <PageHeader
          description="Kuis dan ujian ditampilkan bersama nama guru pembuatnya. Kunci jawaban dan aksi pengubahan tidak tersedia."
          eyebrow="Pemantauan akademik"
          title="Pembuat Kuis dan Ujian"
        />
      </div>
      {error && <p className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</p>}
      <section className="overflow-hidden rounded-2xl border border-line/80 bg-white shadow-sm">
        <div className="border-b border-line/70 bg-gradient-to-r from-surface to-white p-4 sm:p-5">
          <SearchInput
            label="Cari kuis, kelas, atau guru"
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Cari kuis, kelas, atau guru..."
            value={search}
          />
        </div>
        {isLoading ? (
          <div className="p-5"><TableSkeleton columns={6} rows={7} /></div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<svg aria-hidden="true" className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M9.6 9a2.5 2.5 0 1 1 4.3 1.7c-1 .9-1.9 1.3-1.9 2.8M12 17.5v.1" /></svg>}
            title="Belum ada kuis atau ujian"
            description={search ? "Tidak ada asesmen yang cocok dengan pencarian." : "Belum ada kuis atau ujian yang tercatat."}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left">
                <thead className="bg-brand/5 text-xs font-semibold uppercase tracking-wide text-brand-dark">
                  <tr>
                    <th className="px-5 py-3">Asesmen</th>
                    <th className="px-5 py-3">Mapel</th>
                    <th className="px-5 py-3">Kelas</th>
                    <th className="px-5 py-3">Dibuat oleh</th>
                    <th className="px-5 py-3">Periode</th>
                    <th className="px-5 py-3">Jadwal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {visible.map((item) => (
                    <tr key={item.id} className="transition-colors hover:bg-brand/[0.035] motion-reduce:transition-none">
                      <td className="px-5 py-4">
                        <p className="font-medium text-ink">{item.title}</p>
                        <span className="mt-1 inline-flex rounded-full bg-brand/10 px-2.5 py-1 text-xs font-medium text-brand-dark">
                          {item.quiz_type === "ujian" ? "Ujian" : "Kuis"}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-sm text-ink">{item.subject_name || "-"}</td>
                      <td className="px-5 py-4 text-sm text-ink">{item.class_name || "-"}</td>
                      <td className="px-5 py-4 text-sm font-medium text-ink">{item.teacher_name || "-"}</td>
                      <td className="whitespace-nowrap px-5 py-4 text-sm text-ink">{item.semester && item.academic_year ? `${item.semester} ${item.academic_year}` : "Belum ditandai"}</td>
                      <td className="whitespace-nowrap px-5 py-4 text-sm text-ink">
                        <span className="block">{formatDate(item.start_time)}</span>
                        <span className="mt-1 block text-xs text-muted">s.d. {formatDate(item.end_time)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={safePage} pageSize={pageSize} total={filtered.length} onPageChange={setPage} />
          </>
        )}
      </section>
    </div>
  );
}

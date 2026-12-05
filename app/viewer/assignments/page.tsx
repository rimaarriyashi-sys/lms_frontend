"use client";

import { useEffect, useMemo, useState } from "react";
import EmptyState from "@/components/admin/EmptyState";
import PageHeader from "@/components/admin/PageHeader";
import Pagination from "@/components/admin/Pagination";
import SearchInput from "@/components/admin/SearchInput";
import TableSkeleton from "@/components/admin/TableSkeleton";
import { apiFetchList } from "@/lib/api";
import type { ViewerAssignment } from "@/types/types/learning";

const pageSize = 12;

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "-"
    : new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(date);
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Daftar tugas dan projek gagal dimuat.";
}

export default function ViewerAssignmentsPage() {
  const [assignments, setAssignments] = useState<ViewerAssignment[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadAssignments() {
      try {
        const result = await apiFetchList<ViewerAssignment>("/api/viewer/assignments");
        if (active) setAssignments(result);
      } catch (loadError) {
        if (active) setError(getErrorMessage(loadError));
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void loadAssignments();
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("id");
    if (!term) return assignments;
    return assignments.filter((item) =>
      [item.title, item.description, item.subject_name, item.class_name, item.teacher_name, item.type]
        .some((value) => value.toLocaleLowerCase("id").includes(term)),
    );
  }, [assignments, search]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const visible = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="mx-auto max-w-[1440px] pb-8">
      <div className="mb-7 overflow-hidden rounded-3xl border border-brand/10 bg-gradient-to-br from-white via-white to-brand/10 p-5 shadow-sm sm:p-7">
        <PageHeader
          description="Daftar tugas dan projek dari guru. Halaman ini hanya menampilkan data, tanpa aksi perubahan atau unduh."
          eyebrow="Pemantauan akademik"
          title="Tugas dan Projek"
        />
      </div>
      {error && <p className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</p>}
      <section className="overflow-hidden rounded-2xl border border-line/80 bg-white shadow-sm">
        <div className="border-b border-line/70 bg-gradient-to-r from-surface to-white p-4 sm:p-5">
          <SearchInput
            label="Cari tugas, kelas, atau guru"
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Cari tugas, kelas, atau guru..."
            value={search}
          />
        </div>
        {isLoading ? (
          <div className="p-5"><TableSkeleton columns={6} rows={7} /></div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<svg aria-hidden="true" className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M8 4h8M9 3h6v3H9zM6 5H4v16h16V5h-2M8 11h8M8 15h5" /></svg>}
            title="Belum ada tugas"
            description={search ? "Tidak ada tugas yang cocok dengan pencarian." : "Belum ada tugas atau projek yang tercatat."}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left">
                <thead className="bg-brand/5 text-xs font-semibold uppercase tracking-wide text-brand-dark">
                  <tr>
                    <th className="px-5 py-3">Tugas / Projek</th>
                    <th className="px-5 py-3">Mapel</th>
                    <th className="px-5 py-3">Kelas</th>
                    <th className="px-5 py-3">Guru</th>
                    <th className="px-5 py-3">Periode</th>
                    <th className="px-5 py-3">Tenggat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {visible.map((item) => (
                    <tr key={item.id} className="align-top transition-colors hover:bg-brand/[0.035] motion-reduce:transition-none">
                      <td className="px-5 py-4">
                        <p className="font-medium text-ink">{item.title}</p>
                        <p className="mt-1 max-w-md whitespace-pre-wrap text-xs leading-5 text-muted">{item.description || "Tanpa deskripsi"}</p>
                        <span className="mt-2 inline-flex rounded-full bg-brand/10 px-2.5 py-1 text-xs font-medium text-brand-dark">
                          {item.type === "projek" ? "Projek" : "Tugas"}
                        </span>
                        <span className="ml-2 mt-2 inline-flex rounded-full bg-surface px-2.5 py-1 text-xs font-medium text-ink">
                          {item.assessment_category === "ujian" ? "Komponen Ujian" : item.assessment_category === "tugas" ? "Komponen Tugas" : "Belum dikategorikan"}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-sm text-ink">{item.subject_name || "-"}</td>
                      <td className="px-5 py-4 text-sm text-ink">{item.class_name || "-"}</td>
                      <td className="px-5 py-4 text-sm text-ink">{item.teacher_name || "-"}</td>
                      <td className="whitespace-nowrap px-5 py-4 text-sm text-ink">{item.semester && item.academic_year ? `${item.semester} ${item.academic_year}` : "Belum ditandai"}</td>
                      <td className="whitespace-nowrap px-5 py-4 text-sm text-ink">{formatDate(item.deadline)}</td>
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

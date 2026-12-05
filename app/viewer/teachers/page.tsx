"use client";

import { useEffect, useMemo, useState } from "react";
import EmptyState from "@/components/admin/EmptyState";
import PageHeader from "@/components/admin/PageHeader";
import Pagination from "@/components/admin/Pagination";
import SearchInput from "@/components/admin/SearchInput";
import TableSkeleton from "@/components/admin/TableSkeleton";
import { apiFetchList } from "@/lib/api";
import type { User } from "@/types";
import type { TeachingItem } from "@/types/types/learning";

interface TeacherRow {
  teacher: User;
  subjects: string[];
  classes: string[];
}

const pageSize = 12;

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Data guru gagal dimuat.";
}

export default function ViewerTeachersPage() {
  const [teachers, setTeachers] = useState<User[]>([]);
  const [teaching, setTeaching] = useState<TeachingItem[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadData() {
      const [teachersResult, teachingResult] = await Promise.allSettled([
        apiFetchList<User>("/api/viewer/teachers"),
        apiFetchList<TeachingItem>("/api/viewer/teaching"),
      ]);
      if (!active) return;

      const errors: string[] = [];
      if (teachersResult.status === "fulfilled") setTeachers(teachersResult.value);
      else errors.push(getErrorMessage(teachersResult.reason));
      if (teachingResult.status === "fulfilled") setTeaching(teachingResult.value);
      else errors.push(getErrorMessage(teachingResult.reason));
      setError(errors.join(" "));
      setIsLoading(false);
    }
    void loadData();
    return () => {
      active = false;
    };
  }, []);

  const rows = useMemo<TeacherRow[]>(() => teachers.map((teacher) => {
    const assignments = teaching.filter((item) => item.TeacherID === teacher.ID);
    return {
      teacher,
      subjects: [...new Set(assignments.map((item) => item.Subject?.SubjectName).filter((value): value is string => Boolean(value)))].sort((a, b) => a.localeCompare(b, "id")),
      classes: [...new Set(assignments.map((item) => item.Class?.ClassName).filter((value): value is string => Boolean(value)))].sort((a, b) => a.localeCompare(b, "id")),
    };
  }), [teachers, teaching]);
  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("id");
    if (!term) return rows;
    return rows.filter(({ teacher, subjects, classes }) =>
      [teacher.Name, teacher.NISN_NIP ?? "", subjects.join(" "), classes.join(" ")]
        .some((value) => value.toLocaleLowerCase("id").includes(term)),
    );
  }, [rows, search]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const visible = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="mx-auto max-w-[1440px] pb-8">
      <div className="mb-7 overflow-hidden rounded-3xl border border-brand/10 bg-gradient-to-br from-white via-white to-brand/10 p-5 shadow-sm sm:p-7">
        <PageHeader
          description="Data guru dan penugasan mata pelajaran/kelas. Tidak tersedia aksi manajemen akun."
          eyebrow="Pemantauan akademik"
          title="Data Guru"
        />
      </div>
      {error && <p className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</p>}
      <section className="overflow-hidden rounded-2xl border border-line/80 bg-white shadow-sm">
        <div className="border-b border-line/70 bg-gradient-to-r from-surface to-white p-4 sm:p-5">
          <SearchInput
            label="Cari nama guru, mapel, atau kelas"
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Cari nama guru, mapel, atau kelas..."
            value={search}
          />
        </div>
        {isLoading ? (
          <div className="p-5"><TableSkeleton columns={4} rows={7} /></div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<svg aria-hidden="true" className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="10" cy="8" r="3" /><path d="M4 20a6 6 0 0 1 12 0M17 8h4" /></svg>}
            title="Belum ada data guru"
            description={search ? "Tidak ada guru yang cocok dengan pencarian." : "Belum ada akun guru yang terdaftar."}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left">
                <thead className="bg-brand/5 text-xs font-semibold uppercase tracking-wide text-brand-dark">
                  <tr>
                    <th className="px-5 py-3">Nama Guru</th>
                    <th className="px-5 py-3">NIP</th>
                    <th className="px-5 py-3">Mata Pelajaran</th>
                    <th className="px-5 py-3">Kelas Diampu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {visible.map(({ teacher, subjects, classes }) => (
                    <tr key={teacher.ID} className="transition-colors hover:bg-brand/[0.035] motion-reduce:transition-none">
                      <td className="px-5 py-4 text-sm font-medium text-ink">{teacher.Name}</td>
                      <td className="px-5 py-4 text-sm text-ink">{teacher.NISN_NIP || "-"}</td>
                      <td className="px-5 py-4 text-sm text-ink">{subjects.join(", ") || "-"}</td>
                      <td className="px-5 py-4 text-sm text-ink">{classes.join(", ") || "-"}</td>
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

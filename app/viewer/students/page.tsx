"use client";

import { useEffect, useMemo, useState } from "react";
import EmptyState from "@/components/admin/EmptyState";
import PageHeader from "@/components/admin/PageHeader";
import Pagination from "@/components/admin/Pagination";
import SearchInput from "@/components/admin/SearchInput";
import TableSkeleton from "@/components/admin/TableSkeleton";
import { apiFetchList } from "@/lib/api";
import type { Class, User } from "@/types";

interface StudentRow {
  student: User;
  className: string;
  majorName: string;
}

const pageSize = 15;

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Data siswa gagal dimuat.";
}

export default function ViewerStudentsPage() {
  const [students, setStudents] = useState<User[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadData() {
      const [studentsResult, classesResult] = await Promise.allSettled([
        apiFetchList<User>("/api/viewer/students"),
        apiFetchList<Class>("/api/viewer/classes"),
      ]);
      if (!active) return;

      const errors: string[] = [];
      if (studentsResult.status === "fulfilled") setStudents(studentsResult.value);
      else errors.push(getErrorMessage(studentsResult.reason));
      if (classesResult.status === "fulfilled") setClasses(classesResult.value);
      else errors.push(getErrorMessage(classesResult.reason));
      setError(errors.join(" "));
      setIsLoading(false);
    }
    void loadData();
    return () => {
      active = false;
    };
  }, []);

  const rows = useMemo<StudentRow[]>(() => students.map((student) => {
    const schoolClass = classes.find((item) => item.ID === student.ClassID);
    return {
      student,
      className: schoolClass?.ClassName ?? "-",
      majorName: schoolClass?.Major?.MajorName ?? "-",
    };
  }), [classes, students]);
  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("id");
    if (!term) return rows;
    return rows.filter(({ student, className, majorName }) =>
      [student.Name, student.NIS ?? "", className, majorName]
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
          description="Daftar siswa beserta kelas dan jurusan. Informasi kontak dan aksi perubahan tidak ditampilkan."
          eyebrow="Pemantauan akademik"
          title="Data Siswa"
        />
      </div>
      {error && <p className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</p>}
      <section className="overflow-hidden rounded-2xl border border-line/80 bg-white shadow-sm">
        <div className="border-b border-line/70 bg-gradient-to-r from-surface to-white p-4 sm:p-5">
          <SearchInput
            label="Cari nama, NIS, kelas, atau jurusan"
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Cari nama, NIS, kelas, atau jurusan..."
            value={search}
          />
        </div>
        {isLoading ? (
          <div className="p-5"><TableSkeleton columns={4} rows={7} /></div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<svg aria-hidden="true" className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m2.5 9 9.5-5 9.5 5-9.5 5zM6 11v5c3.5 3 8.5 3 12 0v-5M21.5 9v6" /></svg>}
            title="Belum ada data siswa"
            description={search ? "Tidak ada siswa yang cocok dengan pencarian." : "Belum ada siswa yang terdaftar."}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left">
                <thead className="bg-brand/5 text-xs font-semibold uppercase tracking-wide text-brand-dark">
                  <tr>
                    <th className="px-5 py-3">Nama Siswa</th>
                    <th className="px-5 py-3">NIS</th>
                    <th className="px-5 py-3">Kelas</th>
                    <th className="px-5 py-3">Jurusan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {visible.map(({ student, className, majorName }) => (
                    <tr key={student.ID} className="transition-colors hover:bg-brand/[0.035] motion-reduce:transition-none">
                      <td className="px-5 py-4 text-sm font-medium text-ink">{student.Name}</td>
                      <td className="px-5 py-4 text-sm text-ink">{student.NIS || "-"}</td>
                      <td className="px-5 py-4 text-sm text-ink">{className}</td>
                      <td className="px-5 py-4 text-sm text-ink">{majorName}</td>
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

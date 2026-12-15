"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import EmptyState from "@/components/admin/EmptyState";
import PageHeader from "@/components/admin/PageHeader";
import Pagination from "@/components/admin/Pagination";
import SearchInput from "@/components/admin/SearchInput";
import TableSkeleton from "@/components/admin/TableSkeleton";
import { apiFetch, apiFetchList } from "@/lib/api";
import { exportTableExcel } from "@/lib/exportExcel";
import { exportTablePdf } from "@/lib/exportPdf";
import type { Class, Subject } from "@/types";
import type {
  GradePreviewResponse,
  GradePreviewRow,
  GradePreviewWeights,
  TeachingItem,
} from "@/types/types/learning";

type Semester = "" | "Ganjil" | "Genap";

const pageSize = 20;
const academicYearPattern = /^\d{4}\/\d{4}$/;
const selectClassName =
  "h-11 w-full rounded-xl border border-line/80 bg-white px-3 text-sm text-ink shadow-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15 motion-reduce:transition-none";
const gradeNotice =
  "Bobot bersifat sementara, bukan ketentuan resmi sekolah. Skor tiap aktivitas dinormalisasi berdasarkan skor maksimum lalu dirata-ratakan per komponen. Hasil ini hanya preview dan tidak disimpan sebagai nilai resmi. Komponen tanpa penilaian tidak diisi nol; nilai akhir hanya ditampilkan jika ketiga komponen tersedia.";

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Rekap nilai gagal dimuat.";
}

function formatScore(value: number | null): string {
  return value === null
    ? "Belum tersedia"
    : new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(value);
}

function fileSafe(value: string): string {
  return value.toLocaleLowerCase("id").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function scoreCell(value: number | null, count: number): string {
  return value === null ? "Belum tersedia" : `${formatScore(value)} (${count} aktivitas)`;
}

export default function ViewerGradesPage() {
  const [classes, setClasses] = useState<Class[]>([]);
  const [teaching, setTeaching] = useState<TeachingItem[]>([]);
  const [academicYear, setAcademicYear] = useState("");
  const [semester, setSemester] = useState<Semester>("");
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [rows, setRows] = useState<GradePreviewRow[]>([]);
  const [weights, setWeights] = useState<GradePreviewWeights | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [isLoadingOptions, setIsLoadingOptions] = useState(true);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pageError, setPageError] = useState("");
  const requestId = useRef(0);

  useEffect(() => {
    let active = true;
    async function loadOptions() {
      const [classesResult, teachingResult] = await Promise.allSettled([
        apiFetchList<Class>("/api/viewer/classes"),
        apiFetchList<TeachingItem>("/api/viewer/teaching"),
      ]);
      if (!active) return;

      const errors: string[] = [];
      if (classesResult.status === "fulfilled") setClasses(classesResult.value);
      else errors.push(getErrorMessage(classesResult.reason));
      if (teachingResult.status === "fulfilled") setTeaching(teachingResult.value);
      else errors.push(getErrorMessage(teachingResult.reason));
      setPageError(errors.join(" "));
      setIsLoadingOptions(false);
    }
    void loadOptions();
    return () => {
      active = false;
    };
  }, []);

  const subjectOptions = useMemo(() => {
    const subjects = new Map<number, Subject>();
    for (const item of teaching) {
      if (item.ClassID === Number(classId) && item.Subject) {
        subjects.set(item.SubjectID, item.Subject);
      }
    }
    return [...subjects.values()].sort((left, right) =>
      left.SubjectName.localeCompare(right.SubjectName, "id"),
    );
  }, [classId, teaching]);
  const selectedClass = classes.find((item) => String(item.ID) === classId);
  const selectedSubject = subjectOptions.find((item) => String(item.ID) === subjectId);
  const validYear = academicYearPattern.test(academicYear.trim());
  const canLoadPreview = Boolean(semester && validYear && classId && subjectId);

  useEffect(() => {
    const currentRequestId = ++requestId.current;
    void Promise.resolve().then(() => {
      if (currentRequestId !== requestId.current) return null;
      setRows([]);
      setWeights(null);
      setSearch("");
      setPage(1);
      setPageError("");
      if (!canLoadPreview) {
        setIsLoadingPreview(false);
        return null;
      }

      const query = new URLSearchParams({
        semester,
        academic_year: academicYear.trim(),
        class_id: classId,
        subject_id: subjectId,
      });
      setIsLoadingPreview(true);
      return apiFetch<GradePreviewResponse>(`/api/viewer/grades/preview?${query.toString()}`);
    })
      .then((response) => {
        if (!response) return;
        if (currentRequestId !== requestId.current) return;
        if (response.is_official !== false) {
          throw new Error("Respons preview tidak menandai hasil sebagai nonresmi.");
        }
        setRows(response.data);
        setWeights(response.weights);
      })
      .catch((error: unknown) => {
        if (currentRequestId === requestId.current) setPageError(getErrorMessage(error));
      })
      .finally(() => {
        if (currentRequestId === requestId.current) setIsLoadingPreview(false);
      });
  }, [academicYear, canLoadPreview, classId, semester, subjectId]);

  const filteredRows = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("id");
    if (!term) return rows;
    return rows.filter((row) =>
      row.student_name.toLocaleLowerCase("id").includes(term) ||
      row.student_nis.toLocaleLowerCase("id").includes(term),
    );
  }, [rows, search]);
  const pageCount = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const visibleRows = filteredRows.slice((safePage - 1) * pageSize, safePage * pageSize);
  const exportRows = filteredRows.map((row) => [
    row.student_name,
    row.student_nis || "-",
    scoreCell(row.task_avg, row.task_count),
    scoreCell(row.quiz_avg, row.quiz_count),
    scoreCell(row.exam_avg, row.exam_count),
    row.final_score === null ? "Belum lengkap" : formatScore(row.final_score),
  ]);
  const contextTitle = selectedSubject && selectedClass
    ? `${selectedSubject.SubjectName} · ${selectedClass.ClassName}`
    : "Rekap Nilai Sementara";
  const exportFileName = `rekap-nilai-${fileSafe(selectedClass?.ClassName ?? "kelas")}-${fileSafe(selectedSubject?.SubjectName ?? "mapel")}-${fileSafe(semester)}-${fileSafe(academicYear)}.xlsx`;

  async function handleExportExcel() {
    if (filteredRows.length === 0 || !weights) return;
    setIsExporting(true);
    setPageError("");
    try {
      await exportTableExcel({
        fileName: exportFileName,
        sheetName: "Rekap Nilai",
        headerRow: 9,
        rows: [
          ["Rekap Nilai Sementara"],
          ["Mata Pelajaran", selectedSubject?.SubjectName ?? "-"],
          ["Kelas", selectedClass?.ClassName ?? "-"],
          ["Semester", semester],
          ["Tahun Ajaran", academicYear.trim()],
          ["Bobot sementara", `Kuis ${weights.quiz}% · Tugas ${weights.task}% · Ujian ${weights.exam}%`],
          [gradeNotice],
          [],
          ["Nama Siswa", "NIS", "Tugas/Projek", "Kuis", "Ujian", "Nilai Akhir Sementara"],
          ...filteredRows.map((row) => [
            row.student_name,
            row.student_nis || "-",
            row.task_avg === null ? "Belum tersedia" : row.task_avg,
            row.quiz_avg === null ? "Belum tersedia" : row.quiz_avg,
            row.exam_avg === null ? "Belum tersedia" : row.exam_avg,
            row.final_score === null ? "Belum lengkap" : row.final_score,
          ]),
        ],
      });
    } catch (error) {
      setPageError(getErrorMessage(error));
    } finally {
      setIsExporting(false);
    }
  }

  async function handleExportPdf() {
    if (filteredRows.length === 0 || !weights) return;
    setIsExportingPdf(true);
    setPageError("");
    try {
      await exportTablePdf({
        title: "Rekap Nilai Sementara",
        subtitle: `${contextTitle} · ${semester} ${academicYear.trim()}`,
        notice: `${gradeNotice} Bobot saat ini: Kuis ${weights.quiz}%, Tugas ${weights.task}%, Ujian ${weights.exam}%.`,
        fileName: exportFileName.replace(/\.xlsx$/, ".pdf"),
        columns: ["Nama Siswa", "NIS", "Tugas/Projek", "Kuis", "Ujian", "Nilai Akhir Sementara"],
        rows: exportRows,
      });
    } catch (error) {
      setPageError(getErrorMessage(error));
    } finally {
      setIsExportingPdf(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1440px] pb-8">
      <div className="mb-7 overflow-hidden rounded-3xl border border-brand/10 bg-gradient-to-br from-white via-white to-brand/10 p-5 shadow-sm sm:p-7">
        <PageHeader
          description="Preview nonresmi dari aktivitas yang sudah dinilai. Hasil tidak mengubah nilai guru dan tidak disimpan sebagai nilai akhir resmi."
          eyebrow="Pemantauan akademik"
          title="Rekap Nilai per Mata Pelajaran"
          actions={(
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleExportExcel()}
                disabled={filteredRows.length === 0 || isLoadingPreview || isExporting}
                className="min-h-11 rounded-xl border border-brand/30 bg-white px-4 text-sm font-semibold text-brand-dark shadow-sm transition hover:bg-brand/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
              >
                {isExporting ? "Menyiapkan Excel..." : "Download Excel"}
              </button>
              <button
                type="button"
                onClick={() => void handleExportPdf()}
                disabled={filteredRows.length === 0 || isLoadingPreview || isExportingPdf}
                className="min-h-11 rounded-xl bg-brand px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
              >
                {isExportingPdf ? "Menyiapkan PDF..." : "Download PDF"}
              </button>
            </div>
          )}
        />
      </div>

      <div className="mb-5 rounded-2xl border border-brand/20 bg-gradient-to-br from-brand/10 via-brand/5 to-white p-4 text-sm leading-6 text-ink shadow-sm sm:p-5">
        <p className="font-semibold text-brand-dark">Bobot sementara — bukan ketentuan resmi sekolah</p>
        <p className="mt-1">{weights
          ? `Kuis ${weights.quiz}% · Tugas/Projek ${weights.task}% · Ujian ${weights.exam}%.`
          : "Bobot yang berlaku akan dimuat setelah kriteria rekap dipilih."}</p>
        <p className="mt-1 text-muted">Skor setiap aktivitas dinormalisasi ke skala 0–100 berdasarkan skor maksimum lalu dirata-ratakan per komponen. Nilai yang belum tersedia tidak dianggap 0. Nilai akhir preview hanya dihitung saat nilai tugas, kuis, dan ujian tersedia; hasil ini tidak resmi dan tidak mengubah nilai asli guru.</p>
      </div>

      {pageError && <p className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{pageError}</p>}

      <section className="mb-5 rounded-2xl border border-line/80 bg-white p-4 shadow-sm sm:p-5">
        <h2 className="mb-4 text-sm font-semibold text-ink">Pilih periode dan kelas</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-ink">Tahun Ajaran</span>
            <input
              aria-invalid={academicYear.length > 0 && !validYear}
              className={selectClassName}
              disabled={isLoadingOptions}
              onChange={(event) => setAcademicYear(event.target.value)}
              pattern="\d{4}/\d{4}"
              placeholder="YYYY/YYYY"
              value={academicYear}
            />
            {academicYear.length > 0 && !validYear && <span className="mt-1 block text-xs text-red-700">Gunakan format YYYY/YYYY.</span>}
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-ink">Semester</span>
            <select className={selectClassName} disabled={isLoadingOptions} onChange={(event) => setSemester(event.target.value as Semester)} value={semester}>
              <option value="">Pilih semester</option>
              <option value="Ganjil">Ganjil</option>
              <option value="Genap">Genap</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-ink">Kelas</span>
            <select
              className={selectClassName}
              disabled={isLoadingOptions}
              onChange={(event) => {
                setClassId(event.target.value);
                setSubjectId("");
              }}
              value={classId}
            >
              <option value="">Pilih kelas</option>
              {classes.map((schoolClass) => <option key={schoolClass.ID} value={schoolClass.ID}>{schoolClass.ClassName}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-ink">Mata Pelajaran</span>
            <select className={selectClassName} disabled={!classId || isLoadingOptions} onChange={(event) => setSubjectId(event.target.value)} value={subjectId}>
              <option value="">Pilih mata pelajaran</option>
              {subjectOptions.map((subject) => <option key={subject.ID} value={subject.ID}>{subject.SubjectName}</option>)}
            </select>
          </label>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-line/80 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-line/70 bg-gradient-to-r from-surface to-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div>
            <h2 className="text-sm font-semibold text-ink">{contextTitle}</h2>
            <p className="mt-1 text-xs text-muted">
              {canLoadPreview ? `${semester} ${academicYear.trim()}` : "Pilih tahun ajaran, semester, kelas, dan mata pelajaran untuk melihat preview."}
            </p>
          </div>
          {rows.length > 0 && (
            <SearchInput
              label="Cari nama atau NIS siswa"
              onChange={(value) => {
                setSearch(value);
                setPage(1);
              }}
              placeholder="Cari nama atau NIS siswa..."
              value={search}
            />
          )}
        </div>
        {isLoadingPreview ? (
          <div className="p-5"><TableSkeleton columns={6} rows={8} /></div>
        ) : !canLoadPreview ? (
          <EmptyState
            icon={<svg aria-hidden="true" className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20V8l8-4 8 4v12M2.5 20h19M8 10v2M12 10v2M16 10v2M8 15v2M12 15v2M16 15v2" /></svg>}
            title="Pilih kriteria rekap"
            description="Tentukan periode, kelas, dan mata pelajaran terlebih dahulu."
          />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<svg aria-hidden="true" className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 5h16v14H4zM8 9h8M8 13h5" /></svg>}
            title="Belum ada siswa"
            description="Tidak ada siswa terdaftar pada kelas yang dipilih."
          />
        ) : filteredRows.length === 0 ? (
          <EmptyState
            icon={<svg aria-hidden="true" className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></svg>}
            title="Siswa tidak ditemukan"
            description="Ubah kata pencarian untuk melihat siswa lainnya."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left">
                <thead className="bg-brand/5 text-xs font-semibold uppercase tracking-wide text-brand-dark">
                  <tr>
                    <th className="px-5 py-3">Nama Siswa</th>
                    <th className="px-5 py-3">NIS</th>
                    <th className="px-5 py-3">Tugas/Projek</th>
                    <th className="px-5 py-3">Kuis</th>
                    <th className="px-5 py-3">Ujian</th>
                    <th className="px-5 py-3">Nilai Akhir Sementara</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {visibleRows.map((row) => (
                    <tr key={row.student_id} className="transition-colors hover:bg-brand/[0.035] motion-reduce:transition-none">
                      <td className="px-5 py-4 text-sm font-medium text-ink">{row.student_name}</td>
                      <td className="px-5 py-4 text-sm text-ink">{row.student_nis || "-"}</td>
                      <td className="px-5 py-4 text-sm text-ink">
                        {formatScore(row.task_avg)}
                        {row.task_avg !== null && <span className="mt-1 block text-xs text-muted">{row.task_count} aktivitas dinilai</span>}
                      </td>
                      <td className="px-5 py-4 text-sm text-ink">
                        {formatScore(row.quiz_avg)}
                        {row.quiz_avg !== null && <span className="mt-1 block text-xs text-muted">{row.quiz_count} aktivitas dinilai</span>}
                      </td>
                      <td className="px-5 py-4 text-sm text-ink">
                        {formatScore(row.exam_avg)}
                        {row.exam_avg !== null && <span className="mt-1 block text-xs text-muted">{row.exam_count} aktivitas dinilai</span>}
                      </td>
                      <td className="px-5 py-4 text-sm font-semibold text-ink">
                        {row.final_score === null ? "Belum lengkap" : formatScore(row.final_score)}
                        {row.final_score === null && <span className="mt-1 block text-xs font-normal text-muted">Menunggu semua komponen tersedia</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={safePage} pageSize={pageSize} total={filteredRows.length} onPageChange={setPage} />
          </>
        )}
      </section>
    </div>
  );
}

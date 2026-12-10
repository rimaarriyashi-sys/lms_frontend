"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import EmptyState from "@/components/admin/EmptyState";
import Modal from "@/components/admin/Modal";
import PageHeader from "@/components/admin/PageHeader";
import Pagination from "@/components/admin/Pagination";
import SearchInput from "@/components/admin/SearchInput";
import TableSkeleton from "@/components/admin/TableSkeleton";
import { apiFetch, apiFetchList } from "@/lib/api";
import { exportTablePdf } from "@/lib/exportPdf";
import type { AssignmentItem, GradeRow, GenerateGradesResponse, QuizItem, TeachingItem } from "@/types/types/learning";

interface TeachingOption {
  key: string;
  subjectId: number;
  classId: number;
  subjectName: string;
  className: string;
  label: string;
}

interface GradesResponse {
  data: GradeRow[];
}

type Semester = "Ganjil" | "Genap";
type WeightPreset = "50-50" | "40-60" | "30-70" | "60-40" | "custom";

const pageSize = 15;
const academicYearPattern = /^\d{4}\/\d{4}$/;
const weightPresets: { key: WeightPreset; label: string; assignment?: number; quiz?: number }[] = [
  { key: "50-50", label: "Tugas 50% · Kuis 50%", assignment: 50, quiz: 50 },
  { key: "40-60", label: "Tugas 40% · Kuis 60%", assignment: 40, quiz: 60 },
  { key: "30-70", label: "Tugas 30% · Kuis 70%", assignment: 30, quiz: 70 },
  { key: "60-40", label: "Tugas 60% · Kuis 40%", assignment: 60, quiz: 40 },
  { key: "custom", label: "Custom" },
];

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function formatNumber(value: number): string {
  return Number.isFinite(value)
    ? new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(value)
    : "-";
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "-"
    : new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function GradeIcon() {
  return (
    <svg aria-hidden="true" className="size-6" fill="none" viewBox="0 0 24 24">
      <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
    </svg>
  );
}

function GuruGradesContent() {
  const searchParams = useSearchParams();
  const [teaching, setTeaching] = useState<TeachingItem[]>([]);
  const [teachingKey, setTeachingKey] = useState("");
  const [semester, setSemester] = useState<Semester>("Ganjil");
  const [academicYear, setAcademicYear] = useState("2026/2027");
  const [weightPreset, setWeightPreset] = useState<WeightPreset>("40-60");
  const [assignmentWeight, setAssignmentWeight] = useState("40");
  const [quizWeight, setQuizWeight] = useState("60");
  const [sampleAssignmentAverage, setSampleAssignmentAverage] = useState("80");
  const [sampleQuizAverage, setSampleQuizAverage] = useState("90");
  const [componentCounts, setComponentCounts] = useState<{ assignments: number; quizzes: number } | null>(null);
  const [isLoadingComponents, setIsLoadingComponents] = useState(false);
  const [componentError, setComponentError] = useState("");
  const [isCalculationInfoOpen, setIsCalculationInfoOpen] = useState(false);
  const [grades, setGrades] = useState<GradeRow[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [isTeachingLoading, setIsTeachingLoading] = useState(true);
  const [isGradesLoading, setIsGradesLoading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [pageError, setPageError] = useState("");
  const [generateError, setGenerateError] = useState("");
  const [isGenerateConfirmationOpen, setIsGenerateConfirmationOpen] = useState(false);
  const requestId = useRef(0);
  const componentRequestId = useRef(0);
  const requestedClassId = searchParams.get("class_id");
  const requestedSubjectId = searchParams.get("subject_id");
  const hasRequestedTeaching = requestedClassId !== null && requestedSubjectId !== null;

  useEffect(() => {
    let isMounted = true;

    async function loadTeaching() {
      try {
        const result = await apiFetchList<TeachingItem>("/api/guru/teaching");
        if (isMounted) {
          setTeaching(result);
          if (hasRequestedTeaching) {
            setTeachingKey(`${requestedSubjectId}:${requestedClassId}`);
          } else if (result.length > 0) {
            setTeachingKey(`${result[0].SubjectID}:${result[0].ClassID}`);
          }
        }
      } catch (error) {
        if (isMounted) setPageError(getErrorMessage(error, "Daftar kelas dan mata pelajaran gagal dimuat."));
      } finally {
        if (isMounted) setIsTeachingLoading(false);
      }
    }

    void loadTeaching();
    return () => {
      isMounted = false;
    };
  }, [hasRequestedTeaching, requestedClassId, requestedSubjectId]);

  const teachingOptions = useMemo(() => {
    const options = new Map<string, TeachingOption>();
    for (const item of teaching) {
      const subjectName = item.Subject?.SubjectName ?? `Mata pelajaran ${item.SubjectID}`;
      const className = item.Class?.ClassName ?? `Kelas ${item.ClassID}`;
      const key = `${item.SubjectID}:${item.ClassID}`;
      options.set(key, {
        key,
        subjectId: item.SubjectID,
        classId: item.ClassID,
        subjectName,
        className,
        label: `${subjectName} — ${className}`,
      });
    }
    return [...options.values()].sort((left, right) => left.label.localeCompare(right.label, "id"));
  }, [teaching]);

  const selectedTeaching = teachingOptions.find((option) => option.key === teachingKey) ?? null;

  useEffect(() => {
    const currentRequestId = ++componentRequestId.current;
    if (!selectedTeaching) return;

    const query = new URLSearchParams({
      class_id: String(selectedTeaching.classId),
      subject_id: String(selectedTeaching.subjectId),
    });
    void Promise.resolve().then(() => {
      if (currentRequestId !== componentRequestId.current) return null;
      setComponentCounts(null);
      setComponentError("");
      setIsLoadingComponents(true);
      return Promise.all([
        apiFetchList<AssignmentItem>(`/api/assignments?${query.toString()}`),
        apiFetchList<QuizItem>(`/api/guru/quizzes?${query.toString()}`),
      ]);
    }).then((result) => {
      if (!result) return;
      const [assignments, quizzes] = result;
      if (currentRequestId === componentRequestId.current) {
        setComponentCounts({ assignments: assignments.length, quizzes: quizzes.length });
      }
    }).catch((error: unknown) => {
      if (currentRequestId === componentRequestId.current) {
        setComponentError(getErrorMessage(error, "Jumlah tugas dan kuis gagal dimuat."));
      }
    }).finally(() => {
      if (currentRequestId === componentRequestId.current) setIsLoadingComponents(false);
    });
  }, [selectedTeaching]);

  const loadGrades = useCallback(async (option: TeachingOption, selectedSemester: Semester, selectedYear: string) => {
    const currentRequestId = ++requestId.current;
    setIsGradesLoading(true);
    setPageError("");
    try {
      const query = new URLSearchParams({
        class_id: String(option.classId),
        semester: selectedSemester,
        academic_year: selectedYear,
      });
      const result = await apiFetch<GradesResponse>(
        `/api/guru/subjects/${option.subjectId}/grades?${query.toString()}`,
      );
      if (currentRequestId === requestId.current) setGrades(result.data ?? []);
    } catch (error) {
      if (currentRequestId === requestId.current) {
        setGrades([]);
        setPageError(getErrorMessage(error, "Daftar nilai gagal dimuat."));
      }
    } finally {
      if (currentRequestId === requestId.current) setIsGradesLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!selectedTeaching) return;
    void Promise.resolve().then(() => loadGrades(selectedTeaching, semester, academicYear));
  }, [academicYear, loadGrades, selectedTeaching, semester]);

  const filteredGrades = grades.filter((grade) =>
    grade.student_name.toLocaleLowerCase("id").includes(searchTerm.trim().toLocaleLowerCase("id")),
  );
  const pageCount = Math.max(1, Math.ceil(filteredGrades.length / pageSize));
  const safePage = Math.min(currentPage, pageCount);
  const visibleGrades = filteredGrades.slice((safePage - 1) * pageSize, safePage * pageSize);
  const weightsSummary = selectedWeights();
  const totalWeight = weightsSummary ? weightsSummary.assignment + weightsSummary.quiz : 0;
  const totalWeightLabel = weightsSummary ? formatNumber(totalWeight) : "—";
  const assignmentAverage = Number(sampleAssignmentAverage);
  const quizAverage = Number(sampleQuizAverage);
  const hasAssignments = (componentCounts?.assignments ?? 0) > 0;
  const hasQuizzes = (componentCounts?.quizzes ?? 0) > 0;
  const sampleFinalScore = hasAssignments && !hasQuizzes
    ? assignmentAverage
    : !hasAssignments && hasQuizzes
      ? quizAverage
      : (assignmentAverage * Number(assignmentWeight) + quizAverage * Number(quizWeight)) / 100;
  const sampleCalculation = hasAssignments && !hasQuizzes
    ? `Contoh: rata-rata tugas/projek ${formatNumber(assignmentAverage)} = `
    : !hasAssignments && hasQuizzes
      ? `Contoh: rata-rata kuis/ujian ${formatNumber(quizAverage)} = `
      : `Contoh: ${formatNumber(assignmentAverage)}% × ${assignmentWeight}% + ${formatNumber(quizAverage)}% × ${quizWeight}% = `;
  const weightValidationError = weightsSummary && (
    weightsSummary.assignment < 0 || weightsSummary.assignment > 100 ||
    weightsSummary.quiz < 0 || weightsSummary.quiz > 100
  )
    ? "Bobot masing-masing kategori harus antara 0% dan 100%."
    : !weightsSummary
      ? "Masukkan bobot untuk kedua kategori."
      : totalWeight !== 100
      ? "Total bobot harus tepat 100%."
      : "";
  const hasValidWeights = weightsSummary !== null && weightValidationError === "";

  function selectedWeights(): { assignment: number; quiz: number } | null {
    if (!assignmentWeight.trim() || !quizWeight.trim()) return null;
    const assignment = Number(assignmentWeight);
    const quiz = Number(quizWeight);
    if (!Number.isFinite(assignment) || !Number.isFinite(quiz)) return null;
    return { assignment, quiz };
  }

  function validateGenerate(): string {
    if (!selectedTeaching) return "Pilih mata pelajaran dan kelas.";
    if (!academicYearPattern.test(academicYear.trim())) {
      return "Tahun ajaran harus menggunakan format YYYY/YYYY, misalnya 2026/2027.";
    }
    const weights = selectedWeights();
    if (!weights) return "Masukkan bobot untuk kedua kategori.";
    if (
      weights.assignment < 0 || weights.assignment > 100 ||
      weights.quiz < 0 || weights.quiz > 100
    ) {
      return "Bobot masing-masing kategori harus antara 0% dan 100%.";
    }
    if (weights.assignment + weights.quiz !== 100) {
      return "Total bobot harus tepat 100%.";
    }
    if (componentError) return componentError;
    if (isLoadingComponents || componentCounts === null) return "Tunggu sampai jumlah tugas dan kuis selesai dimuat.";
    if (componentCounts.assignments === 0 && componentCounts.quizzes === 0) {
      return "Belum ada tugas atau kuis untuk kelas ini.";
    }
    return "";
  }

  function requestGenerate() {
    setGenerateError("");
    const validationError = validateGenerate();
    if (validationError) {
      setGenerateError(validationError);
      return;
    }
    setIsGenerateConfirmationOpen(true);
  }

  async function handleGenerate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    requestGenerate();
  }

  async function confirmGenerate() {
    if (!selectedTeaching) return;
    const validationError = validateGenerate();
    if (validationError) {
      setGenerateError(validationError);
      setIsGenerateConfirmationOpen(false);
      return;
    }

    const weights = selectedWeights();
    if (!weights) return;
    setIsGenerating(true);
    setGenerateError("");
    setPageError("");
    try {
      const result = await apiFetch<GenerateGradesResponse>(
        `/api/guru/subjects/${selectedTeaching.subjectId}/generate-grades`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            class_id: selectedTeaching.classId,
            semester,
            academic_year: academicYear.trim(),
            assignment_weight: weights.assignment,
            quiz_weight: weights.quiz,
          }),
        },
      );
      setGrades(result.data ?? []);
      setIsGenerateConfirmationOpen(false);
      await loadGrades(selectedTeaching, semester, academicYear.trim());
    } catch (error) {
      setGenerateError(getErrorMessage(error, "Nilai gagal digenerate."));
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleExport() {
    if (!selectedTeaching || filteredGrades.length === 0) return;
    setPageError("");
    const safeName = (value: string) =>
      value.toLocaleLowerCase("id").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    try {
      await exportTablePdf({
        title: `Nilai ${selectedTeaching.subjectName} - ${selectedTeaching.className} (${semester} ${academicYear.trim()})`,
        fileName: `nilai-${safeName(selectedTeaching.subjectName)}-${safeName(selectedTeaching.className)}.pdf`,
        columns: ["Nama", "NIS", "Rata-rata Tugas", "Rata-rata Kuis", "Nilai Akhir"],
        rows: filteredGrades.map((grade) => [
          grade.student_name,
          grade.student_nis || "-",
          formatNumber(grade.assignment_avg),
          formatNumber(grade.quiz_avg),
          formatNumber(grade.final_score),
        ]),
      });
    } catch (error) {
      setPageError(getErrorMessage(error, "PDF nilai gagal dibuat."));
    }
  }

  return (
    <div className="relative mx-auto max-w-[1440px]">
      <PageHeader
        description="Hitung dan tinjau nilai akhir siswa berdasarkan tugas dan kuis."
        eyebrow="Area guru"
        title="Nilai"
      />

      {pageError && (
        <p className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {pageError}
        </p>
      )}

      <section className="mb-7 rounded-2xl border border-line/80 bg-white p-6 shadow-sm shadow-brand/5">
        <div className="mb-5">
          <h2 className="text-xl font-semibold font-[family-name:var(--font-fraunces)] text-ink">Generate Nilai</h2>
          <p className="mt-1 text-sm text-muted">Pilih kelas, semester, tahun ajaran, dan bobot penilaian.</p>
        </div>
        <form className="space-y-4" onSubmit={(event) => void handleGenerate(event)}>
          {generateError && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
              {generateError}
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <label className="block sm:col-span-2 xl:col-span-1">
              <span className="mb-1.5 block text-sm font-medium text-ink">Mapel — Kelas</span>
              <select
                className="h-11 w-full rounded-xl border border-line/80 bg-surface/50 px-3 text-sm text-ink outline-none transition-colors focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10 motion-reduce:transition-none"
                disabled={isTeachingLoading || teachingOptions.length === 0 || isGenerating || isGenerateConfirmationOpen}
                onChange={(event) => {
                  setTeachingKey(event.target.value);
                  setCurrentPage(1);
                  setSearchTerm("");
                }}
                required
                value={teachingKey}
              >
                <option value="">{isTeachingLoading ? "Memuat..." : "Pilih mapel dan kelas"}</option>
                {teachingOptions.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-ink">Semester</span>
              <select
                className="h-11 w-full rounded-xl border border-line/80 bg-surface/50 px-3 text-sm text-ink outline-none transition-colors focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10 motion-reduce:transition-none"
                disabled={isGenerating}
                onChange={(event) => setSemester(event.target.value as Semester)}
                value={semester}
              >
                <option value="Ganjil">Ganjil</option>
                <option value="Genap">Genap</option>
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-ink">Tahun Ajaran</span>
              <input
                className="h-11 w-full rounded-xl border border-line/80 bg-surface/50 px-3 text-sm text-ink outline-none transition-colors focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10 motion-reduce:transition-none"
                disabled={isGenerating}
                onChange={(event) => setAcademicYear(event.target.value)}
                placeholder="YYYY/YYYY"
                value={academicYear}
              />
            </label>
          </div>
          <section aria-labelledby="final-grade-weights" className="rounded-xl border border-line bg-surface/60 p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-ink" id="final-grade-weights">Bobot Nilai Akhir</h3>
                <p className="mt-1 text-sm text-muted">Bobot menentukan seberapa besar rata-rata tiap kategori berkontribusi pada nilai akhir.</p>
              </div>
              <p className="text-sm font-semibold text-brand-dark">Total {totalWeightLabel}%</p>
            </div>
            {weightPreset === "custom" && (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium text-ink">Tugas & Projek (%)</span>
                  <input
                    className="h-11 w-full rounded-xl border border-line/80 bg-surface/50 px-3 text-sm text-ink outline-none transition-colors focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10 motion-reduce:transition-none"
                    disabled={isGenerating}
                    max="100"
                    min="0"
                    onChange={(event) => setAssignmentWeight(event.target.value)}
                    step="1"
                    type="number"
                    value={assignmentWeight}
                    required
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium text-ink">Kuis & Ujian (%)</span>
                  <input
                    className="h-11 w-full rounded-xl border border-line/80 bg-surface/50 px-3 text-sm text-ink outline-none transition-colors focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10 motion-reduce:transition-none"
                    disabled={isGenerating}
                    max="100"
                    min="0"
                    onChange={(event) => setQuizWeight(event.target.value)}
                    step="1"
                    type="number"
                    value={quizWeight}
                    required
                  />
                </label>
              </div>
            )}
            <div aria-label="Preset bobot" className="mt-4 flex flex-wrap gap-2">
              {weightPresets.map((preset) => (
                <button
                  className={`min-h-9 rounded-lg border px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-60 ${
                    weightPreset === preset.key
                      ? "border-brand bg-brand/10 text-brand-dark"
                      : "border-line bg-white text-ink hover:bg-surface"
                  }`}
                  aria-pressed={weightPreset === preset.key}
                  disabled={isGenerating}
                  key={preset.key}
                  onClick={() => {
                    setWeightPreset(preset.key);
                    if (preset.assignment !== undefined && preset.quiz !== undefined) {
                      setAssignmentWeight(String(preset.assignment));
                      setQuizWeight(String(preset.quiz));
                    }
                  }}
                  type="button"
                >
                  {preset.label}
                </button>
              ))}
            </div>
            {weightPreset === "custom" && (
              <p
                aria-live="polite"
                className={`mt-3 text-sm ${weightValidationError ? "text-red-700" : "text-brand-dark"}`}
                role={weightValidationError ? "alert" : "status"}
              >
                {weightValidationError || "Total bobot sudah tepat 100%."}
              </p>
            )}
            <p className="mt-4 rounded-lg border border-brand/15 bg-white px-3 py-2.5 text-sm leading-6 text-ink">
              Nilai akhir menggabungkan rata-rata tugas/projek dan kuis/ujian sesuai bobot yang dipilih.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-ink">Contoh rata-rata tugas/projek</span>
                <input
                  className="h-11 w-full rounded-xl border border-line/80 bg-surface/50 px-3 text-sm text-ink outline-none transition-colors focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10 motion-reduce:transition-none"
                  max="100"
                  min="0"
                  onChange={(event) => setSampleAssignmentAverage(event.target.value)}
                  step="any"
                  type="number"
                  value={sampleAssignmentAverage}
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-ink">Contoh rata-rata kuis/ujian</span>
                <input
                  className="h-11 w-full rounded-xl border border-line/80 bg-surface/50 px-3 text-sm text-ink outline-none transition-colors focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10 motion-reduce:transition-none"
                  max="100"
                  min="0"
                  onChange={(event) => setSampleQuizAverage(event.target.value)}
                  step="any"
                  type="number"
                  value={sampleQuizAverage}
                />
              </label>
              <div aria-live="polite" className="rounded-lg border border-brand/15 bg-white px-3 py-2.5 text-sm leading-5 text-ink sm:max-w-64">
                <p className="font-semibold text-brand-dark">Ringkasan perkiraan nilai</p>
                <p className="mt-1">Tugas/projek: {formatNumber(assignmentAverage)}% × {assignmentWeight}%</p>
                <p>Kuis/ujian: {formatNumber(quizAverage)}% × {quizWeight}%</p>
                <p className="mt-1 font-semibold">
                  Nilai akhir: {hasValidWeights ? formatNumber(sampleFinalScore) : "—"}
                </p>
                <p className="mt-2 text-xs text-muted">
                  {sampleCalculation} {hasValidWeights ? formatNumber(sampleFinalScore) : "—"}
                </p>
              </div>
            </div>
            <p className="text-xs leading-5 text-muted">
              Simulasi memakai rata-rata contoh yang diisi. Nilai aktual dihitung dari skor tugas dan kuis siswa saat Generate Nilai.
            </p>
          </section>

          {selectedTeaching && (
            <section aria-live="polite" className="rounded-2xl border border-line/80 bg-white px-4 py-3 shadow-sm shadow-brand/5">
              <p className="text-sm font-medium text-ink">
                Yang ikut dihitung untuk {selectedTeaching.className} · {selectedTeaching.subjectName}:
              </p>
              {isLoadingComponents ? (
                <p className="mt-1 text-sm text-muted">Memuat jumlah tugas/projek dan kuis/ujian...</p>
              ) : componentError ? (
                <p className="mt-1 text-sm text-red-700" role="alert">{componentError}</p>
              ) : componentCounts ? (
                <>
                  <p className="mt-1 text-sm text-muted">
                    {componentCounts.assignments} tugas/projek dan {componentCounts.quizzes} kuis/ujian.
                  </p>
                  {(componentCounts.assignments === 0) !== (componentCounts.quizzes === 0) && (
                    <p className="mt-2 text-sm text-muted">
                      Komponen ini belum ada; nilai akhir memakai komponen lainnya saja
                    </p>
                  )}
                  {componentCounts.assignments === 0 && componentCounts.quizzes === 0 && (
                    <p className="mt-2 text-sm font-medium text-ink">Belum ada tugas atau kuis untuk kelas ini.</p>
                  )}
                </>
              ) : null}
            </section>
          )}

          <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
            <button
              aria-expanded={isCalculationInfoOpen}
              className="inline-flex min-h-10 items-center gap-2 self-start rounded-lg border border-line px-3 text-sm font-medium text-brand-dark transition-colors hover:bg-brand/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              onClick={() => setIsCalculationInfoOpen((isOpen) => !isOpen)}
              type="button"
            >
              <svg aria-hidden="true" className="size-[18px]" fill="none" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.7" />
                <path d="M12 11v5m0-8h.01" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" />
              </svg>
              Cara perhitungan
            </button>
            <button
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-5 text-sm font-semibold text-white shadow-sm shadow-brand/20 transition-all hover:-translate-y-0.5 hover:bg-brand-dark hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transform-none motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60"
              disabled={
                isGenerating || isTeachingLoading || !selectedTeaching || isLoadingComponents ||
                componentCounts === null || componentError !== "" ||
                (componentCounts.assignments === 0 && componentCounts.quizzes === 0) ||
                (weightPreset === "custom" && !hasValidWeights)
              }
              type="submit"
            >
              {isGenerating ? "Mengenerate..." : "Generate Nilai"}
            </button>
          </div>
          {isCalculationInfoOpen && (
            <div className="rounded-lg border border-brand/20 bg-brand/10 px-4 py-3 text-sm leading-6 text-ink">
              <ul className="list-disc space-y-1 pl-5">
                <li>Skor tiap tugas atau kuis diubah ke persen dari nilai maksimalnya, lalu dirata-rata.</li>
                <li>Tugas yang tidak dikumpulkan atau belum dinilai dihitung 0.</li>
                <li>Kuis dengan esai yang belum selesai dinilai dihitung 0 sampai dinilai.</li>
                <li>Semester dan Tahun Ajaran hanya label untuk memisahkan hasil; generate ulang dengan label yang sama menimpa nilai lama.</li>
              </ul>
            </div>
          )}
        </form>
      </section>

      <section className="overflow-hidden rounded-2xl border border-line/80 bg-white shadow-sm shadow-brand/5">
        <div className="flex flex-col gap-4 border-b border-line p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold font-[family-name:var(--font-fraunces)] text-ink">Daftar Nilai</h2>
            <p className="mt-1 text-sm text-muted">
              {selectedTeaching
                ? `${selectedTeaching.subjectName} · ${selectedTeaching.className} · ${semester} ${academicYear}`
                : "Pilih mata pelajaran dan kelas untuk melihat daftar nilai."}
            </p>
          </div>
          <button
            className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-lg border border-line px-4 text-sm font-semibold text-brand-dark transition-colors hover:bg-brand/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50 sm:self-auto"
            disabled={filteredGrades.length === 0}
            onClick={() => void handleExport()}
            type="button"
          >
            <svg aria-hidden="true" className="size-[18px]" fill="none" viewBox="0 0 24 24">
              <path d="M12 3v12M7 10l5 5 5-5M4 17v4h16v-4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
            </svg>
            Export PDF
          </button>
        </div>

        <div className="border-b border-line p-4">
          <SearchInput
            label="Cari nama siswa"
            onChange={(value) => {
              setSearchTerm(value);
              setCurrentPage(1);
            }}
            placeholder="Cari nama siswa..."
            value={searchTerm}
          />
        </div>

        {isTeachingLoading || isGradesLoading ? (
          <div className="p-5"><TableSkeleton columns={6} rows={8} /></div>
        ) : !selectedTeaching ? (
          <EmptyState
            description="Pilih mata pelajaran dan kelas pada bagian Generate Nilai untuk melihat data."
            icon={<GradeIcon />}
            title="Pilih kelas dan mata pelajaran"
          />
        ) : filteredGrades.length === 0 ? (
          <EmptyState
            description={grades.length === 0 ? "Klik Generate Nilai untuk membuat daftar nilai semester ini." : "Ubah kata pencarian untuk melihat nilai siswa lainnya."}
            icon={<GradeIcon />}
            title={grades.length === 0 ? "Belum ada nilai. Klik Generate Nilai." : "Tidak ada siswa ditemukan"}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] border-collapse text-left">
                <thead className="bg-brand/[0.06]">
                  <tr className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
                    <th className="px-5 py-3.5">Nama</th>
                    <th className="px-5 py-3.5">NIS</th>
                    <th className="px-5 py-3.5">Rata-rata Tugas</th>
                    <th className="px-5 py-3.5">Rata-rata Kuis/Ujian</th>
                    <th className="px-5 py-3.5">Nilai Akhir</th>
                    <th className="px-5 py-3.5">Terakhir digenerate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {visibleGrades.map((grade) => (
                    <tr className="transition-colors hover:bg-brand/[0.04]" key={grade.id}>
                      <td className="px-5 py-4 text-sm font-semibold text-ink">{grade.student_name}</td>
                      <td className="px-5 py-4 text-sm text-ink">{grade.student_nis || "-"}</td>
                      <td className="px-5 py-4 text-sm text-ink">{formatNumber(grade.assignment_avg)}</td>
                      <td className="px-5 py-4 text-sm text-ink">{formatNumber(grade.quiz_avg)}</td>
                      <td className="px-5 py-4">
                        <span className={`inline-flex rounded-full px-3 py-1 text-sm font-semibold ${grade.final_score >= 75 ? "bg-brand/10 text-brand-dark" : "bg-surface text-muted"}`}>
                          {formatNumber(grade.final_score)}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-sm text-muted">{formatDate(grade.generated_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={safePage} pageSize={pageSize} total={filteredGrades.length} onPageChange={setCurrentPage} />
          </>
        )}
      </section>

      {isGenerateConfirmationOpen && selectedTeaching && (
        <Modal
          title="Konfirmasi Generate Nilai"
          onClose={() => {
            if (!isGenerating) setIsGenerateConfirmationOpen(false);
          }}
          maxWidth="max-w-lg"
        >
          <div className="mt-5">
            <p className="rounded-lg border border-brand/20 bg-brand/10 px-4 py-3 text-sm leading-6 text-ink">
              Tugas yang sudah dikumpulkan tetapi belum dinilai dihitung 0. Pastikan semua sudah dinilai.
            </p>
            <p className="mt-4 text-sm text-muted">
              Generate nilai {selectedTeaching.subjectName} — {selectedTeaching.className} untuk semester {semester} tahun ajaran {academicYear}?
            </p>
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                className="min-h-11 rounded-lg border border-line px-5 text-sm font-semibold text-ink transition hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isGenerating}
                onClick={() => setIsGenerateConfirmationOpen(false)}
                type="button"
              >
                Batal
              </button>
              <button
                className="min-h-11 rounded-xl bg-brand px-5 text-sm font-semibold text-white shadow-sm shadow-brand/20 transition-all hover:-translate-y-0.5 hover:bg-brand-dark hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transform-none motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isGenerating}
                onClick={() => void confirmGenerate()}
                type="button"
              >
                {isGenerating ? "Mengenerate..." : "Lanjutkan"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

export default function GuruGradesPage() {
  return (
    <Suspense fallback={<div className="relative mx-auto max-w-[1440px] px-5 py-8 text-sm text-muted">Memuat halaman nilai...</div>}>
      <GuruGradesContent />
    </Suspense>
  );
}

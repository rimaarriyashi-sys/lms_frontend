"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import PageHeader from "@/components/admin/PageHeader";
import { apiFetchList } from "@/lib/api";
import { getRoleId } from "@/lib/auth";
import type { Class, Subject, User } from "@/types";
import type {
  GradeRow,
  TeachingItem,
  ViewerAssignment,
  ViewerQuiz,
} from "@/types/types/learning";

type ViewerRole = 4 | 5;

function subscribeToViewerRole(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  return () => window.removeEventListener("storage", onStoreChange);
}

function getViewerRoleSnapshot(): ViewerRole | null {
  const roleId = getRoleId();
  return roleId === 4 || roleId === 5 ? roleId : null;
}

function getServerViewerRoleSnapshot(): null {
  return null;
}

interface DashboardData {
  teachers: User[] | null;
  students: User[] | null;
  classes: Class[] | null;
  teaching: TeachingItem[] | null;
  subjects: Subject[] | null;
  assignments: ViewerAssignment[] | null;
  quizzes: ViewerQuiz[] | null;
  grades: GradeRow[] | null;
}

const initialData: DashboardData = {
  teachers: null,
  students: null,
  classes: null,
  teaching: null,
  subjects: null,
  assignments: null,
  quizzes: null,
  grades: null,
};

const resourceLabels: Record<keyof DashboardData, string> = {
  teachers: "Data guru",
  students: "Data siswa",
  classes: "Data kelas",
  teaching: "Data pengampu",
  subjects: "Data mata pelajaran",
  assignments: "Data tugas dan projek",
  quizzes: "Data kuis dan ujian",
  grades: "Nilai tersimpan",
};

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Permintaan data gagal.";
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("id-ID").format(value);
}

function formatScore(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 1,
  }).format(value);
}

function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((total, value) => total + value, 0) / values.length;
}

function DashboardIcon({ name }: { name: string }) {
  const common = {
    "aria-hidden": true as const,
    fill: "none",
    stroke: "currentColor",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    strokeWidth: 1.7,
    viewBox: "0 0 24 24",
  };

  switch (name) {
    case "teachers":
      return <svg {...common}><circle cx="10" cy="8" r="3" /><path d="M4 20a6 6 0 0 1 12 0M17 8h4M19 6v4" /></svg>;
    case "students":
      return <svg {...common}><path d="m2.5 9 9.5-5 9.5 5-9.5 5zM6 11v5c3.5 3 8.5 3 12 0v-5M21.5 9v6" /></svg>;
    case "classes":
      return <svg {...common}><path d="M4 5.5h16v14H4zM8 5.5V3.8h8v1.7M8 10h8M8 14h5" /></svg>;
    case "subjects":
      return <svg {...common}><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21zM4 5.5v13M8 7h8M8 11h8" /></svg>;
    case "assignments":
      return <svg {...common}><path d="M8 4h8M9 3h6v3H9zM6 5H4v16h16V5h-2M8 11h8M8 15h5" /></svg>;
    case "quizzes":
      return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M9.6 9a2.5 2.5 0 1 1 4.3 1.7c-1 .9-1.9 1.3-1.9 2.8M12 17.5v.1" /></svg>;
    case "grades":
      return <svg {...common}><path d="M4 20V8l8-4 8 4v12M2.5 20h19M8 10v2M12 10v2M16 10v2M8 15v2M12 15v2M16 15v2" /></svg>;
    case "activities":
      return <svg {...common}><path d="M4 19V5M4 19h17M8 15l3-4 3 2 5-7" /><path d="M16 6h3v3" /></svg>;
    case "dashboard":
    default:
      return <svg {...common}><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" /></svg>;
  }
}

function MetricCard({
  label,
  value,
  detail,
  icon,
  href,
}: {
  label: string;
  value: number | null;
  detail: string;
  icon: string;
  href?: string;
}) {
  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-muted">{label}</p>
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand-dark">
          <span className="size-5"><DashboardIcon name={icon} /></span>
        </span>
      </div>
      <p className="mt-4 font-[family-name:var(--font-fraunces)] text-3xl font-semibold tracking-tight text-ink">
        {value === null ? "—" : formatNumber(value)}
      </p>
      <p className="mt-1 text-xs leading-5 text-muted">{detail}</p>
    </>
  );
  const className = "nx-stat rounded-2xl border border-line/80 bg-white p-5 shadow-sm";

  return href ? (
    <Link href={href} className={`${className} block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand`}>
      {content}
    </Link>
  ) : (
    <article className={className}>{content}</article>
  );
}

function SectionHeading({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-4">
      <h2 className="font-[family-name:var(--font-fraunces)] text-xl font-semibold text-ink">{title}</h2>
      <p className="mt-1 text-sm leading-6 text-muted">{description}</p>
    </div>
  );
}

function HorizontalBarChart({
  title,
  description,
  rows,
  valueLabel,
  formatValue = formatNumber,
}: {
  title: string;
  description: string;
  rows: Array<{ label: string; value: number }>;
  valueLabel: string;
  formatValue?: (value: number) => string;
}) {
  const max = Math.max(...rows.map((row) => row.value), 0);

  return (
    <section className="nx-panel border border-line/80 bg-white p-5 sm:p-6">
      <SectionHeading title={title} description={description} />
      {rows.length === 0 ? (
        <p className="rounded-xl bg-surface px-4 py-6 text-center text-sm text-muted">Belum ada data untuk ditampilkan.</p>
      ) : (
        <div className="space-y-4" role="list" aria-label={`${title}, ${valueLabel}`}>
          {rows.map((row) => (
            <div key={row.label} role="listitem">
              <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                <span className="truncate font-medium text-ink">{row.label}</span>
                <span className="shrink-0 tabular-nums text-muted">{formatValue(row.value)}</span>
              </div>
              <div
                className="h-2.5 overflow-hidden rounded-full bg-brand/10"
                role="meter"
                aria-label={`${row.label}: ${formatValue(row.value)} ${valueLabel}`}
                aria-valuemin={0}
                aria-valuemax={max || 1}
                aria-valuenow={row.value}
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-brand to-brand-dark transition-[width] motion-reduce:transition-none"
                  style={{ width: `${max > 0 ? (row.value / max) * 100 : 0}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function DataAvailability({
  errors,
  isLoading,
}: {
  errors: string[];
  isLoading: boolean;
}) {
  if (isLoading) {
    return <p className="mb-5 rounded-xl border border-brand/15 bg-brand/5 px-4 py-3 text-sm text-brand-dark" role="status">Memuat ringkasan dari data akademik…</p>;
  }
  if (errors.length === 0) return null;

  return (
    <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="alert">
      <p className="font-semibold">Sebagian data belum dapat dimuat</p>
      <p className="mt-1 leading-6">{errors.join(" ")}</p>
      <p className="mt-1 text-xs leading-5">Kartu atau grafik yang bergantung pada data tersebut ditampilkan sebagai tidak tersedia, bukan dianggap bernilai nol.</p>
    </div>
  );
}

export default function ViewerDashboardPage() {
  const roleId = useSyncExternalStore(
    subscribeToViewerRole,
    getViewerRoleSnapshot,
    getServerViewerRoleSnapshot,
  );
  const [data, setData] = useState<DashboardData>(initialData);
  const [errors, setErrors] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadDashboard() {
      const results = await Promise.allSettled([
        apiFetchList<User>("/api/viewer/teachers"),
        apiFetchList<User>("/api/viewer/students"),
        apiFetchList<Class>("/api/viewer/classes"),
        apiFetchList<TeachingItem>("/api/viewer/teaching"),
        apiFetchList<Subject>("/api/subjects"),
        apiFetchList<ViewerAssignment>("/api/viewer/assignments"),
        apiFetchList<ViewerQuiz>("/api/viewer/quizzes"),
        apiFetchList<GradeRow>("/api/viewer/grades"),
      ]);
      if (!active) return;

      const nextData = { ...initialData };
      const nextErrors: string[] = [];
      function applyResult<T>(
        result: PromiseSettledResult<T[]>,
        label: string,
        assign: (value: T[]) => void,
      ) {
        if (result.status === "fulfilled") {
          assign(result.value);
        } else {
          nextErrors.push(`${label}: ${getErrorMessage(result.reason)}`);
        }
      }

      applyResult(results[0], resourceLabels.teachers, (value) => { nextData.teachers = value; });
      applyResult(results[1], resourceLabels.students, (value) => { nextData.students = value; });
      applyResult(results[2], resourceLabels.classes, (value) => { nextData.classes = value; });
      applyResult(results[3], resourceLabels.teaching, (value) => { nextData.teaching = value; });
      applyResult(results[4], resourceLabels.subjects, (value) => { nextData.subjects = value; });
      applyResult(results[5], resourceLabels.assignments, (value) => { nextData.assignments = value; });
      applyResult(results[6], resourceLabels.quizzes, (value) => { nextData.quizzes = value; });
      applyResult(results[7], resourceLabels.grades, (value) => { nextData.grades = value; });

      setData(nextData);
      setErrors(nextErrors);
      setIsLoading(false);
    }

    void loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  const isKepsek = roleId === 5;
  const roleTitle = isKepsek ? "Dashboard Sekolah" : "Dashboard Akademik";
  const roleFocus = isKepsek
    ? "Gambaran umum kondisi pembelajaran dan capaian akademik sekolah berdasarkan data yang tercatat."
    : "Pemantauan data akademik, aktivitas pembelajaran, dan nilai yang tersedia di NexaEdu.";

  const averageOfficialGrade = useMemo(
    () => average((data.grades ?? []).map((grade) => grade.final_score).filter(Number.isFinite)),
    [data.grades],
  );

  const studentsByMajor = useMemo(() => {
    if (!data.students || !data.classes) return null;
    const classById = new Map(data.classes.map((schoolClass) => [schoolClass.ID, schoolClass]));
    const counts = new Map<string, number>();
    for (const student of data.students) {
      const schoolClass = student.ClassID == null ? undefined : classById.get(student.ClassID);
      const majorName = schoolClass?.Major?.MajorName || "Jurusan belum ditentukan";
      counts.set(majorName, (counts.get(majorName) ?? 0) + 1);
    }
    return [...counts.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((left, right) => right.value - left.value || left.label.localeCompare(right.label, "id"))
      .slice(0, 8);
  }, [data.classes, data.students]);

  const connectedMajorCount = useMemo(() => {
    if (!data.classes) return null;
    return new Set(
      data.classes
        .map((schoolClass) => schoolClass.MajorID)
        .filter((majorId): majorId is number => majorId != null),
    ).size;
  }, [data.classes]);

  const gradesByMajor = useMemo(() => {
    if (!data.grades || !data.classes) return null;
    const majorByClass = new Map<number, string>();
    for (const schoolClass of data.classes) {
      if (schoolClass.MajorID != null) {
        majorByClass.set(schoolClass.ID, schoolClass.Major?.MajorName || "Jurusan tidak diketahui");
      }
    }
    const scores = new Map<string, number[]>();
    for (const grade of data.grades) {
      if (grade.class_id == null || !Number.isFinite(grade.final_score)) continue;
      const majorName = majorByClass.get(grade.class_id);
      if (!majorName) continue;
      const values = scores.get(majorName) ?? [];
      values.push(grade.final_score);
      scores.set(majorName, values);
    }
    return [...scores.entries()]
      .map(([label, values]) => ({ label, value: average(values) ?? 0 }))
      .sort((left, right) => right.value - left.value || left.label.localeCompare(right.label, "id"))
      .slice(0, 8);
  }, [data.classes, data.grades]);

  const assignmentTypeCounts = useMemo(() => {
    if (!data.assignments) return null;
    return {
      tugas: data.assignments.filter((item) => item.type === "tugas").length,
      projek: data.assignments.filter((item) => item.type === "projek").length,
    };
  }, [data.assignments]);

  const quizTypeCounts = useMemo(() => {
    if (!data.quizzes) return null;
    return {
      kuis: data.quizzes.filter((item) => item.quiz_type === "kuis").length,
      ujian: data.quizzes.filter((item) => item.quiz_type === "ujian").length,
    };
  }, [data.quizzes]);

  const gradeComparisonRows = gradesByMajor ?? [];
  const gradeComparisonMax = Math.max(...gradeComparisonRows.map((row) => row.value), 0);
  if (roleId === null) return null;

  return (
    <div className="nx-dashboard mx-auto max-w-[1440px] pb-8">
      <section className="nx-viewer-welcome mb-6 rounded-3xl border border-brand/10 p-5 shadow-sm sm:p-7">
        <PageHeader
          description={roleFocus}
          eyebrow={isKepsek ? "Pemantauan sekolah" : "Pemantauan akademik"}
          title={roleTitle}
        />
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted">
          <span className="inline-flex items-center gap-2">
            <span className="size-2 rounded-full bg-emerald-500" aria-hidden="true" />
            Mode baca saja
          </span>
          <span>Ringkasan diperoleh dari data backend yang tersedia.</span>
        </div>
      </section>

      <DataAvailability errors={errors} isLoading={isLoading} />

      <section aria-label="Statistik utama" className={`mb-7 grid gap-4 sm:grid-cols-2 ${isKepsek ? "xl:grid-cols-5" : "xl:grid-cols-4"}`}>
        <MetricCard label="Total Guru" value={data.teachers?.length ?? null} detail="Akun guru terdaftar" icon="teachers" href="/viewer/teachers" />
        <MetricCard label="Total Siswa" value={data.students?.length ?? null} detail="Siswa terdaftar" icon="students" href="/viewer/students" />
        <MetricCard label="Total Kelas" value={data.classes?.length ?? null} detail="Kelas dalam data sekolah" icon="classes" />
        <MetricCard label="Mata Pelajaran" value={data.subjects?.length ?? null} detail="Daftar mapel yang tersedia" icon="subjects" />
        {isKepsek && (
          <MetricCard
            label="Jurusan Terhubung"
            value={connectedMajorCount}
            detail="Jurusan yang terhubung ke kelas"
            icon="classes"
          />
        )}
      </section>

      <section className="mb-7 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <article className="nx-panel border border-line/80 bg-white p-5 sm:p-6" id="activities">
          <SectionHeading
            title={isKepsek ? "Aktivitas pembelajaran tercatat" : "Ringkasan aktivitas akademik"}
            description="Ringkasan materi yang tidak dapat diakses oleh role ini serta jumlah tugas/projek dan kuis/ujian yang tercatat. Jumlah aktivitas bukan ukuran kualitas kinerja."
          />
          {isLoading ? (
            <p className="text-sm text-muted" role="status">Memuat ringkasan aktivitas…</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-xl border border-dashed border-line bg-surface p-4">
                <p className="text-xs font-medium text-muted">Materi</p>
                <p className="mt-2 text-sm font-semibold text-muted">Tidak tersedia</p>
                <p className="mt-1 text-xs leading-5 text-muted">Role ini tidak memiliki akses ke daftar materi.</p>
              </div>
              <div className="rounded-xl bg-gradient-to-br from-brand/10 to-white p-4">
                <p className="text-xs font-medium text-muted">Tugas & Projek</p>
                <p className="mt-2 text-2xl font-semibold tabular-nums text-ink">{data.assignments === null ? "—" : formatNumber(data.assignments.length)}</p>
              </div>
              <div className="rounded-xl bg-gradient-to-br from-brand/10 to-white p-4">
                <p className="text-xs font-medium text-muted">Kuis & Ujian</p>
                <p className="mt-2 text-2xl font-semibold tabular-nums text-ink">{data.quizzes === null ? "—" : formatNumber(data.quizzes.length)}</p>
              </div>
            </div>
          )}
          {(data.assignments !== null || data.quizzes !== null) && (
            <p className="mt-4 border-t border-line/70 pt-3 text-xs leading-5 text-muted">
              Data materi tidak dihitung dalam ringkasan karena aksesnya tidak tersedia untuk role ini.
            </p>
          )}
        </article>

        <article className="nx-panel border border-line/80 bg-gradient-to-br from-brand-dark to-brand p-5 text-white shadow-sm sm:p-6">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/15">
              <span className="size-5"><DashboardIcon name="grades" /></span>
            </span>
            <div>
              <p className="text-sm font-semibold">Gambaran nilai tersimpan</p>
              <p className="mt-1 text-xs leading-5 text-white/75">Berdasarkan nilai yang sudah tersimpan melalui proses nilai guru, bukan preview nonresmi.</p>
            </div>
          </div>
          <p className="mt-5 font-[family-name:var(--font-fraunces)] text-3xl font-semibold tabular-nums">
            {data.grades === null ? "—" : averageOfficialGrade === null ? "Belum ada" : formatScore(averageOfficialGrade)}
          </p>
          <p className="mt-1 text-xs text-white/75">
            {data.grades === null
              ? "Data nilai tidak tersedia."
              : averageOfficialGrade === null
                ? "Belum ada nilai tersimpan untuk dihitung."
                : `Rata-rata ${formatNumber(data.grades.length)} catatan nilai tersimpan.`}
          </p>
          <Link href="/viewer/grades" className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-lg border border-white/25 px-3 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
            Buka rekap nilai
            <svg aria-hidden="true" className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </Link>
        </article>
      </section>

      {isKepsek ? (
        <section className="mb-7 grid gap-5 xl:grid-cols-2" id="classes">
          {studentsByMajor === null ? (
            <section className="nx-panel border border-line/80 bg-white p-5 sm:p-6">
              <SectionHeading title="Sebaran siswa per jurusan" description="Perbandingan jumlah siswa berdasarkan jurusan kelas." />
              <p className="rounded-xl bg-surface px-4 py-5 text-sm text-muted">Grafik tidak tersedia karena data kelas atau siswa belum berhasil dimuat.</p>
            </section>
          ) : (
            <HorizontalBarChart
              title="Sebaran siswa per jurusan"
              description="Jumlah siswa berdasarkan jurusan pada kelas yang terhubung."
              rows={studentsByMajor}
              valueLabel="siswa"
            />
          )}
          {gradesByMajor === null ? (
            <section className="nx-panel border border-line/80 bg-white p-5 sm:p-6">
              <SectionHeading title="Rata-rata nilai tersimpan per jurusan" description="Perbandingan deskriptif nilai tersimpan, bukan penilaian kualitas sekolah." />
              <p className="rounded-xl bg-surface px-4 py-5 text-sm text-muted">Grafik tidak tersedia karena data kelas atau nilai belum berhasil dimuat.</p>
            </section>
          ) : (
            <HorizontalBarChart
              title="Rata-rata nilai tersimpan per jurusan"
              description="Rata-rata catatan nilai tersimpan yang terhubung ke kelas dan jurusan."
              rows={gradeComparisonRows}
              valueLabel="poin"
              formatValue={formatScore}
            />
          )}
        </section>
      ) : (
        <section className="mb-7 grid gap-5 lg:grid-cols-2" id="assessments">
          <article className="nx-panel border border-line/80 bg-white p-5 sm:p-6" id="classes">
            <SectionHeading title="Cakupan kelas & jurusan" description="Ringkasan struktur kelas dari data sekolah." />
            {data.classes === null ? (
              <p className="rounded-xl bg-surface px-4 py-5 text-sm text-muted">Data kelas tidak tersedia.</p>
            ) : data.classes.length === 0 ? (
              <p className="rounded-xl bg-surface px-4 py-5 text-sm text-muted">Belum ada kelas terdaftar.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {[...new Set(data.classes.map((item) => item.Major?.MajorName).filter((value): value is string => Boolean(value)))]
                  .sort((left, right) => left.localeCompare(right, "id"))
                  .map((major) => (
                    <span key={major} className="rounded-full border border-brand/15 bg-brand/5 px-3 py-1.5 text-sm font-medium text-brand-dark">
                      {major}
                    </span>
                  ))}
                {data.classes.some((item) => !item.Major?.MajorName) && (
                  <span className="rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-muted">Jurusan belum ditentukan</span>
                )}
              </div>
            )}
          </article>
          <article className="nx-panel border border-line/80 bg-white p-5 sm:p-6" id="subjects">
            <SectionHeading title="Penugasan mata pelajaran" description="Jumlah relasi pengampu yang tersedia di kelas." />
            <p className="font-[family-name:var(--font-fraunces)] text-3xl font-semibold tabular-nums text-ink">
              {data.teaching === null ? "—" : formatNumber(data.teaching.length)}
            </p>
            <p className="mt-1 text-sm text-muted">Relasi guru, mata pelajaran, dan kelas.</p>
            {data.teaching && data.teaching.length > 0 && (
              <p className="mt-4 border-t border-line/70 pt-3 text-xs leading-5 text-muted">
                {formatNumber(new Set(data.teaching.map((item) => item.SubjectID)).size)} mata pelajaran dan{" "}
                {formatNumber(new Set(data.teaching.map((item) => item.TeacherID).filter((teacherID): teacherID is string => teacherID !== null)).size)} guru memiliki penugasan tercatat.
              </p>
            )}
          </article>
          {studentsByMajor === null ? (
            <section className="nx-panel border border-line/80 bg-white p-5 sm:p-6">
              <SectionHeading title="Sebaran siswa per jurusan" description="Jumlah siswa berdasarkan jurusan kelas." />
              <p className="rounded-xl bg-surface px-4 py-5 text-sm text-muted">Grafik tidak tersedia karena data kelas atau siswa belum berhasil dimuat.</p>
            </section>
          ) : (
            <HorizontalBarChart
              title="Sebaran siswa per jurusan"
              description="Jumlah siswa berdasarkan jurusan pada kelas yang terhubung."
              rows={studentsByMajor}
              valueLabel="siswa"
            />
          )}
        </section>
      )}

      <section className="mb-7 grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
        <article className="nx-panel border border-line/80 bg-white p-5 sm:p-6">
          <SectionHeading title="Tugas & projek" description="Jumlah aktivitas berdasarkan jenis, bukan indikator kualitas atau performa guru." />
          {assignmentTypeCounts === null ? (
            <p className="rounded-xl bg-surface px-4 py-5 text-sm text-muted">Data tugas tidak tersedia.</p>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-brand/5 p-4">
                <p className="text-xs font-medium text-muted">Tugas</p>
                <p className="mt-2 text-2xl font-semibold tabular-nums text-ink">{formatNumber(assignmentTypeCounts.tugas)}</p>
              </div>
              <div className="rounded-xl bg-brand/5 p-4">
                <p className="text-xs font-medium text-muted">Projek</p>
                <p className="mt-2 text-2xl font-semibold tabular-nums text-ink">{formatNumber(assignmentTypeCounts.projek)}</p>
              </div>
            </div>
          )}
          <Link href="/viewer/assignments" className="mt-4 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-brand-dark hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
            Lihat daftar tugas
            <svg aria-hidden="true" className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </Link>
        </article>
        <article className="nx-panel border border-line/80 bg-white p-5 sm:p-6">
          <SectionHeading title="Kuis & ujian" description="Jumlah asesmen tercatat menurut jenisnya." />
          {quizTypeCounts === null ? (
            <p className="rounded-xl bg-surface px-4 py-5 text-sm text-muted">Data kuis dan ujian tidak tersedia.</p>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-brand/5 p-4">
                <p className="text-xs font-medium text-muted">Kuis</p>
                <p className="mt-2 text-2xl font-semibold tabular-nums text-ink">{formatNumber(quizTypeCounts.kuis)}</p>
              </div>
              <div className="rounded-xl bg-brand/5 p-4">
                <p className="text-xs font-medium text-muted">Ujian</p>
                <p className="mt-2 text-2xl font-semibold tabular-nums text-ink">{formatNumber(quizTypeCounts.ujian)}</p>
              </div>
            </div>
          )}
          <Link href="/viewer/quizzes" className="mt-4 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-brand-dark hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
            Lihat daftar asesmen
            <svg aria-hidden="true" className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </Link>
        </article>
      </section>

      {isKepsek && gradeComparisonRows.length > 0 && (
        <section className="nx-panel border border-line/80 bg-white p-5 sm:p-6">
          <SectionHeading title="Cakupan perbandingan nilai" description="Menampilkan jumlah catatan nilai tersimpan per jurusan agar konteks perbandingan transparan." />
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {gradeComparisonRows.map((row) => {
              const records = (data.grades ?? []).filter((grade) => {
                if (grade.class_id == null) return false;
                const schoolClass = data.classes?.find((item) => item.ID === grade.class_id);
                return (schoolClass?.Major?.MajorName || "Jurusan tidak diketahui") === row.label;
              }).length;
              return (
                <div key={row.label} className="rounded-xl border border-line/70 bg-surface/70 p-4">
                  <p className="truncate text-sm font-semibold text-ink">{row.label}</p>
                  <p className="mt-2 text-xs text-muted">{formatNumber(records)} catatan nilai</p>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-brand/10" aria-hidden="true">
                    <div className="h-full rounded-full bg-brand" style={{ width: `${gradeComparisonMax > 0 ? (row.value / gradeComparisonMax) * 100 : 0}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

    </div>
  );
}

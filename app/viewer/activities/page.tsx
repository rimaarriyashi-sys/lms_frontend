"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import EmptyState from "@/components/admin/EmptyState";
import PageHeader from "@/components/admin/PageHeader";
import Pagination from "@/components/admin/Pagination";
import SearchInput from "@/components/admin/SearchInput";
import TableSkeleton from "@/components/admin/TableSkeleton";
import { apiFetch, apiFetchList } from "@/lib/api";
import { getRoleId } from "@/lib/auth";
import type { ViewerAssignment, ViewerQuiz } from "@/types/types/learning";

type ActivityKind = "tugas" | "projek" | "kuis" | "ujian";
type ActivityStatus = {
  total: number;
  submitted: number;
  graded: number;
};

interface ActivityRow {
  id: string;
  sourceId: number;
  kind: ActivityKind;
  title: string;
  subject: string;
  className: string;
  teacher: string;
  period: string;
  date: string;
  dateLabel: string;
  status: ActivityStatus | null;
  statusError: boolean;
}

interface AssignmentStatusResponse {
  summary: {
    total_students: number;
    submitted: number;
    graded: number;
  };
}

interface QuizStatusResponse {
  summary: {
    total_students: number;
    finished: number;
    graded: number;
  };
}

type ActivityFilter = "semua" | "tugas" | "projek" | "kuis" | "ujian";

const pageSize = 15;

function subscribeToViewerRole(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  return () => window.removeEventListener("storage", onStoreChange);
}

function getViewerRoleSnapshot(): number | null {
  const roleId = getRoleId();
  return roleId === 4 || roleId === 5 ? roleId : null;
}

function getServerViewerRoleSnapshot(): null {
  return null;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Data aktivitas gagal dimuat.";
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "-"
    : new Intl.DateTimeFormat("id-ID", {
      dateStyle: "medium",
      timeZone: "Asia/Jakarta",
    }).format(date);
}

function getAssignmentKind(value: string): "tugas" | "projek" {
  return value === "projek" ? "projek" : "tugas";
}

function getQuizKind(value: string): "kuis" | "ujian" {
  return value === "ujian" ? "ujian" : "kuis";
}

function activityBadgeClass(kind: ActivityKind): string {
  return kind === "ujian"
    ? "bg-amber-100 text-amber-900"
    : kind === "kuis"
      ? "bg-violet-100 text-violet-900"
      : kind === "projek"
        ? "bg-sky-100 text-sky-900"
        : "bg-brand/10 text-brand-dark";
}

export default function ViewerActivitiesPage() {
  const roleId = useSyncExternalStore(
    subscribeToViewerRole,
    getViewerRoleSnapshot,
    getServerViewerRoleSnapshot,
  );
  const [activities, setActivities] = useState<ActivityRow[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ActivityFilter>("semua");
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadActivities() {
      const [assignmentsResult, quizzesResult] = await Promise.allSettled([
        apiFetchList<ViewerAssignment>("/api/viewer/assignments"),
        apiFetchList<ViewerQuiz>("/api/viewer/quizzes"),
      ]);
      if (!active) return;

      const nextErrors: string[] = [];
      const assignments = assignmentsResult.status === "fulfilled" ? assignmentsResult.value : [];
      const quizzes = quizzesResult.status === "fulfilled" ? quizzesResult.value : [];
      if (assignmentsResult.status === "rejected") {
        nextErrors.push(`Daftar tugas dan projek: ${getErrorMessage(assignmentsResult.reason)}`);
      }
      if (quizzesResult.status === "rejected") {
        nextErrors.push(`Daftar kuis dan ujian: ${getErrorMessage(quizzesResult.reason)}`);
      }

      const rows: ActivityRow[] = [
        ...assignments.map((item) => ({
          id: `assignment-${item.id}`,
          sourceId: item.id,
          kind: getAssignmentKind(item.type),
          title: item.title,
          subject: item.subject_name,
          className: item.class_name,
          teacher: item.teacher_name,
          period: item.semester && item.academic_year
            ? `${item.semester} ${item.academic_year}`
            : "Belum ditandai",
          date: item.deadline,
          dateLabel: "Tenggat",
          status: null,
          statusError: false,
        })),
        ...quizzes.map((item) => ({
          id: `quiz-${item.id}`,
          sourceId: item.id,
          kind: getQuizKind(item.quiz_type),
          title: item.title,
          subject: item.subject_name,
          className: item.class_name,
          teacher: item.teacher_name,
          period: item.semester && item.academic_year
            ? `${item.semester} ${item.academic_year}`
            : "Belum ditandai",
          date: item.start_time,
          dateLabel: "Mulai",
          status: null,
          statusError: false,
        })),
      ].sort((left, right) => new Date(right.date).getTime() - new Date(left.date).getTime());

      setActivities(rows);
      setError(nextErrors.join(" "));
      setIsLoading(false);

      for (let index = 0; index < rows.length; index += 5) {
        const batch = rows.slice(index, index + 5);
        const results = await Promise.allSettled(batch.map(async (row) => {
          if (row.kind === "tugas" || row.kind === "projek") {
            const response = await apiFetch<AssignmentStatusResponse>(
              `/api/viewer/assignments/${row.sourceId}/submissions`,
            );
            return {
              total: response.summary.total_students,
              submitted: response.summary.submitted,
              graded: response.summary.graded,
            };
          }
          const response = await apiFetch<QuizStatusResponse>(
            `/api/viewer/quizzes/${row.sourceId}/results`,
          );
          return {
            total: response.summary.total_students,
            submitted: response.summary.finished,
            graded: response.summary.graded,
          };
        }));
        if (!active) return;

        setActivities((current) => current.map((activity) => {
          const resultIndex = batch.findIndex((row) => row.id === activity.id);
          if (resultIndex === -1) return activity;
          const result = results[resultIndex];
          return result.status === "fulfilled"
            ? { ...activity, status: result.value }
            : { ...activity, statusError: true };
        }));
      }
    }

    void loadActivities();
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("id");
    return activities.filter((item) => {
      if (filter !== "semua" && item.kind !== filter) return false;
      if (!term) return true;
      return [
        item.title,
        item.subject,
        item.className,
        item.teacher,
        item.kind,
        item.period,
      ].some((value) => value.toLocaleLowerCase("id").includes(term));
    });
  }, [activities, filter, search]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const visible = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const isKepsek = roleId === 5;

  return (
    <div className="mx-auto max-w-[1440px] pb-8">
      <div className="mb-7 overflow-hidden rounded-3xl border border-brand/10 bg-gradient-to-br from-white via-white to-brand/10 p-5 shadow-sm sm:p-7">
        <PageHeader
          description="Daftar aktivitas pembelajaran dengan kelas, mata pelajaran, guru, periode, tenggat/jadwal, dan status pengumpulan atau pengerjaan yang tersedia."
          eyebrow={isKepsek ? "Pemantauan sekolah" : "Pemantauan akademik"}
          title={isKepsek ? "Aktivitas Pembelajaran" : "Monitoring Pembelajaran"}
        />
      </div>

      {error && (
        <p className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}

      <section className="overflow-hidden rounded-2xl border border-line/80 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-line/70 bg-gradient-to-r from-surface to-white p-4 sm:p-5 lg:flex-row lg:items-end lg:justify-between">
          <SearchInput
            label="Cari aktivitas, mata pelajaran, kelas, atau guru"
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Cari aktivitas, mapel, kelas, atau guru..."
            value={search}
          />
          <label className="block w-full lg:max-w-56">
            <span className="mb-1.5 block text-xs font-medium text-muted">Jenis aktivitas</span>
            <select
              className="h-11 w-full rounded-xl border border-line/80 bg-white px-3 text-sm text-ink shadow-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15"
              onChange={(event) => {
                setFilter(event.target.value as ActivityFilter);
                setPage(1);
              }}
              value={filter}
            >
              <option value="semua">Semua jenis</option>
              <option value="tugas">Tugas</option>
              <option value="projek">Projek</option>
              <option value="kuis">Kuis</option>
              <option value="ujian">Ujian</option>
            </select>
          </label>
        </div>

        {isLoading ? (
          <div className="p-5"><TableSkeleton columns={7} rows={7} /></div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<svg aria-hidden="true" className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19V5M4 19h17M8 15l3-4 3 2 5-7" /></svg>}
            title="Belum ada aktivitas"
            description={search || filter !== "semua" ? "Tidak ada aktivitas yang cocok dengan pencarian atau filter." : "Belum ada tugas, projek, kuis, atau ujian yang tercatat."}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1120px] text-left">
                <thead className="bg-brand/5 text-xs font-semibold uppercase tracking-wide text-brand-dark">
                  <tr>
                    <th className="px-5 py-3">Aktivitas</th>
                    <th className="px-5 py-3">Mata Pelajaran</th>
                    <th className="px-5 py-3">Kelas</th>
                    <th className="px-5 py-3">Guru</th>
                    <th className="px-5 py-3">Periode</th>
                    <th className="px-5 py-3">Jadwal</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {visible.map((item) => (
                    <tr key={item.id} className="align-top transition-colors hover:bg-brand/[0.035] motion-reduce:transition-none">
                      <td className="px-5 py-4">
                        <p className="font-medium text-ink">{item.title || "Tanpa judul"}</p>
                        <span className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-medium capitalize ${activityBadgeClass(item.kind)}`}>
                          {item.kind}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-sm text-ink">{item.subject || "-"}</td>
                      <td className="px-5 py-4 text-sm text-ink">{item.className || "-"}</td>
                      <td className="px-5 py-4 text-sm text-ink">{item.teacher || "-"}</td>
                      <td className="whitespace-nowrap px-5 py-4 text-sm text-ink">{item.period}</td>
                      <td className="whitespace-nowrap px-5 py-4 text-sm text-ink">
                        <span className="text-xs text-muted">{item.dateLabel}</span>
                        <span className="mt-1 block">{formatDate(item.date)}</span>
                      </td>
                      <td className="px-5 py-4 text-sm text-ink">
                        {item.statusError ? (
                          <span className="text-xs text-muted">Status tidak tersedia</span>
                        ) : item.status ? (
                          <>
                            <span className="block font-medium">
                              {item.status.submitted}/{item.status.total} selesai · {item.status.graded} dinilai
                            </span>
                          </>
                        ) : (
                          <span className="text-xs text-muted" role="status">Memuat status…</span>
                        )}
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

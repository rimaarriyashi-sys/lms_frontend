"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import StudentDownloadButton from "@/components/siswa/StudentDownloadButton";
import { apiFetch, apiFetchList } from "@/lib/api";
import type { User } from "@/types";
import type { AssignmentItem, MaterialItem, MySubmission, StudentQuiz } from "@/types/types/learning";

interface DashboardData {
  user: User | null;
  materials: MaterialItem[];
  assignments: AssignmentItem[];
  submissions: MySubmission[];
  quizzes: StudentQuiz[];
  errors: string[];
  now: number;
}

const initialData: DashboardData = {
  user: null,
  materials: [],
  assignments: [],
  submissions: [],
  quizzes: [],
  errors: [],
  now: 0,
};

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function formatDate(value?: string, includeTime = false): string {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "-"
    : new Intl.DateTimeFormat("id-ID", {
        dateStyle: "medium",
        ...(includeTime ? { timeStyle: "short" as const } : {}),
      }).format(date);
}

function DashboardLoading() {
  return (
    <div aria-label="Memuat dashboard siswa" aria-busy="true" className="mx-auto max-w-[1440px]">
      <div className="mb-8 space-y-3">
        <div className="motion-safe:animate-pulse h-3 w-36 rounded bg-brand/10" />
        <div className="motion-safe:animate-pulse h-9 w-72 max-w-full rounded bg-brand/10" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="motion-safe:animate-pulse h-28 rounded-xl border border-line bg-white" />
        ))}
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        {Array.from({ length: 2 }, (_, index) => (
          <div key={index} className="motion-safe:animate-pulse h-64 rounded-xl border border-line bg-white" />
        ))}
      </div>
    </div>
  );
}

function StatIcon({ type }: { type: "book" | "assignment" | "quiz" | "submitted" }) {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    strokeWidth: 1.7,
    viewBox: "0 0 24 24",
    "aria-hidden": true as const,
  };

  if (type === "book") return <svg {...common}><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21zM4 5.5v13M8 7h8M8 11h8" /></svg>;
  if (type === "assignment") return <svg {...common}><path d="M8 4h8M9 3h6v3H9zM6 5H4v16h16V5h-2M8 11h8M8 15h5" /></svg>;
  if (type === "quiz") return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M9.6 9a2.5 2.5 0 1 1 4.3 1.7c-1 .9-1.9 1.3-1.9 2.8M12 17.5v.1" /></svg>;
  return <svg {...common}><path d="m5 12 4 4L19 6M4 3h16v18H4z" /></svg>;
}

function StudentDashboard({ data }: { data: DashboardData }) {
  const activeAssignments = data.assignments.filter((assignment) => {
    const deadline = Date.parse(assignment.Deadline);
    return Number.isFinite(deadline) && deadline >= data.now;
  });
  const openQuizzes = data.quizzes.filter((quiz) => quiz.phase === "dibuka");
  const submittedCount = data.submissions.length;
  const stats = [
    { label: "Materi tersedia", value: data.materials.length, icon: "book" as const, href: "/siswa/materials" },
    { label: "Tugas belum lewat", value: activeAssignments.length, icon: "assignment" as const, href: "/siswa/assignments" },
    { label: "Kuis sedang dibuka", value: openQuizzes.length, icon: "quiz" as const, href: "/siswa/quizzes" },
    { label: "Tugas dikumpulkan", value: submittedCount, icon: "submitted" as const, href: "/siswa/assignments" },
  ];
  const latestMaterials = data.materials.slice(0, 4);
  const nearestAssignments = [...activeAssignments]
    .sort((left, right) => Date.parse(left.Deadline) - Date.parse(right.Deadline))
    .slice(0, 4);
  const className = data.user?.Class?.ClassName;
  const majorName = data.user?.Class?.Major?.MajorName;

  return (
    <div className="nx-dashboard mx-auto max-w-[1440px] pb-8">
      <div className="nx-welcome relative mb-8 overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-brand-dark via-brand to-[#805d7e] px-5 py-7 text-white shadow-[0_24px_60px_-32px_rgba(125,88,122,0.5)] sm:px-8 sm:py-9">
        <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-16 size-56 rounded-full bg-brand/10 blur-3xl" />
        <div className="relative">
        <p className="text-sm font-semibold uppercase tracking-[0.12em] text-white/75">Dashboard Siswa</p>
        <h1 className="mt-2 text-3xl font-semibold font-[family-name:var(--font-fraunces)] sm:text-4xl">
          Selamat datang, {data.user?.Name || "Siswa"}
        </h1>
        <p className="mt-2 text-sm text-white/80">
          {className ? `Kelas ${className}${majorName ? ` · Jurusan ${majorName}` : ""}. ` : ""}
          Lanjutkan kegiatan belajar Anda.
        </p>
        </div>
      </div>

      {data.errors.length > 0 && (
        <div role="alert" className="mb-6 rounded-xl border border-red-300 bg-white px-4 py-3 text-sm text-red-700">
          Sebagian data belum dapat dimuat. {data.errors.join(" ")}
        </div>
      )}

      <section aria-label="Ringkasan belajar siswa" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <Link key={stat.label} href={stat.href} className="nx-stat group rounded-2xl border border-line/80 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-brand/35 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transform-none motion-reduce:transition-none">
            <span className="grid size-11 place-items-center rounded-xl bg-gradient-to-br from-brand/15 to-brand/5 text-brand transition-colors group-hover:bg-brand/15">
              <span className="size-5"><StatIcon type={stat.icon} /></span>
            </span>
            <p className="mt-4 text-sm text-muted">{stat.label}</p>
            <p className="mt-1 text-2xl font-semibold">{stat.value}</p>
          </Link>
        ))}
      </section>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <section className="nx-panel rounded-2xl border border-line/80 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold font-[family-name:var(--font-fraunces)]">Tugas terdekat</h2>
              <p className="mt-1 text-sm text-muted">Periksa tenggat dan kirim jawaban sebelum batas waktu.</p>
            </div>
            <Link href="/siswa/assignments" className="shrink-0 text-sm font-semibold text-brand-dark hover:underline focus-visible:outline-2 focus-visible:outline-brand">Lihat semua</Link>
          </div>
          {nearestAssignments.length === 0 ? (
            <p className="rounded-xl border border-line/60 bg-gradient-to-br from-surface to-white px-4 py-5 text-center text-sm text-muted">Tidak ada tugas aktif saat ini.</p>
          ) : (
            <ul className="divide-y divide-line">
              {nearestAssignments.map((assignment) => (
                <li key={assignment.ID} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{assignment.Title}</span>
                    <span className="mt-1 block text-xs text-muted">{assignment.Type === "projek" ? "Projek" : "Tugas"} · Tenggat {formatDate(assignment.Deadline, true)}</span>
                  </span>
                  <Link href="/siswa/assignments" className="shrink-0 rounded-lg bg-brand/10 px-3 py-2 text-xs font-semibold text-brand-dark hover:bg-brand/15 focus-visible:outline-2 focus-visible:outline-brand">Kerjakan</Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="nx-panel rounded-2xl border border-line/80 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold font-[family-name:var(--font-fraunces)]">Materi terbaru</h2>
              <p className="mt-1 text-sm text-muted">Materi belajar dari guru untuk kelas Anda.</p>
            </div>
            <Link href="/siswa/materials" className="shrink-0 text-sm font-semibold text-brand-dark hover:underline focus-visible:outline-2 focus-visible:outline-brand">Lihat semua</Link>
          </div>
          {latestMaterials.length === 0 ? (
            <p className="rounded-xl border border-line/60 bg-gradient-to-br from-surface to-white px-4 py-5 text-center text-sm text-muted">Belum ada materi tersedia.</p>
          ) : (
            <ul className="divide-y divide-line">
              {latestMaterials.map((material) => (
                <li key={material.ID} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{material.Title}</span>
                    <span className="mt-1 block truncate text-xs text-muted">{material.FileName || "Materi belajar"}</span>
                  </span>
                  {material.ContentURL && (
                    <StudentDownloadButton fileUrl={material.ContentURL} fileName={material.FileName} label="Unduh" />
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

      <section className="nx-panel rounded-2xl border border-line/80 bg-white p-5 shadow-sm sm:col-span-2 sm:p-6">
          <h2 className="text-xl font-semibold font-[family-name:var(--font-fraunces)]">Akses cepat</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <Link href="/siswa/materials" className="nx-quick-link rounded-xl border border-line/80 bg-white px-4 py-4 text-sm font-semibold transition-colors hover:border-brand/40 hover:bg-brand/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transition-none">Buka materi belajar</Link>
            <Link href="/siswa/assignments" className="nx-quick-link rounded-xl border border-line/80 bg-white px-4 py-4 text-sm font-semibold transition-colors hover:border-brand/40 hover:bg-brand/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transition-none">Kumpulkan tugas atau projek</Link>
            <Link href="/siswa/quizzes" className="nx-quick-link rounded-xl border border-line/80 bg-white px-4 py-4 text-sm font-semibold transition-colors hover:border-brand/40 hover:bg-brand/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transition-none">Kerjakan kuis atau ujian</Link>
          </div>
        </section>
      </div>
    </div>
  );
}

export default function SiswaPage() {
  const [data, setData] = useState(initialData);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function loadDashboard() {
      const [profileResult, materialsResult, assignmentsResult, submissionsResult, quizzesResult] = await Promise.allSettled([
        apiFetch<{ data: User }>("/api/me"),
        apiFetchList<MaterialItem>("/api/materials"),
        apiFetchList<AssignmentItem>("/api/assignments"),
        apiFetchList<MySubmission>("/api/siswa/my-submissions"),
        apiFetchList<StudentQuiz>("/api/siswa/quizzes"),
      ]);
      const errors: string[] = [];

      if (profileResult.status === "rejected") errors.push(errorMessage(profileResult.reason, "Profil siswa gagal dimuat."));
      if (materialsResult.status === "rejected") errors.push(errorMessage(materialsResult.reason, "Daftar materi gagal dimuat."));
      if (assignmentsResult.status === "rejected") errors.push(errorMessage(assignmentsResult.reason, "Daftar tugas gagal dimuat."));
      if (submissionsResult.status === "rejected") errors.push(errorMessage(submissionsResult.reason, "Status pengumpulan tugas gagal dimuat."));
      if (quizzesResult.status === "rejected") errors.push(errorMessage(quizzesResult.reason, "Daftar kuis gagal dimuat."));

      if (isMounted) {
        setData({
          user: profileResult.status === "fulfilled" ? profileResult.value.data : null,
          materials: materialsResult.status === "fulfilled" ? materialsResult.value : [],
          assignments: assignmentsResult.status === "fulfilled" ? assignmentsResult.value : [],
          submissions: submissionsResult.status === "fulfilled" ? submissionsResult.value : [],
          quizzes: quizzesResult.status === "fulfilled" ? quizzesResult.value : [],
          errors,
          now: Date.now(),
        });
        setIsLoading(false);
      }
    }

    void loadDashboard();
    return () => {
      isMounted = false;
    };
  }, []);

  if (isLoading) {
    return <DashboardLoading />;
  }
  return <StudentDashboard data={data} />;
}

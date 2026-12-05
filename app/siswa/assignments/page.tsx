"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import PageHeader from "@/components/admin/PageHeader";
import { apiFetchList } from "@/lib/api";
import type { AssignmentItem, MySubmission } from "@/types/types/learning";

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "-"
    : new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export default function SiswaAssignmentsPage() {
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [submissions, setSubmissions] = useState<MySubmission[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [pageError, setPageError] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadData() {
      const [assignmentsResult, submissionsResult] = await Promise.allSettled([
        apiFetchList<AssignmentItem>("/api/assignments"),
        apiFetchList<MySubmission>("/api/siswa/my-submissions"),
      ]);
      const errors: string[] = [];
      if (assignmentsResult.status === "rejected") {
        errors.push(assignmentsResult.reason instanceof Error ? assignmentsResult.reason.message : "Daftar tugas gagal dimuat.");
      }
      if (submissionsResult.status === "rejected") {
        errors.push(submissionsResult.reason instanceof Error ? submissionsResult.reason.message : "Status pengumpulan gagal dimuat.");
      }
      if (isMounted) {
        if (assignmentsResult.status === "fulfilled") setAssignments(assignmentsResult.value);
        if (submissionsResult.status === "fulfilled") setSubmissions(submissionsResult.value);
        setPageError(errors.join(" "));
        setIsLoading(false);
      }
    }

    void loadData();
    return () => {
      isMounted = false;
    };
  }, []);

  const submissionByAssignment = new Map(submissions.map((submission) => [submission.assignment_id, submission]));

  return (
    <div className="mx-auto max-w-[1440px] pb-8">
      <div className="mb-7 overflow-hidden rounded-3xl border border-brand/10 bg-gradient-to-br from-white via-white to-brand/10 p-5 shadow-sm sm:p-7">
        <PageHeader
          eyebrow="Kegiatan belajar"
          title="Tugas & projek"
          description="Pilih tugas untuk membaca instruksi, mengunduh lampiran, lalu mengirim hasil pekerjaan."
        />
      </div>

      {pageError && (
        <p role="alert" className="mb-5 rounded-xl border border-red-300 bg-white px-4 py-3 text-sm text-red-700">
          Sebagian data belum dapat dimuat. {pageError}
        </p>
      )}

      {isLoading ? (
        <div aria-label="Memuat tugas" aria-busy="true" className="grid gap-4 xl:grid-cols-2">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="motion-safe:animate-pulse h-56 rounded-xl border border-line bg-white" />
          ))}
        </div>
      ) : assignments.length === 0 ? (
        <div className="rounded-3xl border border-line/80 bg-white px-5 py-14 text-center shadow-sm">
          <h2 className="font-[family-name:var(--font-fraunces)] text-xl font-semibold">Belum ada tugas atau projek</h2>
          <p className="mt-2 text-sm text-muted">Tugas dari guru untuk kelas Anda akan muncul di halaman ini.</p>
        </div>
      ) : (
        <section aria-label="Daftar tugas dan projek" className="grid gap-4 xl:grid-cols-2">
          {assignments.map((assignment) => {
            const submission = submissionByAssignment.get(assignment.ID);
            const label = submission?.score_visible
              ? "Lihat hasil"
              : submission
                ? "Lihat pengumpulan"
                : "Baca instruksi & kerjakan";

            return (
              <article key={assignment.ID} className="flex flex-col rounded-2xl border border-line/80 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-md motion-reduce:transform-none motion-reduce:transition-none sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="inline-flex rounded-full bg-brand/10 px-2.5 py-1 text-xs font-semibold capitalize text-brand-dark">
                      {assignment.Type === "projek" ? "Projek" : "Tugas"}
                    </span>
                    <h2 className="mt-3 text-lg font-semibold">{assignment.Title}</h2>
                  </div>
                  <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${submission ? "bg-brand/10 text-brand-dark" : "bg-surface text-ink/70"}`}>
                    {submission?.score_visible ? "Sudah dinilai" : submission ? "Sudah dikumpulkan" : "Belum dikumpulkan"}
                  </span>
                </div>

                {assignment.Description && (
                  <p className="mt-3 line-clamp-3 whitespace-pre-line text-sm leading-6 text-muted">{assignment.Description}</p>
                )}
                <div className="mt-4 grid gap-3 rounded-xl border border-line/60 bg-gradient-to-br from-surface to-white p-4 text-sm sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-muted">Tenggat</p>
                    <p className="mt-1 font-medium">{formatDate(assignment.Deadline)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted">Nilai maksimal</p>
                    <p className="mt-1 font-medium">{assignment.MaxScore}</p>
                  </div>
                </div>
                <Link
                  href={`/siswa/assignments/${assignment.ID}`}
                  className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transition-none"
                >
                  {label}
                  <svg aria-hidden="true" className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12h14m-6-6 6 6-6 6" />
                  </svg>
                </Link>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}

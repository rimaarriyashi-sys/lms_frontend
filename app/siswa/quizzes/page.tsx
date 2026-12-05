"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import PageHeader from "@/components/admin/PageHeader";
import StudentDownloadButton from "@/components/siswa/StudentDownloadButton";
import { apiFetchList } from "@/lib/api";
import type { StudentQuiz } from "@/types/types/learning";

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "-"
    : new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function getPhaseLabel(phase: StudentQuiz["phase"]): string {
  if (phase === "akan_datang") return "Akan datang";
  if (phase === "ditutup") return "Ditutup";
  return "Sedang dibuka";
}

export default function SiswaQuizzesPage() {
  const [quizzes, setQuizzes] = useState<StudentQuiz[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [pageError, setPageError] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadQuizzes() {
      try {
        const result = await apiFetchList<StudentQuiz>("/api/siswa/quizzes");
        if (isMounted) setQuizzes(result);
      } catch (error) {
        if (isMounted) setPageError(error instanceof Error ? error.message : "Daftar kuis dan ujian gagal dimuat.");
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    void loadQuizzes();
    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <div className="mx-auto max-w-[1440px] pb-8">
      <div className="mb-7 overflow-hidden rounded-3xl border border-brand/10 bg-gradient-to-br from-white via-white to-brand/10 p-5 shadow-sm sm:p-7">
        <PageHeader
          eyebrow="Kegiatan belajar"
          title="Kuis & ujian"
          description="Kerjakan asesmen yang dijadwalkan untuk kelas Anda dan lihat hasil sesuai pengaturan guru."
        />
      </div>

      {pageError && (
        <p role="alert" className="mb-5 rounded-xl border border-red-300 bg-white px-4 py-3 text-sm text-red-700">
          Kuis belum dapat dimuat. {pageError}
        </p>
      )}

      {isLoading ? (
        <div aria-label="Memuat kuis dan ujian" aria-busy="true" className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="motion-safe:animate-pulse h-56 rounded-xl border border-line bg-white" />
          ))}
        </div>
      ) : quizzes.length === 0 ? (
        <div className="rounded-3xl border border-line/80 bg-white px-5 py-14 text-center shadow-sm">
          <h2 className="font-[family-name:var(--font-fraunces)] text-xl font-semibold">Belum ada kuis atau ujian</h2>
          <p className="mt-2 text-sm text-muted">Asesmen dari guru akan muncul di halaman ini.</p>
        </div>
      ) : (
        <section aria-label="Daftar kuis dan ujian" className="grid gap-4 md:grid-cols-2">
          {quizzes.map((quiz) => {
            const actionLabel = quiz.submission_status === "mengerjakan"
              ? "Lanjutkan pengerjaan"
              : quiz.submission_status === "selesai"
                ? quiz.result_visible ? "Lihat hasil" : "Lihat status"
                : quiz.phase === "dibuka"
                  ? "Mulai mengerjakan"
                  : "Lihat instruksi";
            return (
              <article key={quiz.id} className="flex flex-col rounded-2xl border border-line/80 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-md motion-reduce:transform-none motion-reduce:transition-none sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="inline-flex rounded-full bg-brand/10 px-2.5 py-1 text-xs font-semibold capitalize text-brand-dark">
                      {quiz.quiz_type === "ujian" ? "Ujian" : "Kuis"}
                    </span>
                    <h2 className="mt-3 text-lg font-semibold">{quiz.title}</h2>
                    <p className="mt-1 text-sm text-muted">{quiz.subject_name}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-surface px-3 py-1 text-xs font-semibold text-ink/70">
                    {getPhaseLabel(quiz.phase)}
                  </span>
                </div>

                <dl className="mt-4 grid gap-3 rounded-xl border border-line/60 bg-gradient-to-br from-surface to-white p-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-muted">Mulai</dt>
                    <dd className="mt-1 font-medium">{formatDate(quiz.start_time)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Berakhir</dt>
                    <dd className="mt-1 font-medium">{formatDate(quiz.end_time)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Durasi</dt>
                    <dd className="mt-1 font-medium">{quiz.is_timed && quiz.duration_min > 0 ? `${quiz.duration_min} menit` : "Tanpa batas waktu pengerjaan"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Status pengerjaan</dt>
                    <dd className="mt-1 font-medium">
                      {quiz.submission_status === "mengerjakan" ? "Sedang dikerjakan" : quiz.submission_status === "selesai" ? "Sudah dikumpulkan" : "Belum dikerjakan"}
                    </dd>
                  </div>
                </dl>

                {quiz.instructions && (
                  <p className="mt-4 whitespace-pre-line text-sm leading-6 text-muted">{quiz.instructions}</p>
                )}
                {quiz.attachment_url && (
                  <div className="mt-4">
                    <StudentDownloadButton fileUrl={quiz.attachment_url} fileName={quiz.attachment_name} label="Unduh lampiran" />
                  </div>
                )}

                <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-5">
                  <p className="text-xs text-muted">
                    {quiz.submission_status === "selesai"
                      ? quiz.result_visible ? "Hasil dapat dilihat." : "Hasil belum dipublikasikan."
                      : "Ikuti petunjuk guru sebelum mengerjakan."}
                  </p>
                  <Link
                    href={`/siswa/quizzes/${quiz.id}`}
                    className="inline-flex min-h-10 items-center justify-center rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transition-none"
                  >
                    {actionLabel}
                  </Link>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}

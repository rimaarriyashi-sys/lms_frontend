"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import PageHeader from "@/components/admin/PageHeader";
import StudentDownloadButton from "@/components/siswa/StudentDownloadButton";
import { apiFetch, apiFetchList } from "@/lib/api";
import type {
  QuizResultData,
  QuizReviewResponse,
  StudentQuestion,
  StudentQuiz,
  StudentQuizSession,
  StartQuizResponse,
  SubmitQuizResponse,
} from "@/types/types/learning";

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "-"
    : new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function formatRemaining(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

function savedAnswerKey(submissionId: number): string {
  return `siswa_quiz_answers_${submissionId}`;
}

function readSavedAnswers(submissionId: number): Record<string, string> {
  try {
    const raw = window.sessionStorage.getItem(savedAnswerKey(submissionId));
    if (!raw) return {};
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null || Array.isArray(value)) return {};

    const answers: Record<string, string> = {};
    for (const [questionId, answer] of Object.entries(value)) {
      if (typeof answer === "string") answers[questionId] = answer;
    }
    return answers;
  } catch {
    return {};
  }
}

function QuizReview({ review }: { review: QuizReviewResponse }) {
  const optionLabels = [
    ["A", "option_a"],
    ["B", "option_b"],
    ["C", "option_c"],
    ["D", "option_d"],
    ["E", "option_e"],
  ] as const;

  return (
    <section className="mt-6 rounded-2xl border border-line/80 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold font-[family-name:var(--font-fraunces)]">Pembahasan</h2>
          <p className="mt-1 text-sm text-muted">Kunci jawaban hanya ditampilkan jika disediakan dalam hasil dari guru.</p>
        </div>
        <p className="text-sm font-semibold">{review.total_score} / {review.max_score}</p>
      </div>
      <ol className="mt-5 space-y-4">
        {review.data.map((item, index) => (
          <li key={item.question_id} className="rounded-xl border border-line/80 bg-gradient-to-br from-white to-surface/70 p-4 sm:p-5">
            <p className="text-sm font-semibold">{index + 1}. {item.question_text}</p>
            {item.question_type === "pilihan_ganda" && (
              <ul className="mt-3 space-y-1.5 text-sm text-muted">
                {optionLabels.map(([letter, key]) => {
                  const optionText = item[key];
                  if (!optionText) return null;
                  return (
                    <li key={letter} className="flex flex-wrap gap-2">
                      <span className="font-medium">{letter}.</span>
                      <span>{optionText}</span>
                      {item.selected_option === letter && <span className="font-medium text-brand-dark">(jawaban Anda)</span>}
                      {item.correct_option === letter && <span className="font-medium text-brand-dark">(kunci jawaban)</span>}
                    </li>
                  );
                })}
              </ul>
            )}
            {item.question_type === "esai" && (
              <p className="mt-3 whitespace-pre-line text-sm text-muted">
                Jawaban Anda: {item.essay_answer || "Tidak dijawab"}
              </p>
            )}
            <div className="mt-3 flex flex-wrap justify-between gap-2 border-t border-line pt-3 text-sm">
              <span>Skor: {item.score} / {item.max_score}</span>
              {item.teacher_comment && <span className="text-muted">Catatan guru: {item.teacher_comment}</span>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export default function SiswaQuizDetailPage() {
  const params = useParams<{ id: string }>();
  const quizId = Number(params.id);
  const [quiz, setQuiz] = useState<StudentQuiz | null>(null);
  const [session, setSession] = useState<StudentQuizSession | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<QuizResultData | null>(null);
  const [resultHidden, setResultHidden] = useState(false);
  const [review, setReview] = useState<QuizReviewResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isStarting, setIsStarting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [pageError, setPageError] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);

  const loadSession = useCallback(async (id: number, submissionId: number) => {
    const response = await apiFetch<StudentQuizSession>(`/api/siswa/quizzes/${id}/questions`);
    setSession(response);
    setAnswers(readSavedAnswers(submissionId));
  }, []);

  const loadResult = useCallback(async (submissionId: number) => {
    const response = await apiFetch<{ data: QuizResultData }>(`/api/siswa/submissions/${submissionId}/result`);
    setResult(response.data);
    setResultHidden(!response.data.result_visible);
    if (response.data.result_visible) {
      try {
        const reviewResponse = await apiFetch<QuizReviewResponse>(`/api/siswa/submissions/${submissionId}/review`);
        setReview(reviewResponse);
        setReviewError("");
      } catch (error) {
        setReviewError(error instanceof Error ? error.message : "Pembahasan belum dapat dimuat.");
      }
    } else {
      setReview(null);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function loadQuiz() {
      if (!Number.isSafeInteger(quizId) || quizId <= 0) {
        setPageError("ID kuis tidak valid.");
        setIsLoading(false);
        return;
      }

      try {
        const quizzes = await apiFetchList<StudentQuiz>("/api/siswa/quizzes");
        if (!isMounted) return;
        const currentQuiz = quizzes.find((item) => item.id === quizId);
        if (!currentQuiz) {
          setPageError("Kuis atau ujian tidak ditemukan untuk akun Anda.");
          setIsLoading(false);
          return;
        }
        setQuiz(currentQuiz);

        if (currentQuiz.submission_status === "mengerjakan" && currentQuiz.submission_id !== null) {
          await loadSession(quizId, currentQuiz.submission_id);
        } else if (currentQuiz.submission_status === "selesai" && currentQuiz.submission_id !== null) {
          setIsCompleted(true);
          await loadResult(currentQuiz.submission_id);
        }
      } catch (error) {
        if (isMounted) setPageError(error instanceof Error ? error.message : "Kuis gagal dimuat.");
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    void loadQuiz();
    return () => {
      isMounted = false;
    };
  }, [quizId, loadResult, loadSession]);

  useEffect(() => {
    if (!session) return;

    const startedAt = Date.parse(session.started_at);
    const endsAt = Date.parse(session.quiz.end_time);
    const durationEndsAt = session.quiz.is_timed && session.quiz.duration_min > 0
      ? startedAt + session.quiz.duration_min * 60_000
      : Number.POSITIVE_INFINITY;
    const deadline = Math.min(endsAt, durationEndsAt);

    function updateClock() {
      if (!Number.isFinite(deadline)) {
        setRemainingSeconds(null);
        return;
      }
      setRemainingSeconds(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    }

    const timerId = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(timerId);
  }, [session]);

  function handleAnswerChange(questionId: number, answer: string) {
    const updatedAnswers = { ...answers, [String(questionId)]: answer };
    setAnswers(updatedAnswers);
    if (!session) return;

    try {
      window.sessionStorage.setItem(savedAnswerKey(session.submission_id), JSON.stringify(updatedAnswers));
    } catch {
      setPageError("Jawaban sementara tidak dapat disimpan di sesi browser ini. Jangan tutup atau muat ulang halaman sebelum mengumpulkan.");
    }
  }

  async function handleStart() {
    if (!quiz) return;
    setPageError("");
    setIsStarting(true);
    try {
      const response = await apiFetch<StartQuizResponse>(`/api/siswa/quizzes/${quiz.id}/start`, {
        method: "POST",
      });
      await loadSession(quiz.id, response.data.submission_id);
      setQuiz((current) => current
        ? { ...current, submission_id: response.data.submission_id, submission_status: "mengerjakan" }
        : current);
    } catch (error) {
      setPageError(error instanceof Error ? error.message : "Kuis gagal dimulai.");
    } finally {
      setIsStarting(false);
    }
  }

  async function handleSubmit() {
    if (!session || isSubmitting) return;
    setPageError("");
    setIsSubmitting(true);
    const payload = {
      answers: session.data.map((question) => {
        const answer = answers[String(question.id)] ?? "";
        return question.question_type === "pilihan_ganda"
          ? { question_id: question.id, selected_option: answer, essay_answer: "" }
          : { question_id: question.id, selected_option: "", essay_answer: answer };
      }),
    };

    try {
      const response = await apiFetch<SubmitQuizResponse>(`/api/siswa/submissions/${session.submission_id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      window.sessionStorage.removeItem(savedAnswerKey(session.submission_id));
      setSession(null);
      setIsCompleted(true);
      setQuiz((current) => current ? { ...current, submission_status: "selesai" } : current);
      if (!response.result_visible) {
        setResult(null);
        setResultHidden(true);
        setReview(null);
        return;
      }
      await loadResult(session.submission_id);
    } catch (error) {
      setPageError(error instanceof Error ? error.message : "Jawaban gagal dikumpulkan.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const pageTitle = quiz?.title || "Kuis & ujian";
  const options = (question: StudentQuestion) => [
    ["A", question.option_a],
    ["B", question.option_b],
    ["C", question.option_c],
    ["D", question.option_d],
    ["E", question.option_e],
  ].filter((option): option is [string, string] => Boolean(option[1]));

  return (
    <div className="mx-auto max-w-[1100px] pb-8">
      <div className="mb-5">
        <Link href="/siswa/quizzes" className="text-sm font-semibold text-brand-dark hover:underline focus-visible:outline-2 focus-visible:outline-brand">
          Kembali ke Kuis & Ujian
        </Link>
      </div>
      <div className="mb-7 overflow-hidden rounded-3xl border border-brand/10 bg-gradient-to-br from-white via-white to-brand/10 p-5 shadow-sm sm:p-7">
        <PageHeader
          eyebrow={quiz?.quiz_type === "ujian" ? "Ujian" : "Kuis"}
          title={pageTitle}
          description={quiz ? `${quiz.subject_name} · ${formatDate(quiz.start_time)} – ${formatDate(quiz.end_time)}` : "Muat informasi asesmen"}
        />
      </div>

      {pageError && (
        <p role="alert" className="mb-5 rounded-xl border border-red-300 bg-white px-4 py-3 text-sm text-red-700">
          {pageError}
        </p>
      )}

      {isLoading ? (
        <div aria-label="Memuat kuis" aria-busy="true" className="motion-safe:animate-pulse h-64 rounded-xl border border-line bg-white" />
      ) : quiz && (
        <>
          {(quiz.instructions || quiz.attachment_url) && (
            <section className="mb-5 rounded-2xl border border-line/80 bg-white p-5 shadow-sm sm:p-6">
              <h2 className="text-lg font-semibold">Petunjuk dan lampiran</h2>
              {quiz.instructions && <p className="mt-3 whitespace-pre-line text-sm leading-6 text-muted">{quiz.instructions}</p>}
              {quiz.attachment_url && (
                <div className="mt-4">
                  <StudentDownloadButton fileUrl={quiz.attachment_url} fileName={quiz.attachment_name} label="Unduh lampiran" />
                </div>
              )}
            </section>
          )}

          {!isCompleted && !session && (
            <section className="rounded-2xl border border-line/80 bg-white p-5 shadow-sm sm:p-6">
              <h2 className="text-lg font-semibold">Siap mengerjakan?</h2>
              <p className="mt-2 text-sm leading-6 text-muted">
                {quiz.phase === "akan_datang"
                  ? `Kuis ini dapat dimulai ${formatDate(quiz.start_time)}.`
                  : quiz.phase === "ditutup"
                    ? "Waktu pengerjaan kuis ini sudah berakhir."
                    : `Waktu berakhir ${formatDate(quiz.end_time)}.${quiz.is_timed && quiz.duration_min > 0 ? ` Durasi pengerjaan ${quiz.duration_min} menit.` : ""}`}
              </p>
              <button
                type="button"
                onClick={() => void handleStart()}
                disabled={quiz.phase !== "dibuka" || isStarting}
                className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
              >
                {isStarting ? "Memulai..." : "Mulai mengerjakan"}
              </button>
            </section>
          )}

          {session && (
            <section className="rounded-2xl border border-line/80 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                <div>
                  <h2 className="text-lg font-semibold">Pengerjaan berlangsung</h2>
                  <p className="mt-1 text-sm text-muted">{session.data.length} soal</p>
                </div>
                {remainingSeconds !== null && (
                  <p role="timer" aria-label="Sisa waktu" className={`rounded-lg px-3 py-2 text-sm font-semibold ${remainingSeconds === 0 ? "bg-surface text-muted" : "bg-brand/10 text-brand-dark"}`}>
                    {remainingSeconds === 0 ? "Waktu selesai — segera kumpulkan" : `Sisa waktu ${formatRemaining(remainingSeconds)}`}
                  </p>
                )}
              </div>

              {session.data.length === 0 ? (
                <p className="rounded-lg bg-surface px-4 py-5 text-sm text-muted">Belum ada soal yang tersedia. Hubungi guru sebelum mengumpulkan.</p>
              ) : (
                <ol className="space-y-5">
                  {session.data.map((question, index) => (
                    <li key={question.id} className="rounded-xl border border-line/80 bg-gradient-to-br from-white to-surface/70 p-4 sm:p-5">
                      <div className="flex items-start justify-between gap-4">
                        <h3 className="text-sm font-semibold leading-6">{index + 1}. {question.question_text}</h3>
                        <span className="shrink-0 text-xs text-muted">{question.score} poin</span>
                      </div>
                      {question.question_type === "pilihan_ganda" ? (
                        <fieldset className="mt-4 space-y-2">
                          <legend className="sr-only">Pilih jawaban untuk soal {index + 1}</legend>
                          {options(question).map(([letter, optionText]) => (
                            <label key={letter} className="flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border border-line/80 bg-white px-3 py-3 text-sm transition-colors hover:border-brand/30 has-[:checked]:border-brand has-[:checked]:bg-brand/10 motion-reduce:transition-none">
                              <input
                                type="radio"
                                name={`question-${question.id}`}
                                value={letter}
                                checked={answers[String(question.id)] === letter}
                                onChange={() => handleAnswerChange(question.id, letter)}
                                className="mt-0.5 accent-[var(--color-brand)]"
                              />
                              <span><span className="mr-2 font-semibold">{letter}.</span>{optionText}</span>
                            </label>
                          ))}
                        </fieldset>
                      ) : (
                        <label className="mt-4 block text-sm font-medium">
                          Jawaban esai
                          <textarea
                            value={answers[String(question.id)] ?? ""}
                            onChange={(event) => handleAnswerChange(question.id, event.target.value)}
                            rows={5}
                            maxLength={10000}
                            className="mt-2 block w-full rounded-xl border border-line/80 bg-white px-3 py-2.5 text-sm font-normal outline-none focus:border-brand focus:ring-4 focus:ring-brand/10"
                          />
                        </label>
                      )}
                    </li>
                  ))}
                </ol>
              )}

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
                <p className="text-xs text-muted">Pastikan jawaban sudah diperiksa. Setelah dikumpulkan, pengerjaan tidak dapat diubah.</p>
                <button
                  type="button"
                  onClick={() => void handleSubmit()}
                  disabled={isSubmitting || session.data.length === 0}
                  className="inline-flex min-h-11 items-center justify-center rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
                >
                  {isSubmitting ? "Mengumpulkan..." : "Kumpulkan jawaban"}
                </button>
              </div>
            </section>
          )}

          {isCompleted && (
            <section className="rounded-2xl border border-line/80 bg-white p-5 shadow-sm sm:p-6">
              <h2 className="text-lg font-semibold">Pengerjaan selesai</h2>
              {result?.result_visible ? (
                <>
                  <p className="mt-2 text-sm text-muted">
                    Nilai: <span className="font-semibold text-ink">{result.total_score ?? 0} / {result.max_score ?? 0}</span>
                    {result.is_final === false && <span> · Menunggu penilaian esai dari guru</span>}
                  </p>
                  {result.submitted_at && <p className="mt-1 text-xs text-muted">Dikumpulkan {formatDate(result.submitted_at)}</p>}
                  {reviewError && <p role="alert" className="mt-4 text-sm text-red-700">Pembahasan belum dapat dimuat. {reviewError}</p>}
                </>
              ) : resultHidden ? (
                <p className="mt-2 text-sm leading-6 text-muted">
                  Jawaban Anda sudah dikumpulkan. Hasil belum tersedia atau belum dipublikasikan oleh guru.
                </p>
              ) : (
                <p className="mt-2 text-sm leading-6 text-muted">
                  Jawaban Anda sudah dikumpulkan. Status hasil belum dapat dimuat.
                </p>
              )}
            </section>
          )}

          {result?.result_visible && review && <QuizReview review={review} />}
          {result?.answer_key_visible && !review && !reviewError && (
            <p className="mt-4 text-sm text-muted">Kunci jawaban tersedia setelah pembahasan dimuat.</p>
          )}
        </>
      )}
    </div>
  );
}

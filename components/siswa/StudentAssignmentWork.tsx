"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import StudentDownloadButton from "@/components/siswa/StudentDownloadButton";
import { apiFetch, apiFetchList, uploadFile } from "@/lib/api";
import type { AssignmentItem, MySubmission } from "@/types/types/learning";

const allowedExtensions = new Set([
  ".pdf", ".doc", ".docx", ".ppt", ".pptx", ".xls", ".xlsx",
  ".txt", ".zip", ".rar", ".png", ".jpg", ".jpeg",
]);
const acceptFileTypes = ".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.zip,.rar,.png,.jpg,.jpeg";
const maxFileSize = 10 * 1024 * 1024;

function formatDate(value: string, includeTime = false): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "-"
    : new Intl.DateTimeFormat("id-ID", {
        dateStyle: "medium",
        ...(includeTime ? { timeStyle: "short" as const } : {}),
      }).format(date);
}

function validateFile(file: File): string | null {
  const dotIndex = file.name.lastIndexOf(".");
  const extension = dotIndex >= 0 ? file.name.slice(dotIndex).toLocaleLowerCase("en-US") : "";
  if (!allowedExtensions.has(extension)) {
    return "Format file harus PDF, DOC/DOCX, PPT/PPTX, XLS/XLSX, TXT, ZIP/RAR, PNG, JPG, atau JPEG.";
  }
  if (file.size > maxFileSize) {
    return "Ukuran file maksimal 10 MB.";
  }
  return null;
}

export default function StudentAssignmentWork({
  assignment,
  initialSubmission,
}: {
  assignment: AssignmentItem;
  initialSubmission?: MySubmission;
}) {
  const [submission, setSubmission] = useState(initialSubmission);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isExpired, setIsExpired] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const deadline = Date.parse(assignment.Deadline);
  const hasVisibleGrade = submission?.score_visible === true;

  useEffect(() => {
    if (!Number.isFinite(deadline)) return;
    const timerId = window.setTimeout(
      () => setIsExpired(deadline < Date.now()),
      Math.max(0, deadline - Date.now()),
    );
    return () => window.clearTimeout(timerId);
  }, [deadline]);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    setFormError("");
    setSuccessMessage("");
    const file = event.target.files?.[0] ?? null;
    if (file) {
      const error = validateFile(file);
      if (error) {
        event.target.value = "";
        setSelectedFile(null);
        setFormError(error);
        return;
      }
    }
    setSelectedFile(file);
  }

  async function handleSubmit() {
    setFormError("");
    setSuccessMessage("");
    if (!selectedFile) {
      setFormError("Pilih file tugas yang akan dikumpulkan.");
      return;
    }
    const validationError = validateFile(selectedFile);
    if (validationError) {
      setFormError(validationError);
      return;
    }
    if (isExpired || (Number.isFinite(deadline) && deadline < Date.now())) {
      setIsExpired(true);
      setFormError("Batas waktu pengumpulan sudah lewat.");
      return;
    }

    setIsSubmitting(true);
    try {
      const uploaded = await uploadFile(selectedFile);
      const response = await apiFetch<{ message: string }>("/api/siswa/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assignment_id: assignment.ID,
          file_url: uploaded.file_url,
          file_name: uploaded.file_name,
          note,
        }),
      });
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setNote("");
      setSuccessMessage(response.message || "Tugas berhasil dikumpulkan.");
      try {
        const submissions = await apiFetchList<MySubmission>("/api/siswa/my-submissions");
        setSubmission(submissions.find((item) => item.assignment_id === assignment.ID));
      } catch (error) {
        setFormError(
          error instanceof Error
            ? `Tugas berhasil dikumpulkan, tetapi status terbaru gagal dimuat: ${error.message}`
            : "Tugas berhasil dikumpulkan, tetapi status terbaru gagal dimuat.",
        );
      }
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Tugas gagal dikumpulkan.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <article className="rounded-2xl border border-line/80 bg-white p-5 shadow-[0_18px_48px_-36px_rgba(17,17,17,0.5)] sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="inline-flex rounded-full bg-brand/10 px-2.5 py-1 text-xs font-semibold capitalize text-brand-dark">
            {assignment.Type === "projek" ? "Projek" : "Tugas"}
          </span>
          <h2 className="mt-3 text-lg font-semibold">Instruksi pengerjaan</h2>
        </div>
        <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${isExpired ? "bg-surface text-muted" : "bg-brand/10 text-brand-dark"}`}>
          {isExpired ? "Tenggat lewat" : "Masih dibuka"}
        </span>
      </div>

      {assignment.Description ? (
        <p className="mt-3 whitespace-pre-line text-sm leading-6 text-muted">{assignment.Description}</p>
      ) : (
        <p className="mt-3 text-sm text-muted">Tidak ada instruksi tambahan dari guru.</p>
      )}
      <dl className="mt-5 grid gap-3 rounded-xl border border-line/70 bg-surface/75 p-4 text-sm sm:grid-cols-2 sm:p-5">
        <div>
          <dt className="text-xs text-muted">Tenggat pengumpulan</dt>
          <dd className="mt-1 font-medium">{formatDate(assignment.Deadline, true)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Nilai maksimal</dt>
          <dd className="mt-1 font-medium">{assignment.MaxScore}</dd>
        </div>
      </dl>

      {(assignment.AttachmentURL || assignment.AttachmentName) && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line/80 bg-white px-4 py-3">
          <span className="text-sm font-medium">{assignment.AttachmentName || "Lampiran soal"}</span>
          {assignment.AttachmentURL ? (
            <StudentDownloadButton fileUrl={assignment.AttachmentURL} fileName={assignment.AttachmentName} label="Unduh lampiran" />
          ) : (
            <span className="text-xs text-muted">File lampiran belum tersedia</span>
          )}
        </div>
      )}

      {submission ? (
        <div className="mt-5 rounded-xl border border-brand/20 bg-brand/5 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">
                {submission.score_visible ? "Pengumpulan sudah dinilai" : "Pengumpulan sudah diterima"}
                {submission.is_late ? " · Terlambat" : ""}
              </p>
              <p className="mt-1 text-xs text-muted">Dikirim {formatDate(submission.submitted_at, true)}</p>
            </div>
            <StudentDownloadButton fileUrl={submission.file_url} fileName={submission.file_name} label="Unduh jawaban saya" />
          </div>
          {submission.note && <p className="mt-3 text-sm text-muted">Catatan Anda: {submission.note}</p>}
          {submission.score_visible && submission.score !== null && (
            <div className="mt-3 border-t border-brand/15 pt-3 text-sm">
              <p className="font-semibold">Nilai: {submission.score} / {submission.max_score}</p>
              {submission.feedback && <p className="mt-1 text-muted">Umpan balik: {submission.feedback}</p>}
            </div>
          )}
        </div>
      ) : (
        <p className="mt-5 rounded-lg bg-surface px-4 py-3 text-sm text-muted">Anda belum mengumpulkan jawaban.</p>
      )}

      {!hasVisibleGrade && (
        <section aria-label="Form pengumpulan jawaban" className="mt-5 rounded-2xl border border-line/80 bg-surface/50 p-4 sm:p-6">
          <h3 className="text-base font-semibold">{submission ? "Kirim ulang jawaban" : "Kumpulkan jawaban"}</h3>
          <p className="mt-1 text-sm leading-6 text-muted">
            Unggah file hasil tugas atau projek Anda. Pastikan file yang dipilih sudah benar sebelum dikirim.
          </p>
          <label className="mt-4 block text-sm font-medium">
            File jawaban
            <input
              ref={fileInputRef}
              type="file"
              accept={acceptFileTypes}
              onChange={handleFileChange}
              disabled={isExpired || isSubmitting}
              className="mt-2 block w-full rounded-xl border border-line bg-white p-2.5 text-sm shadow-sm file:mr-3 file:rounded-lg file:border-0 file:bg-brand/10 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-brand-dark focus-visible:outline-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60"
            />
          </label>
          <p className="mt-2 text-xs text-muted">Maksimal 10 MB. Format yang diterima: PDF, DOC/DOCX, PPT/PPTX, XLS/XLSX, TXT, ZIP/RAR, PNG, JPG, JPEG.</p>
          {selectedFile && <p className="mt-2 text-xs text-muted">File dipilih: {selectedFile.name}</p>}
          <label className="mt-4 block text-sm font-medium">
            Catatan untuk guru (opsional)
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={3}
              maxLength={1000}
              disabled={isExpired || isSubmitting}
              className="mt-2 block w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm shadow-sm outline-none transition-colors focus:border-brand focus:ring-4 focus:ring-brand/10 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
            />
          </label>
          <button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={isExpired || isSubmitting || hasVisibleGrade}
            className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
          >
            {isSubmitting ? "Mengunggah dan mengumpulkan..." : submission ? "Kirim ulang tugas" : "Kumpulkan tugas"}
          </button>
          {isExpired && <p className="mt-2 text-sm text-muted">Tenggat telah lewat; pengumpulan baru atau penggantian file tidak tersedia.</p>}
          {formError && <p role="alert" className="mt-3 text-sm text-red-700">{formError}</p>}
          {successMessage && <p role="status" className="mt-3 text-sm font-medium text-brand-dark">{successMessage}</p>}
        </section>
      )}
    </article>
  );
}

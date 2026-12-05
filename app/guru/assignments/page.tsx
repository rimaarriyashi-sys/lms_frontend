"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import ConfirmDialog from "@/components/admin/ConfirmDialog";
import EmptyState from "@/components/admin/EmptyState";
import Modal from "@/components/admin/Modal";
import PageHeader from "@/components/admin/PageHeader";
import Pagination from "@/components/admin/Pagination";
import SearchInput from "@/components/admin/SearchInput";
import TableSkeleton from "@/components/admin/TableSkeleton";
import { apiFetch, apiFetchList, uploadFile } from "@/lib/api";
import type { AssignmentItem, TeachingItem } from "@/types/types/learning";

interface TeachingOption {
  key: string;
  subjectId: number;
  classId: number;
  subjectName: string;
  className: string;
  label: string;
}

interface AssignmentForm {
  teachingKey: string;
  title: string;
  type: "tugas" | "projek";
  assessmentCategory: "" | "tugas" | "ujian";
  semester: "" | "Ganjil" | "Genap";
  academicYear: string;
  description: string;
  deadline: string;
  maxScore: string;
}

const pageSize = 10;
const allowedAttachmentExtensions = [
  ".pdf",
  ".doc",
  ".docx",
  ".ppt",
  ".pptx",
  ".xls",
  ".xlsx",
  ".txt",
  ".zip",
  ".rar",
  ".png",
  ".jpg",
  ".jpeg",
];
const attachmentAccept = allowedAttachmentExtensions.join(",");
const maxAttachmentSize = 10 * 1024 * 1024;
const emptyForm: AssignmentForm = {
  teachingKey: "",
  title: "",
  type: "tugas",
  assessmentCategory: "",
  semester: "",
  academicYear: "",
  description: "",
  deadline: "",
  maxScore: "100",
};

function validateAttachmentFile(file: File): string | null {
  const extension = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
  if (!allowedAttachmentExtensions.includes(extension)) {
    return "Format lampiran harus PDF, DOC/DOCX, PPT/PPTX, XLS/XLSX, TXT, ZIP/RAR, PNG, JPG, atau JPEG.";
  }
  if (file.size > maxAttachmentSize) {
    return "Ukuran lampiran maksimal 10 MB.";
  }
  return null;
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "-"
    : new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function toLocalDateTime(value?: string): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 16);
}

function AssignmentIcon({ className = "size-6" }: { className?: string }) {
  return (
    <svg aria-hidden="true" className={className} fill="none" viewBox="0 0 24 24">
      <path d="M8 4h8M9 3h6v3H9zM6 5H4v16h16V5h-2M8 11h8M8 15h5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
    </svg>
  );
}

function EditIcon() {
  return (
    <svg aria-hidden="true" className="size-[18px]" fill="none" viewBox="0 0 24 24">
      <path d="m14 5 5 5M4 20l4.5-1 10.8-10.8a2.1 2.1 0 0 0-3-3L5.5 16z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
    </svg>
  );
}

function DeleteIcon() {
  return (
    <svg aria-hidden="true" className="size-[18px]" fill="none" viewBox="0 0 24 24">
      <path d="M4 7h16M10 11v6M14 11v6M5.5 7l1 14h11l1-14M9 7V4h6v3" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
    </svg>
  );
}

export default function GuruAssignmentsPage() {
  const [teaching, setTeaching] = useState<TeachingItem[]>([]);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [classFilter, setClassFilter] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [loadedAt, setLoadedAt] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState<AssignmentItem | null>(null);
  const [form, setForm] = useState<AssignmentForm>(emptyForm);
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [attachmentRemoved, setAttachmentRemoved] = useState(false);
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [deletingAssignment, setDeletingAssignment] = useState<AssignmentItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const attachmentInputRef = useRef<HTMLInputElement>(null);

  async function loadData(showLoading: boolean) {
    if (showLoading) setIsLoading(true);
    setPageError("");
    const [teachingResult, assignmentsResult] = await Promise.allSettled([
      apiFetchList<TeachingItem>("/api/guru/teaching"),
      apiFetchList<AssignmentItem>("/api/assignments"),
    ]);

    const errors: string[] = [];
    if (teachingResult.status === "fulfilled") setTeaching(teachingResult.value);
    else errors.push(getErrorMessage(teachingResult.reason, "Daftar kelas dan mata pelajaran gagal dimuat."));
    if (assignmentsResult.status === "fulfilled") {
      setAssignments(assignmentsResult.value);
      setLoadedAt(Date.now());
    } else {
      errors.push(getErrorMessage(assignmentsResult.reason, "Daftar tugas gagal dimuat."));
    }
    setPageError(errors.join(" "));
    setIsLoading(false);
  }

  useEffect(() => {
    void Promise.resolve().then(() => loadData(true));
  }, []);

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

  const availableClasses = useMemo(() => {
    const classes = new Map<number, string>();
    for (const option of teachingOptions) classes.set(option.classId, option.className);
    return [...classes.entries()].sort((left, right) => left[1].localeCompare(right[1], "id"));
  }, [teachingOptions]);

  const availableSubjects = useMemo(() => {
    const subjects = new Map<number, string>();
    for (const option of teachingOptions) subjects.set(option.subjectId, option.subjectName);
    return [...subjects.entries()].sort((left, right) => left[1].localeCompare(right[1], "id"));
  }, [teachingOptions]);

  const filteredAssignments = assignments.filter((assignment) =>
    (!classFilter || String(assignment.ClassID ?? "") === classFilter) &&
    (!subjectFilter || String(assignment.SubjectID) === subjectFilter) &&
    assignment.Title.toLocaleLowerCase("id").includes(searchTerm.trim().toLocaleLowerCase("id")),
  );
  const pageCount = Math.max(1, Math.ceil(filteredAssignments.length / pageSize));
  const safePage = Math.min(currentPage, pageCount);
  const visibleAssignments = filteredAssignments.slice((safePage - 1) * pageSize, safePage * pageSize);

  function openCreateModal() {
    setEditingAssignment(null);
    setForm(emptyForm);
    setAttachmentFile(null);
    setAttachmentRemoved(false);
    setFormError("");
    setIsModalOpen(true);
  }

  function openEditModal(assignment: AssignmentItem) {
    setEditingAssignment(assignment);
    setForm({
      teachingKey: assignment.ClassID == null ? "" : `${assignment.SubjectID}:${assignment.ClassID}`,
      title: assignment.Title,
      type: assignment.Type === "projek" ? "projek" : "tugas",
      assessmentCategory: assignment.AssessmentCategory === "tugas" || assignment.AssessmentCategory === "ujian"
        ? assignment.AssessmentCategory
        : "",
      semester: assignment.Semester === "Ganjil" || assignment.Semester === "Genap" ? assignment.Semester : "",
      academicYear: assignment.AcademicYear ?? "",
      description: assignment.Description ?? "",
      deadline: toLocalDateTime(assignment.Deadline),
      maxScore: String(assignment.MaxScore),
    });
    setAttachmentFile(null);
    setAttachmentRemoved(false);
    setFormError("");
    setIsModalOpen(true);
  }

  function chooseAttachment() {
    if (!attachmentInputRef.current || isSaving) return;
    attachmentInputRef.current.value = "";
    attachmentInputRef.current.click();
  }

  function handleAttachmentSelection(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;

    const validationError = validateAttachmentFile(file);
    if (validationError) {
      event.currentTarget.value = "";
      setFormError(validationError);
      return;
    }

    setAttachmentFile(file);
    setAttachmentRemoved(false);
    setFormError("");
  }

  function removeAttachment() {
    setAttachmentFile(null);
    setAttachmentRemoved(true);
    setFormError("");
    if (attachmentInputRef.current) attachmentInputRef.current.value = "";
  }

  async function refreshAssignments() {
    await loadData(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    const option = teachingOptions.find((item) => item.key === form.teachingKey);
    if (!option) {
      setFormError("Pilih mata pelajaran dan kelas.");
      return;
    }
    const title = form.title.trim();
    if (!title) {
      setFormError("Judul tugas wajib diisi.");
      return;
    }
    if (!form.assessmentCategory) {
      setFormError("Pilih kategori penilaian Tugas atau Ujian.");
      return;
    }
    if (!form.semester || !/^\d{4}\/\d{4}$/.test(form.academicYear.trim())) {
      setFormError("Pilih semester dan isi tahun ajaran dengan format YYYY/YYYY.");
      return;
    }
    if (!form.deadline || Number.isNaN(new Date(form.deadline).getTime())) {
      setFormError("Tenggat waktu wajib diisi dengan tanggal yang valid.");
      return;
    }
    const maxScore = Number(form.maxScore);
    if (!Number.isFinite(maxScore) || maxScore <= 0) {
      setFormError("Nilai maksimal harus lebih besar dari 0.");
      return;
    }
    if (attachmentFile) {
      const attachmentError = validateAttachmentFile(attachmentFile);
      if (attachmentError) {
        setFormError(attachmentError);
        return;
      }
    }

    setIsSaving(true);
    try {
      let attachmentUrl = editingAssignment?.AttachmentURL ?? "";
      let attachmentName = editingAssignment?.AttachmentURL
        ? editingAssignment.AttachmentName ?? ""
        : "";
      if (attachmentRemoved) {
        attachmentUrl = "";
        attachmentName = "";
      } else if (attachmentFile) {
        const uploadedFile = await uploadFile(attachmentFile);
        attachmentUrl = uploadedFile.file_url;
        attachmentName = uploadedFile.file_name;
      }

      const body = {
        subject_id: option.subjectId,
        class_id: option.classId,
        title,
        description: form.description.trim(),
        type: form.type,
        assessment_category: form.assessmentCategory,
        semester: form.semester,
        academic_year: form.academicYear.trim(),
        deadline: new Date(form.deadline).toISOString(),
        max_score: maxScore,
        attachment_url: attachmentUrl,
        attachment_name: attachmentName,
      };
      if (editingAssignment) {
        await apiFetch(`/api/guru/assignments/${editingAssignment.ID}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      } else {
        await apiFetch("/api/guru/assignments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      }
      setIsModalOpen(false);
      setEditingAssignment(null);
      await refreshAssignments();
    } catch (error) {
      setFormError(getErrorMessage(error, "Tugas gagal disimpan."));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (!deletingAssignment) return;
    setIsDeleting(true);
    setPageError("");
    try {
      await apiFetch(`/api/guru/assignments/${deletingAssignment.ID}`, { method: "DELETE" });
      setDeletingAssignment(null);
      await refreshAssignments();
    } catch (error) {
      setPageError(getErrorMessage(error, "Tugas gagal dihapus."));
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="relative mx-auto max-w-[1440px]">
      <PageHeader
        actions={(
          <button
            className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-xl bg-brand px-4 text-sm font-semibold text-white shadow-sm shadow-brand/20 transition-all hover:-translate-y-0.5 hover:bg-brand-dark hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transform-none motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:self-auto"
            onClick={openCreateModal}
            type="button"
          >
            <span className="flex size-[18px] shrink-0 items-center justify-center">
              <AssignmentIcon className="size-[18px]" />
            </span>
            Buat Tugas/Projek
          </button>
        )}
        description="Kelola tugas dan projek untuk kelas yang Anda ampu."
        eyebrow="Area guru"
        title="Tugas & Projek"
      />

      {pageError && (
        <p className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{pageError}</p>
      )}

      <section className="mb-5 flex flex-col gap-3 rounded-2xl border border-line/80 bg-white p-5 shadow-sm shadow-brand/5 sm:p-6 sm:flex-row sm:flex-wrap sm:items-center">
        <label className="block w-full sm:w-auto">
          <span className="sr-only">Filter kelas</span>
          <select
            className="h-11 w-full min-w-44 rounded-xl border border-line/80 bg-surface/50 px-3 text-sm text-ink outline-none transition-colors focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10 motion-reduce:transition-none"
            onChange={(event) => {
              setClassFilter(event.target.value);
              setCurrentPage(1);
            }}
            value={classFilter}
          >
            <option value="">Semua kelas</option>
            {availableClasses.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <label className="block w-full sm:w-auto">
          <span className="sr-only">Filter mata pelajaran</span>
          <select
            className="h-11 w-full min-w-48 rounded-xl border border-line/80 bg-surface/50 px-3 text-sm text-ink outline-none transition-colors focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10 motion-reduce:transition-none"
            onChange={(event) => {
              setSubjectFilter(event.target.value);
              setCurrentPage(1);
            }}
            value={subjectFilter}
          >
            <option value="">Semua mata pelajaran</option>
            {availableSubjects.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <SearchInput
          label="Cari judul tugas"
          onChange={(value) => {
            setSearchTerm(value);
            setCurrentPage(1);
          }}
          placeholder="Cari judul tugas..."
          value={searchTerm}
        />
      </section>

      <section className="overflow-hidden rounded-2xl border border-line/80 bg-white shadow-sm shadow-brand/5">
        {isLoading ? (
          <div className="p-5"><TableSkeleton columns={7} rows={8} /></div>
        ) : filteredAssignments.length === 0 ? (
          <EmptyState
            description={assignments.length === 0 ? "Buat tugas atau projek untuk kelas yang Anda ampu." : "Ubah filter atau kata pencarian untuk melihat tugas lainnya."}
            icon={<AssignmentIcon />}
            title={assignments.length === 0 ? "Belum ada tugas atau projek" : "Tidak ada tugas ditemukan"}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1160px] border-collapse text-left">
                <thead className="bg-brand/[0.06]">
                  <tr className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
                    <th className="px-5 py-3.5">Judul</th>
                    <th className="px-5 py-3.5">Mapel</th>
                    <th className="px-5 py-3.5">Kelas</th>
                    <th className="px-5 py-3.5">Tenggat</th>
                    <th className="px-5 py-3.5">Nilai Maks</th>
                    <th className="px-5 py-3.5">Status Nilai</th>
                    <th className="px-5 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {visibleAssignments.map((assignment) => {
                    const match = teachingOptions.find((option) =>
                      option.subjectId === assignment.SubjectID &&
                      assignment.ClassID != null &&
                      option.classId === assignment.ClassID,
                    );
                    const subjectName = teachingOptions.find((option) => option.subjectId === assignment.SubjectID)?.subjectName ?? "-";
                    const isOverdue = loadedAt > 0 && Date.parse(assignment.Deadline) < loadedAt;

                    return (
                      <tr className="transition-colors hover:bg-brand/[0.04]" key={assignment.ID}>
                        <td className="max-w-64 px-5 py-4">
                          <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-ink">
                            <span className="truncate">{assignment.Title}</span>
                            {assignment.AttachmentURL && (
                              <span aria-label="Memiliki lampiran" className="shrink-0 text-brand-dark" role="img" title="Memiliki lampiran">
                                <svg aria-hidden="true" className="size-4" fill="none" viewBox="0 0 24 24">
                                  <path d="m8 12.5 6.1-6.1a3 3 0 0 1 4.2 4.2l-8.5 8.5a5 5 0 0 1-7.1-7.1l8.5-8.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
                                </svg>
                              </span>
                            )}
                          </p>
                          <span className={`mt-1 inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${assignment.Type === "projek" ? "bg-brand/10 text-brand-dark" : "bg-surface text-muted"}`}>
                            {assignment.Type === "projek" ? "Projek" : "Tugas"}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-sm text-ink">{subjectName}</td>
                        <td className="px-5 py-4 text-sm text-ink">{assignment.ClassID == null ? "Belum ada kelas" : match?.className ?? "-"}</td>
                        <td className={`whitespace-nowrap px-5 py-4 text-sm ${isOverdue ? "text-red-600" : "text-ink"}`}>{formatDate(assignment.Deadline)}</td>
                        <td className="px-5 py-4 text-sm text-ink">{assignment.MaxScore}</td>
                        <td className="px-5 py-4">
                          {assignment.GradesPublished ? (
                            <span className="inline-flex rounded-full bg-brand/10 px-2.5 py-1 text-xs font-semibold text-brand-dark">Dipublikasikan</span>
                          ) : (
                            <span className="inline-flex rounded-full bg-surface px-2.5 py-1 text-xs font-semibold text-muted">Disembunyikan</span>
                          )}
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center justify-end gap-2">
                            <Link
                              className="inline-flex min-h-9 items-center rounded-lg px-2.5 text-xs font-semibold text-brand-dark transition-colors hover:bg-brand/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                              href={`/guru/assignments/${assignment.ID}`}
                            >
                              Lihat Pengumpulan
                            </Link>
                            <button
                              aria-label={`Edit tugas ${assignment.Title}`}
                              className="grid size-9 place-items-center rounded-lg border border-line text-brand-dark transition-colors hover:border-brand/40 hover:bg-brand/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                              onClick={() => openEditModal(assignment)}
                              type="button"
                            >
                              <EditIcon />
                            </button>
                            <button
                              aria-label={`Hapus tugas ${assignment.Title}`}
                              className="grid size-9 place-items-center rounded-lg border border-red-200 text-red-600 transition-colors hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
                              onClick={() => setDeletingAssignment(assignment)}
                              type="button"
                            >
                              <DeleteIcon />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination page={safePage} pageSize={pageSize} total={filteredAssignments.length} onPageChange={setCurrentPage} />
          </>
        )}
      </section>

      {isModalOpen && (
        <Modal
          title={editingAssignment ? "Edit Tugas atau Projek" : "Buat Tugas atau Projek"}
          onClose={() => {
            if (!isSaving) setIsModalOpen(false);
          }}
          maxWidth="max-w-2xl"
        >
          <form className="mt-6 max-h-[calc(100dvh-12rem)] space-y-4 overflow-y-auto overscroll-contain pr-1" onSubmit={(event) => void handleSubmit(event)}>
            {formError && <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{formError}</p>}
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-ink">Mapel — Kelas <span className="text-red-600">*</span></span>
              <select
                className="h-11 w-full rounded-xl border border-line/80 bg-surface/50 px-3 text-sm text-ink outline-none transition-colors focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10 motion-reduce:transition-none"
                disabled={isSaving}
                onChange={(event) => setForm((current) => ({ ...current, teachingKey: event.target.value }))}
                required
                value={form.teachingKey}
              >
                <option value="">Pilih mapel dan kelas</option>
                {teachingOptions.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-ink">Judul <span className="text-red-600">*</span></span>
              <input
                className="h-11 w-full rounded-xl border border-line/80 bg-surface/50 px-3 text-sm text-ink outline-none transition-colors focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10 motion-reduce:transition-none"
                disabled={isSaving}
                onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
                required
                value={form.title}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-ink">Jenis</span>
              <select
                className="h-11 w-full rounded-xl border border-line/80 bg-surface/50 px-3 text-sm text-ink outline-none transition-colors focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10 motion-reduce:transition-none"
                disabled={isSaving}
                onChange={(event) => setForm((current) => ({ ...current, type: event.target.value as AssignmentForm["type"] }))}
                value={form.type}
              >
                <option value="tugas">Tugas</option>
                <option value="projek">Projek</option>
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-ink">Kategori Penilaian <span className="text-red-600">*</span></span>
              <select
                className="h-11 w-full rounded-xl border border-line/80 bg-surface/50 px-3 text-sm text-ink outline-none transition-colors focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10 motion-reduce:transition-none"
                disabled={isSaving}
                onChange={(event) => setForm((current) => ({ ...current, assessmentCategory: event.target.value as AssignmentForm["assessmentCategory"] }))}
                required
                value={form.assessmentCategory}
              >
                <option value="">Pilih kategori nilai</option>
                <option value="tugas">Tugas — bobot sementara 30%</option>
                <option value="ujian">Ujian — bobot sementara 50%</option>
              </select>
              <span className="mt-1 block text-xs text-muted">Ujian berbasis lampiran tetap dikategorikan sebagai Ujian. Kategori ini menentukan komponen rekap sementara, bukan nilai resmi sekolah.</span>
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-ink">Semester <span className="text-red-600">*</span></span>
                <select
                  className="h-11 w-full rounded-xl border border-line/80 bg-surface/50 px-3 text-sm text-ink outline-none transition-colors focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10 motion-reduce:transition-none"
                  disabled={isSaving}
                  onChange={(event) => setForm((current) => ({ ...current, semester: event.target.value as AssignmentForm["semester"] }))}
                  required
                  value={form.semester}
                >
                  <option value="">Pilih semester</option>
                  <option value="Ganjil">Ganjil</option>
                  <option value="Genap">Genap</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-ink">Tahun Ajaran <span className="text-red-600">*</span></span>
                <input
                  className="h-11 w-full rounded-xl border border-line/80 bg-surface/50 px-3 text-sm text-ink outline-none transition-colors focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10 motion-reduce:transition-none"
                  disabled={isSaving}
                  onChange={(event) => setForm((current) => ({ ...current, academicYear: event.target.value }))}
                  pattern="\d{4}/\d{4}"
                  placeholder="YYYY/YYYY"
                  required
                  value={form.academicYear}
                />
              </label>
            </div>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-ink">Petunjuk Pengerjaan</span>
              <textarea
                className="min-h-24 w-full rounded-xl border border-line/80 bg-surface/50 px-3 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-muted/75 focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10 motion-reduce:transition-none"
                disabled={isSaving}
                onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                value={form.description}
              />
            </label>
            <div className="space-y-2">
              <span className="block text-sm font-medium text-ink">Lampiran Soal / Brief Tugas (opsional)</span>
              <p className="text-xs leading-5 text-muted">
                Tulis petunjuk di kolom ini. Unggah lampiran bila soal tugas berupa dokumen (misalnya soal PDF atau brief projek). Siswa akan mengunduhnya lalu mengumpulkan jawabannya sebagai file.
              </p>
              <input
                accept={attachmentAccept}
                aria-label="Pilih lampiran soal atau brief tugas"
                className="sr-only"
                disabled={isSaving}
                onChange={handleAttachmentSelection}
                ref={attachmentInputRef}
                type="file"
              />
              <div className="flex flex-wrap items-center gap-2">
                <p className="min-w-0 flex-1 truncate text-sm text-muted">
                  {attachmentFile
                    ? `File dipilih: ${attachmentFile.name}`
                    : editingAssignment?.AttachmentURL && !attachmentRemoved
                      ? `Lampiran tersimpan: ${editingAssignment.AttachmentName || "Lampiran tugas"}`
                      : attachmentRemoved
                        ? "Lampiran akan dihapus saat tugas disimpan."
                        : "Belum ada lampiran."}
                </p>
                <button
                  className="min-h-9 rounded-lg border border-line px-3 text-xs font-semibold text-brand-dark transition-colors hover:bg-brand/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={isSaving}
                  onClick={chooseAttachment}
                  type="button"
                >
                  {attachmentFile || (editingAssignment?.AttachmentURL && !attachmentRemoved) ? "Ganti" : "Pilih file"}
                </button>
                {(attachmentFile || (editingAssignment?.AttachmentURL && !attachmentRemoved)) && (
                  <button
                    className="min-h-9 rounded-lg px-3 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:cursor-not-allowed disabled:opacity-60"
                    disabled={isSaving}
                    onClick={removeAttachment}
                    type="button"
                  >
                    Hapus lampiran
                  </button>
                )}
              </div>
              <p className="text-xs text-muted">Format: PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX, TXT, ZIP, RAR, PNG, JPG, JPEG. Maksimal 10 MB.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-ink">Tenggat <span className="text-red-600">*</span></span>
                <input
                  className="h-11 w-full rounded-xl border border-line/80 bg-surface/50 px-3 text-sm text-ink outline-none transition-colors focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10 motion-reduce:transition-none"
                  disabled={isSaving}
                  onChange={(event) => setForm((current) => ({ ...current, deadline: event.target.value }))}
                  required
                  type="datetime-local"
                  value={form.deadline}
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-ink">Nilai Maksimal</span>
                <input
                  className="h-11 w-full rounded-xl border border-line/80 bg-surface/50 px-3 text-sm text-ink outline-none transition-colors focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10 motion-reduce:transition-none"
                  disabled={isSaving}
                  min="1"
                  onChange={(event) => setForm((current) => ({ ...current, maxScore: event.target.value }))}
                  type="number"
                  value={form.maxScore}
                />
              </label>
            </div>
            <div className="flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:justify-end">
              <button
                className="min-h-11 rounded-lg border border-line px-5 text-sm font-semibold text-ink transition hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isSaving}
                onClick={() => setIsModalOpen(false)}
                type="button"
              >
                Batal
              </button>
              <button
                className="min-h-11 rounded-xl bg-brand px-5 text-sm font-semibold text-white shadow-sm shadow-brand/20 transition-all hover:-translate-y-0.5 hover:bg-brand-dark hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transform-none motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isSaving || teachingOptions.length === 0}
                type="submit"
              >
                {isSaving ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      <ConfirmDialog
        isOpen={deletingAssignment !== null}
        title="Hapus Tugas atau Projek"
        message={`Apakah Anda yakin ingin menghapus "${deletingAssignment?.Title ?? ""}"? Seluruh pengumpulan siswa pada tugas ini ikut terhapus.`}
        onCancel={() => setDeletingAssignment(null)}
        onConfirm={() => void handleDelete()}
        isLoading={isDeleting}
      />
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import ConfirmDialog from "@/components/admin/ConfirmDialog";
import EmptyState from "@/components/admin/EmptyState";
import Modal from "@/components/admin/Modal";
import PageHeader from "@/components/admin/PageHeader";
import Pagination from "@/components/admin/Pagination";
import SearchInput from "@/components/admin/SearchInput";
import TableSkeleton from "@/components/admin/TableSkeleton";
import { apiFetch, apiFetchList } from "@/lib/api";
import { majorFullName } from "@/lib/majors";
import type { Class, Major, Subject, User } from "@/types";

interface TeachingAssignment {
  ID: number;
  TeacherID: string;
  Teacher?: User;
  SubjectID: number;
  Subject?: Subject;
  ClassID: number;
  Class?: Class;
}

interface TeachingSaveResponse {
  created: number;
  updated: number;
  message?: string;
}

interface ClassGroup {
  key: string;
  majorName: string;
  level: string;
  classes: Class[];
}

type ModalMode = "assign" | "edit" | null;

const pageSize = 15;
const levelOrder = ["X", "XI", "XII"];
const focusableSelectClass =
  "h-11 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15";

function EditIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <path d="m14 5 5 5M4 20l4.5-1 10.8-10.8a2.1 2.1 0 0 0-3-3L5.5 16z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
    </svg>
  );
}

function DeleteIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <path d="M4 7h16M10 11v6M14 11v6M5.5 7l1 14h11l1-14M9 7V4h6v3" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
    </svg>
  );
}

function AddIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <circle cx="10.8" cy="10.8" r="6.8" stroke="currentColor" strokeWidth="1.7" />
      <path d="m16 16 4.5 4.5" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" />
    </svg>
  );
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function getClassLevel(className: string): string {
  const firstWord = className.trim().split(/\s+/)[0] ?? "";
  return levelOrder.includes(firstWord) ? firstWord : "Tingkat lainnya";
}

function getAssignmentTeacher(
  assignment: TeachingAssignment,
  teachers: User[],
): User | undefined {
  return assignment.Teacher ?? teachers.find((teacher) => teacher.ID === assignment.TeacherID);
}

export default function AdminTeachingPage() {
  const [assignments, setAssignments] = useState<TeachingAssignment[]>([]);
  const [teachers, setTeachers] = useState<User[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [majors, setMajors] = useState<Major[]>([]);
  const [majorFilter, setMajorFilter] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [teacherFilter, setTeacherFilter] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [modalMode, setModalMode] = useState<ModalMode>(null);
  const [editingAssignment, setEditingAssignment] = useState<TeachingAssignment | null>(null);
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [selectedTeacherId, setSelectedTeacherId] = useState("");
  const [selectedClassIds, setSelectedClassIds] = useState<number[]>([]);
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [deletingAssignment, setDeletingAssignment] = useState<TeachingAssignment | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  async function loadData() {
    setIsLoading(true);
    const [
      assignmentsResult,
      usersResult,
      subjectsResult,
      classesResult,
      majorsResult,
    ] = await Promise.allSettled([
      apiFetchList<TeachingAssignment>("/api/admin/teaching"),
      apiFetchList<User>("/api/admin/users"),
      apiFetchList<Subject>("/api/subjects"),
      apiFetchList<Class>("/api/admin/classes"),
      apiFetchList<Major>("/api/admin/majors"),
    ]);

    const failures: string[] = [];
    if (assignmentsResult.status === "fulfilled") setAssignments(assignmentsResult.value);
    else failures.push(getErrorMessage(assignmentsResult.reason, "Daftar pengampu gagal dimuat."));
    if (usersResult.status === "fulfilled") {
      setTeachers(usersResult.value.filter((user) => user.RoleID === 2));
    } else {
      failures.push(getErrorMessage(usersResult.reason, "Daftar guru gagal dimuat."));
    }
    if (subjectsResult.status === "fulfilled") setSubjects(subjectsResult.value);
    else failures.push(getErrorMessage(subjectsResult.reason, "Daftar mata pelajaran gagal dimuat."));
    if (classesResult.status === "fulfilled") setClasses(classesResult.value);
    else failures.push(getErrorMessage(classesResult.reason, "Daftar kelas gagal dimuat."));
    if (majorsResult.status === "fulfilled") setMajors(majorsResult.value);
    else failures.push(getErrorMessage(majorsResult.reason, "Daftar jurusan gagal dimuat."));

    setPageError(failures.join(" "));
    setIsLoading(false);
  }

  useEffect(() => {
    void Promise.resolve().then(() => loadData());
  }, []);

  const classesById = useMemo(
    () => new Map(classes.map((schoolClass) => [schoolClass.ID, schoolClass])),
    [classes],
  );
  const subjectsById = useMemo(
    () => new Map(subjects.map((subject) => [subject.ID, subject])),
    [subjects],
  );
  const majorsById = useMemo(
    () => new Map(majors.map((major) => [major.ID, major])),
    [majors],
  );
  const classGroups = useMemo(() => {
    const groups = new Map<string, ClassGroup>();
    const sortedClasses = [...classes].sort((left, right) =>
      left.ClassName.localeCompare(right.ClassName, "id"),
    );

    for (const schoolClass of sortedClasses) {
      const majorId = schoolClass.MajorID ?? schoolClass.Major?.ID ?? 0;
      const major = schoolClass.Major ?? majorsById.get(majorId);
      const majorName = major?.MajorName ?? "Jurusan lainnya";
      const level = getClassLevel(schoolClass.ClassName);
      const key = `${majorId}-${level}`;
      const group = groups.get(key);

      if (group) {
        group.classes.push(schoolClass);
      } else {
        groups.set(key, { key, majorName, level, classes: [schoolClass] });
      }
    }

    return [...groups.values()].sort((left, right) => {
      const majorComparison = left.majorName.localeCompare(right.majorName, "id");
      if (majorComparison !== 0) return majorComparison;
      const leftLevelIndex = levelOrder.indexOf(left.level);
      const rightLevelIndex = levelOrder.indexOf(right.level);
      return (leftLevelIndex < 0 ? levelOrder.length : leftLevelIndex) -
        (rightLevelIndex < 0 ? levelOrder.length : rightLevelIndex);
    });
  }, [classes, majorsById]);

  const filteredAssignments = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLocaleLowerCase();
    return assignments.filter((assignment) => {
      const schoolClass = classesById.get(assignment.ClassID) ?? assignment.Class;
      const majorId = schoolClass?.MajorID ?? schoolClass?.Major?.ID;
      const subject = assignment.Subject ?? subjectsById.get(assignment.SubjectID);
      const teacher = getAssignmentTeacher(assignment, teachers);
      const matchesMajor = !majorFilter || String(majorId ?? "") === majorFilter;
      const matchesClass = !classFilter || String(assignment.ClassID) === classFilter;
      const matchesSubject = !subjectFilter || String(assignment.SubjectID) === subjectFilter;
      const matchesTeacher = !teacherFilter || assignment.TeacherID === teacherFilter;
      const matchesSearch = [
        schoolClass?.ClassName,
        schoolClass?.Major?.MajorName ?? (majorId == null ? "" : majorsById.get(majorId)?.MajorName),
        subject?.SubjectName,
        teacher?.Name,
      ].some((value) => value?.toLocaleLowerCase().includes(normalizedSearch));

      return matchesMajor && matchesClass && matchesSubject && matchesTeacher && matchesSearch;
    });
  }, [
    assignments,
    classFilter,
    classesById,
    majorFilter,
    majorsById,
    searchTerm,
    subjectFilter,
    subjectsById,
    teacherFilter,
    teachers,
  ]);
  const pageCount = Math.max(1, Math.ceil(filteredAssignments.length / pageSize));
  const safePage = Math.min(currentPage, pageCount);
  const visibleAssignments = filteredAssignments.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );

  function resetPagination() {
    setCurrentPage(1);
  }

  function openAssignModal() {
    setEditingAssignment(null);
    setSelectedSubjectId("");
    setSelectedTeacherId("");
    setSelectedClassIds([]);
    setFormError("");
    setModalMode("assign");
    setPageError("");
    setSuccessMessage("");
  }

  function openEditModal(assignment: TeachingAssignment) {
    setEditingAssignment(assignment);
    setSelectedSubjectId(String(assignment.SubjectID));
    setSelectedTeacherId("");
    setSelectedClassIds([assignment.ClassID]);
    setFormError("");
    setModalMode("edit");
    setPageError("");
    setSuccessMessage("");
  }

  function closeModal() {
    if (isSaving) return;
    setModalMode(null);
    setEditingAssignment(null);
    setFormError("");
  }

  function toggleGroupClasses(group: ClassGroup) {
    const classIds = group.classes.map((schoolClass) => schoolClass.ID);
    const isEveryClassSelected = classIds.every((classId) => selectedClassIds.includes(classId));
    setSelectedClassIds((current) => isEveryClassSelected
      ? current.filter((classId) => !classIds.includes(classId))
      : [...new Set([...current, ...classIds])]);
  }

  function toggleClass(classId: number) {
    setSelectedClassIds((current) => current.includes(classId)
      ? current.filter((selectedId) => selectedId !== classId)
      : [...current, classId]);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedTeacherId) {
      setFormError("Guru pengampu wajib dipilih.");
      return;
    }

    const subjectId = modalMode === "edit"
      ? editingAssignment?.SubjectID
      : Number(selectedSubjectId);
    const classIds = modalMode === "edit"
      ? editingAssignment ? [editingAssignment.ClassID] : []
      : selectedClassIds;

    if (!subjectId) {
      setFormError("Mata pelajaran wajib dipilih.");
      return;
    }
    if (classIds.length === 0) {
      setFormError("Pilih minimal satu kelas.");
      return;
    }

    setIsSaving(true);
    setFormError("");
    setPageError("");
    setSuccessMessage("");
    try {
      const result = await apiFetch<TeachingSaveResponse>("/api/admin/teaching", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teacher_id: selectedTeacherId,
          subject_id: subjectId,
          class_ids: classIds,
        }),
      });
      const created = Number.isFinite(result.created) ? result.created : 0;
      const updated = Number.isFinite(result.updated) ? result.updated : 0;

      setModalMode(null);
      setEditingAssignment(null);
      setSuccessMessage(`Penugasan berhasil disimpan: ${created} ditambahkan, ${updated} diperbarui.`);
      await loadData();
    } catch (error) {
      setFormError(getErrorMessage(error, "Penugasan guru gagal disimpan."));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (!deletingAssignment) return;

    setIsDeleting(true);
    setPageError("");
    setSuccessMessage("");
    try {
      await apiFetch(`/api/admin/teaching/${deletingAssignment.ID}`, { method: "DELETE" });
      setDeletingAssignment(null);
      setSuccessMessage("Penugasan guru berhasil dihapus.");
      await loadData();
    } catch (error) {
      setPageError(getErrorMessage(error, "Penugasan guru gagal dihapus."));
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1440px]">
      <PageHeader
        actions={(
          <button
            className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-lg bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:self-auto"
            onClick={openAssignModal}
            type="button"
          >
            <span className="size-[18px]"><AddIcon /></span>
            Tugaskan Guru
          </button>
        )}
        description="Kelola penugasan guru untuk mata pelajaran dan kelas."
        eyebrow="Administrasi akademik"
        title="Pengampu Mapel"
      />

      {pageError && (
        <p className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {pageError}
        </p>
      )}
      {successMessage && (
        <p className="mb-5 rounded-lg border border-brand/20 bg-brand/10 px-4 py-3 text-sm text-brand-dark" role="status">
          {successMessage}
        </p>
      )}

      <section className="mb-5 flex flex-col gap-3 rounded-2xl border border-line/80 bg-white p-4 shadow-sm shadow-ink/5 sm:flex-row sm:flex-wrap sm:items-center sm:p-5">
        <label className="block w-full sm:w-auto">
          <span className="sr-only">Filter jurusan</span>
          <select
            className={focusableSelectClass}
            onChange={(event) => {
              setMajorFilter(event.target.value);
              resetPagination();
            }}
            value={majorFilter}
          >
            <option value="">Semua jurusan</option>
            {majors.map((major) => (
              <option key={major.ID} value={major.ID}>{major.MajorName} · {majorFullName(major.MajorName)}</option>
            ))}
          </select>
        </label>
        <label className="block w-full sm:w-auto">
          <span className="sr-only">Filter kelas</span>
          <select
            className={focusableSelectClass}
            onChange={(event) => {
              setClassFilter(event.target.value);
              resetPagination();
            }}
            value={classFilter}
          >
            <option value="">Semua kelas</option>
            {[...classes].sort((left, right) => left.ClassName.localeCompare(right.ClassName, "id")).map((schoolClass) => (
              <option key={schoolClass.ID} value={schoolClass.ID}>{schoolClass.ClassName}</option>
            ))}
          </select>
        </label>
        <label className="block w-full sm:w-auto">
          <span className="sr-only">Filter mata pelajaran</span>
          <select
            className={focusableSelectClass}
            onChange={(event) => {
              setSubjectFilter(event.target.value);
              resetPagination();
            }}
            value={subjectFilter}
          >
            <option value="">Semua mapel</option>
            {[...subjects].sort((left, right) => left.SubjectName.localeCompare(right.SubjectName, "id")).map((subject) => (
              <option key={subject.ID} value={subject.ID}>{subject.SubjectName}</option>
            ))}
          </select>
        </label>
        <label className="block w-full sm:w-auto">
          <span className="sr-only">Filter guru</span>
          <select
            className={focusableSelectClass}
            onChange={(event) => {
              setTeacherFilter(event.target.value);
              resetPagination();
            }}
            value={teacherFilter}
          >
            <option value="">Semua guru</option>
            {[...teachers].sort((left, right) => left.Name.localeCompare(right.Name, "id")).map((teacher) => (
              <option key={teacher.ID} value={teacher.ID}>{teacher.Name}</option>
            ))}
          </select>
        </label>
        <SearchInput
          label="Cari kelas, mapel, atau guru"
          onChange={(value) => {
            setSearchTerm(value);
            resetPagination();
          }}
          placeholder="Cari kelas, mapel, atau guru..."
          value={searchTerm}
        />
      </section>

      <section className="overflow-hidden rounded-2xl border border-line/80 bg-white shadow-sm shadow-ink/5">
        {isLoading ? (
          <div className="p-5"><TableSkeleton columns={4} rows={8} /></div>
        ) : filteredAssignments.length === 0 ? (
          <EmptyState
            description={assignments.length === 0
              ? "Tugaskan guru ke mata pelajaran dan kelas untuk mulai mengelola pengampu."
              : "Ubah filter atau kata pencarian untuk melihat penugasan lainnya."}
            icon={<span className="size-6"><SearchIcon /></span>}
            title={assignments.length === 0 ? "Belum ada data pengampu" : "Tidak ada penugasan ditemukan"}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead className="bg-gradient-to-r from-brand/10 via-brand/5 to-surface">
                <tr className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
                  <th className="px-5 py-3.5">Kelas</th>
                  <th className="px-5 py-3.5">Mapel</th>
                  <th className="px-5 py-3.5">Guru Pengampu</th>
                  <th className="px-5 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {visibleAssignments.map((assignment) => {
                  const schoolClass = classesById.get(assignment.ClassID) ?? assignment.Class;
                  const subject = assignment.Subject ?? subjectsById.get(assignment.SubjectID);
                  const teacher = getAssignmentTeacher(assignment, teachers);
                  const majorId = schoolClass?.MajorID ?? schoolClass?.Major?.ID;
                  const major = schoolClass?.Major ?? (majorId == null ? undefined : majorsById.get(majorId));

                  return (
                    <tr className="transition-colors hover:bg-brand/5" key={assignment.ID}>
                      <td className="px-5 py-4">
                        <span className="block text-sm font-semibold text-ink">{schoolClass?.ClassName ?? "-"}</span>
                        {major && (
                          <span className="mt-1 block text-xs text-muted">
                            {major.MajorName} · {majorFullName(major.MajorName)}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-sm text-ink">{subject?.SubjectName ?? "-"}</td>
                      <td className="px-5 py-4 text-sm text-ink">{teacher?.Name ?? "-"}</td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-2">
                          <button
                            aria-label={`Ubah guru pengampu kelas ${schoolClass?.ClassName ?? ""}`}
                            className="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-line px-3 text-xs font-semibold text-ink transition hover:border-brand/40 hover:bg-brand/5 hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                            onClick={() => openEditModal(assignment)}
                            type="button"
                          >
                            <span className="size-4"><EditIcon /></span>
                            Ubah Guru
                          </button>
                          <button
                            aria-label={`Hapus pengampu kelas ${schoolClass?.ClassName ?? ""}`}
                            className="inline-flex size-9 items-center justify-center rounded-lg border border-line text-muted transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
                            onClick={() => {
                              setPageError("");
                              setSuccessMessage("");
                              setDeletingAssignment(assignment);
                            }}
                            title="Hapus penugasan"
                            type="button"
                          >
                            <span className="size-[17px]"><DeleteIcon /></span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {!isLoading && filteredAssignments.length > 0 && (
          <Pagination
            onPageChange={setCurrentPage}
            page={safePage}
            pageSize={pageSize}
            total={filteredAssignments.length}
          />
        )}
      </section>

      {modalMode && (
        <Modal
          maxWidth="max-w-3xl"
          onClose={closeModal}
          title={modalMode === "edit" ? "Ubah Guru Pengampu" : "Tugaskan Guru"}
        >
          <form className="mt-6 space-y-5" noValidate onSubmit={handleSubmit}>
            {modalMode === "assign" && (
              <div>
                <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="teaching-subject">Mata Pelajaran</label>
                <select
                  className={focusableSelectClass}
                  id="teaching-subject"
                  onChange={(event) => setSelectedSubjectId(event.target.value)}
                  value={selectedSubjectId}
                >
                  <option value="">Pilih mata pelajaran</option>
                  {[...subjects].sort((left, right) => left.SubjectName.localeCompare(right.SubjectName, "id")).map((subject) => (
                    <option key={subject.ID} value={subject.ID}>{subject.SubjectName}</option>
                  ))}
                </select>
              </div>
            )}
            {modalMode === "edit" && editingAssignment && (
              <div className="rounded-lg bg-surface px-4 py-3 text-sm text-ink">
                <p><span className="font-semibold">Mapel:</span> {(editingAssignment.Subject ?? subjectsById.get(editingAssignment.SubjectID))?.SubjectName ?? "-"}</p>
                <p className="mt-1"><span className="font-semibold">Kelas:</span> {(classesById.get(editingAssignment.ClassID) ?? editingAssignment.Class)?.ClassName ?? "-"}</p>
              </div>
            )}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="teaching-teacher">Guru Pengampu</label>
              <select
                className={focusableSelectClass}
                id="teaching-teacher"
                onChange={(event) => setSelectedTeacherId(event.target.value)}
                value={selectedTeacherId}
              >
                <option value="">Pilih guru</option>
                {[...teachers].sort((left, right) => left.Name.localeCompare(right.Name, "id")).map((teacher) => (
                  <option key={teacher.ID} value={teacher.ID}>{teacher.Name}</option>
                ))}
              </select>
            </div>
            {modalMode === "assign" && (
              <fieldset className="min-w-0">
                <legend className="mb-2 text-sm font-medium text-ink">
                  Pilih Kelas <span className="font-normal text-muted">(minimal satu)</span>
                </legend>
                {classGroups.length === 0 ? (
                  <p className="rounded-lg border border-line bg-surface px-4 py-3 text-sm text-muted">
                    Belum ada kelas yang dapat ditugaskan.
                  </p>
                ) : (
                  <div className="max-h-80 space-y-3 overflow-y-auto rounded-lg border border-line p-3 sm:p-4">
                    {classGroups.map((group) => {
                      const allSelected = group.classes.every((schoolClass) =>
                        selectedClassIds.includes(schoolClass.ID),
                      );
                      const major = group.classes[0]?.Major ??
                        majorsById.get(group.classes[0]?.MajorID ?? 0);

                      return (
                        <section className="rounded-xl border border-line/80 bg-white p-4 shadow-sm shadow-ink/5" key={group.key}>
                          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-sm font-semibold text-ink">
                              {group.majorName} · {major ? majorFullName(major.MajorName) : ""} · {group.level}
                            </h3>
                            <button
                              className="min-h-8 rounded-md px-2 text-xs font-semibold text-brand-dark transition hover:bg-brand/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                              onClick={() => toggleGroupClasses(group)}
                              type="button"
                            >
                              {allSelected ? "Batal pilih semua" : "Pilih semua"}
                            </button>
                          </div>
                          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                            {group.classes.map((schoolClass) => (
                              <label
                                className="flex min-h-10 items-center gap-2 rounded-md px-2 text-sm text-ink hover:bg-surface"
                                key={schoolClass.ID}
                              >
                                <input
                                  checked={selectedClassIds.includes(schoolClass.ID)}
                                  className="size-4 accent-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                                  onChange={() => toggleClass(schoolClass.ID)}
                                  type="checkbox"
                                />
                                {schoolClass.ClassName}
                              </label>
                            ))}
                          </div>
                        </section>
                      );
                    })}
                  </div>
                )}
                <p className="mt-2 text-xs text-muted" aria-live="polite">
                  {selectedClassIds.length} kelas dipilih
                </p>
              </fieldset>
            )}
            {formError && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700" role="alert">
                {formError}
              </p>
            )}
            <div className="flex justify-end gap-3 border-t border-line pt-4">
              <button
                className="min-h-11 rounded-lg border border-line px-4 text-sm font-semibold text-ink transition hover:bg-surface disabled:opacity-60"
                disabled={isSaving}
                onClick={closeModal}
                type="button"
              >
                Batal
              </button>
              <button
                className="min-h-11 rounded-lg bg-brand px-5 text-sm font-semibold text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isSaving || teachers.length === 0 || (modalMode === "assign" && (subjects.length === 0 || classes.length === 0))}
                type="submit"
              >
                {isSaving ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      <ConfirmDialog
        isLoading={isDeleting}
        isOpen={deletingAssignment !== null}
        message="Yakin ingin menghapus penugasan guru untuk kelas dan mata pelajaran ini?"
        onCancel={() => { if (!isDeleting) setDeletingAssignment(null); }}
        onConfirm={() => void handleDelete()}
        title="Hapus Pengampu?"
      />
    </div>
  );
}

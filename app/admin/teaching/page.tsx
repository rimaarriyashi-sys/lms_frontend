"use client";

import { Suspense, useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import ConfirmDialog from "@/components/admin/ConfirmDialog";
import EmptyState from "@/components/admin/EmptyState";
import Modal from "@/components/admin/Modal";
import PageHeader from "@/components/admin/PageHeader";
import Pagination from "@/components/admin/Pagination";
import SearchInput from "@/components/admin/SearchInput";
import TableSkeleton from "@/components/admin/TableSkeleton";
import SubjectManagementTab from "@/components/admin/SubjectManagementTab";
import { apiFetch, apiFetchList } from "@/lib/api";
import { exportTablePdf } from "@/lib/exportPdf";
import { majorFullName } from "@/lib/majors";
import type { Class, Major, Subject, User } from "@/types";

interface TeachingAssignment {
  ID: number;
  TeacherID: string | null;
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

interface SubjectDistributionClass {
  class_id: number;
  class_name: string;
  major_id: number;
  major_name: string;
  status: "new" | "existing";
}

interface SubjectDistributionReviewClass {
  class_id: number;
  class_name: string;
  major_id: number | null;
  major_name: string;
  reason: string;
}

interface SubjectDistributionPreview {
  subject_id: number;
  subject_name: string;
  level: string;
  major_ids: number[];
  class_count: number;
  existing_count: number;
  new_count: number;
  classes: SubjectDistributionClass[];
  review_classes: SubjectDistributionReviewClass[];
}

interface SubjectDistributionApplyResult {
  created_count: number;
  preserved_count: number;
  review_count: number;
}

interface ClassGroup {
  key: string;
  majorName: string;
  level: string;
  classes: Class[];
}

interface TeacherTableRow {
  teacher: User;
  subjects: Subject[];
  subjectSearchText: string;
  homeroomClasses: string;
}

type ModalMode = "assign" | "edit" | null;

const pageSize = 15;
const teacherPageSize = 10;
const levelOrder = ["X", "XI", "XII"];
const supportedMajorCodes = ["PPLG", "DKV", "TJKT", "BDR", "MPLB", "PH"];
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

function DownloadIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <path d="M12 3v12M7 10l5 5 5-5M4 17v4h16v-4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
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
  return assignment.Teacher ?? (
    assignment.TeacherID ? teachers.find((teacher) => teacher.ID === assignment.TeacherID) : undefined
  );
}

function AdminTeachingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const activeTab = requestedTab === "subjects" || requestedTab === "teachers"
    ? requestedTab
    : "assignments";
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
  const [teacherSearchTerm, setTeacherSearchTerm] = useState("");
  const [teacherCurrentPage, setTeacherCurrentPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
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
  const [distributionSubjectId, setDistributionSubjectId] = useState("");
  const [distributionLevel, setDistributionLevel] = useState("");
  const [distributionMajorId, setDistributionMajorId] = useState("all");
  const [distributionPreview, setDistributionPreview] = useState<SubjectDistributionPreview | null>(null);
  const [distributionResult, setDistributionResult] = useState<SubjectDistributionApplyResult | null>(null);
  const [isPreviewingDistribution, setIsPreviewingDistribution] = useState(false);
  const [isApplyingDistribution, setIsApplyingDistribution] = useState(false);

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

  async function refreshSubjects() {
    try {
      setSubjects(await apiFetchList<Subject>("/api/subjects"));
      setPageError("");
    } catch (error) {
      setPageError(getErrorMessage(error, "Daftar mata pelajaran gagal dimuat ulang."));
    }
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
  const distributionMajors = useMemo(
    () => majors
      .filter((major) => supportedMajorCodes.includes(major.MajorName))
      .sort((left, right) => left.MajorName.localeCompare(right.MajorName, "id")),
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
  const teacherRows = useMemo<TeacherTableRow[]>(() => teachers.map((teacher) => {
    const assignedSubjects = new Map<number, Subject>();
    assignments
      .filter((assignment) => assignment.TeacherID === teacher.ID)
      .forEach((assignment) => {
        const subject = assignment.Subject ?? subjectsById.get(assignment.SubjectID);
        if (subject) assignedSubjects.set(subject.ID, subject);
      });
    const teacherSubjects = [...assignedSubjects.values()];

    return {
      teacher,
      subjects: teacherSubjects,
      subjectSearchText: teacherSubjects.map((subject) => subject.SubjectName).join(" ").toLocaleLowerCase(),
      homeroomClasses: classes
        .filter((schoolClass) => schoolClass.HomeroomTeacherID === teacher.ID)
        .map((schoolClass) => schoolClass.ClassName)
        .join(", ") || "-",
    };
  }), [assignments, classes, subjectsById, teachers]);
  const normalizedTeacherSearch = teacherSearchTerm.trim().toLocaleLowerCase();
  const filteredTeacherRows = teacherRows.filter(({ teacher, subjectSearchText }) =>
    [teacher.Name, teacher.Email, teacher.NISN_NIP, subjectSearchText]
      .some((value) => value?.toLocaleLowerCase().includes(normalizedTeacherSearch)),
  );
  const teacherPageCount = Math.max(1, Math.ceil(filteredTeacherRows.length / teacherPageSize));
  const safeTeacherPage = Math.min(teacherCurrentPage, teacherPageCount);
  const visibleTeacherRows = filteredTeacherRows.slice(
    (safeTeacherPage - 1) * teacherPageSize,
    safeTeacherPage * teacherPageSize,
  );

  function changeTab(tab: "subjects" | "assignments" | "teachers") {
    const params = new URLSearchParams(searchParams.toString());
    if (tab === "assignments") params.delete("tab");
    else params.set("tab", tab);
    const query = params.toString();
    router.replace(`/admin/teaching${query ? `?${query}` : ""}`, { scroll: false });
  }

  async function handleExport() {
    if (filteredTeacherRows.length === 0) return;

    setIsExporting(true);
    setPageError("");
    try {
      await exportTablePdf({
        title: "Data Guru",
        fileName: "data-guru.pdf",
        columns: ["Nama", "Email", "NIP", "Mapel Diampu", "Wali Kelas"],
        rows: filteredTeacherRows.map(({ teacher, subjects: teacherSubjects, homeroomClasses }) => [
          teacher.Name,
          teacher.Email,
          teacher.NISN_NIP || "-",
          teacherSubjects.map((subject) => subject.SubjectName).join(", ") || "-",
          homeroomClasses,
        ]),
      });
    } catch (error) {
      setPageError(getErrorMessage(error, "PDF gagal dibuat."));
    } finally {
      setIsExporting(false);
    }
  }

  function resetPagination() {
    setCurrentPage(1);
  }

  function getDistributionMajorIds(): number[] {
    if (distributionMajorId === "all") {
      return distributionMajors.map((major) => major.ID);
    }
    const selectedMajorID = Number(distributionMajorId);
    return distributionMajors.some((major) => major.ID === selectedMajorID)
      ? [selectedMajorID]
      : [];
  }

  async function handlePreviewDistribution() {
    const majorIds = getDistributionMajorIds();
    if (!distributionSubjectId || !distributionLevel || majorIds.length === 0) {
      setPageError(majorIds.length === 0
        ? "Tidak ada jurusan yang dapat dipilih untuk distribusi."
        : "Pilih mata pelajaran dan tingkat terlebih dahulu.");
      return;
    }

    setIsPreviewingDistribution(true);
    setDistributionPreview(null);
    setDistributionResult(null);
    setPageError("");
    setSuccessMessage("");
    try {
      const response = await apiFetch<{ data: SubjectDistributionPreview }>(
        "/api/admin/subjects/distribution/preview",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            subject_id: Number(distributionSubjectId),
            level: distributionLevel,
            major_ids: majorIds,
          }),
        },
      );
      setDistributionPreview(response.data);
    } catch (error) {
      setPageError(getErrorMessage(error, "Pratinjau distribusi gagal dimuat."));
    } finally {
      setIsPreviewingDistribution(false);
    }
  }

  async function handleApplyDistribution() {
    if (!distributionPreview) return;

    setIsApplyingDistribution(true);
    setPageError("");
    setSuccessMessage("");
    try {
      const response = await apiFetch<{ data: SubjectDistributionApplyResult }>(
        "/api/admin/subjects/distribution/apply",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            subject_id: distributionPreview.subject_id,
            level: distributionPreview.level,
            major_ids: distributionPreview.major_ids,
          }),
        },
      );
      const result = response.data;
      setDistributionResult(result);
      setDistributionPreview(null);
      setSuccessMessage(
        `Distribusi selesai: ${result.created_count} penugasan dibuat, ${result.preserved_count} dipertahankan, ${result.review_count} kelas perlu ditinjau.`,
      );
      await loadData();
    } catch (error) {
      setPageError(getErrorMessage(error, "Distribusi mata pelajaran gagal diterapkan."));
    } finally {
      setIsApplyingDistribution(false);
    }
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
          activeTab === "assignments" ? (
            <button
              className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-lg bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:self-auto"
              onClick={openAssignModal}
              type="button"
            >
              <span className="size-[18px]"><AddIcon /></span>
              Tugaskan Guru
            </button>
          ) : activeTab === "teachers" ? (
            <button
              className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-lg border border-brand/30 bg-white px-4 text-sm font-semibold text-brand-dark transition hover:bg-brand/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50 sm:self-auto"
              disabled={filteredTeacherRows.length === 0 || isExporting}
              onClick={() => void handleExport()}
              type="button"
            >
              <span className="size-[18px]"><DownloadIcon /></span>
              {isExporting ? "Menyiapkan PDF..." : "Export PDF"}
            </button>
          ) : null
        )}
        description={activeTab === "subjects"
          ? "Kelola data master nama mata pelajaran."
          : activeTab === "assignments"
            ? "Kelola penugasan guru untuk mata pelajaran dan kelas."
            : "Daftar guru, mata pelajaran yang diampu, dan kelas wali."}
        eyebrow="Administrasi akademik"
        title="Pengelolaan Akademik"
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

      <div aria-label="Tab Pengelolaan Akademik" className="mb-5 flex w-fit max-w-full gap-1 rounded-xl border border-line/80 bg-white p-1 shadow-sm shadow-ink/5" role="tablist">
        <button
          aria-controls="academic-subjects-panel"
          aria-selected={activeTab === "subjects"}
          className={`min-h-10 rounded-lg px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${activeTab === "subjects" ? "bg-brand text-white shadow-sm" : "text-muted hover:bg-brand/5 hover:text-brand-dark"}`}
          id="academic-subjects-tab"
          onClick={() => changeTab("subjects")}
          role="tab"
          type="button"
        >
          Mata Pelajaran
        </button>
        <button
          aria-controls="academic-assignments-panel"
          aria-selected={activeTab === "assignments"}
          className={`min-h-10 rounded-lg px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${activeTab === "assignments" ? "bg-brand text-white shadow-sm" : "text-muted hover:bg-brand/5 hover:text-brand-dark"}`}
          id="academic-assignments-tab"
          onClick={() => changeTab("assignments")}
          role="tab"
          type="button"
        >
          Pengampu Mapel
        </button>
        <button
          aria-controls="academic-teachers-panel"
          aria-selected={activeTab === "teachers"}
          className={`min-h-10 rounded-lg px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${activeTab === "teachers" ? "bg-brand text-white shadow-sm" : "text-muted hover:bg-brand/5 hover:text-brand-dark"}`}
          id="academic-teachers-tab"
          onClick={() => changeTab("teachers")}
          role="tab"
          type="button"
        >
          Data Guru
        </button>
      </div>

      {activeTab === "subjects" ? (
        <section aria-labelledby="academic-subjects-tab" id="academic-subjects-panel" role="tabpanel">
          <SubjectManagementTab
            isLoading={isLoading}
            onRefresh={refreshSubjects}
            onSubjectDeleted={(subjectId) => setSubjects((current) => current.filter((subject) => subject.ID !== subjectId))}
            subjects={subjects}
          />
        </section>
      ) : activeTab === "assignments" ? (
      <div aria-labelledby="academic-assignments-tab" id="academic-assignments-panel" role="tabpanel">
      <section className="mb-5 rounded-2xl border border-brand/15 bg-gradient-to-br from-white via-white to-brand/5 p-4 shadow-sm shadow-ink/5 sm:p-5">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-ink">Distribusi Mata Pelajaran</h2>
          <p className="mt-1 text-sm leading-6 text-muted">
            Pilih mapel, tingkat, dan jurusan. Semua rombel standar yang cocok akan ditemukan otomatis; penugasan yang sudah ada tetap dipertahankan.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.3fr)_minmax(120px,0.65fr)_minmax(180px,1fr)_auto]">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-ink">Mata Pelajaran</span>
            <select
              className={focusableSelectClass}
              disabled={isPreviewingDistribution || isApplyingDistribution}
              onChange={(event) => {
                setDistributionSubjectId(event.target.value);
                setDistributionPreview(null);
                setDistributionResult(null);
                setSuccessMessage("");
              }}
              value={distributionSubjectId}
            >
              <option value="">Pilih mata pelajaran</option>
              {[...subjects].sort((left, right) => left.SubjectName.localeCompare(right.SubjectName, "id")).map((subject) => (
                <option key={subject.ID} value={subject.ID}>{subject.SubjectName}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-ink">Tingkat</span>
            <select
              className={focusableSelectClass}
              disabled={isPreviewingDistribution || isApplyingDistribution}
              onChange={(event) => {
                setDistributionLevel(event.target.value);
                setDistributionPreview(null);
                setDistributionResult(null);
                setSuccessMessage("");
              }}
              value={distributionLevel}
            >
              <option value="">Pilih tingkat</option>
              {levelOrder.map((level) => <option key={level} value={level}>{level}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-ink">Jurusan</span>
            <select
              className={focusableSelectClass}
              disabled={isPreviewingDistribution || isApplyingDistribution}
              onChange={(event) => {
                setDistributionMajorId(event.target.value);
                setDistributionPreview(null);
                setDistributionResult(null);
                setSuccessMessage("");
              }}
              value={distributionMajorId}
            >
              <option value="all">Semua Jurusan</option>
              {distributionMajors.map((major) => (
                <option key={major.ID} value={major.ID}>
                  {major.MajorName} · {majorFullName(major.MajorName)}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-end">
            <button
              className="min-h-11 w-full rounded-lg border border-brand/30 bg-white px-4 text-sm font-semibold text-brand-dark transition hover:bg-brand/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50"
              disabled={isPreviewingDistribution || isApplyingDistribution || subjects.length === 0 || distributionMajors.length === 0}
              onClick={() => void handlePreviewDistribution()}
              type="button"
            >
              {isPreviewingDistribution ? "Memuat pratinjau..." : "Tampilkan pratinjau"}
            </button>
          </div>
        </div>

        {distributionPreview && (
          <div className="mt-5 space-y-4 border-t border-line/70 pt-4" aria-live="polite">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-line/80 bg-white px-4 py-3">
                <p className="text-xs font-medium text-muted">Kelas ditemukan</p>
                <p className="mt-1 text-xl font-semibold tabular-nums text-ink">{distributionPreview.class_count}</p>
              </div>
              <div className="rounded-xl border border-line/80 bg-white px-4 py-3">
                <p className="text-xs font-medium text-muted">Sudah tersedia</p>
                <p className="mt-1 text-xl font-semibold tabular-nums text-ink">{distributionPreview.existing_count}</p>
              </div>
              <div className="rounded-xl border border-line/80 bg-white px-4 py-3">
                <p className="text-xs font-medium text-muted">Penugasan baru</p>
                <p className="mt-1 text-xl font-semibold tabular-nums text-brand-dark">{distributionPreview.new_count}</p>
              </div>
            </div>

            {distributionPreview.classes.length > 0 ? (
              <div>
                <h3 className="mb-2 text-sm font-semibold text-ink">Daftar kelas tujuan</h3>
                <ul className="grid max-h-52 gap-2 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
                  {distributionPreview.classes.map((target) => (
                    <li className="flex items-center justify-between gap-2 rounded-lg border border-line/70 bg-white px-3 py-2 text-sm" key={target.class_id}>
                      <span className="min-w-0">
                        <span className="block font-medium text-ink">{target.class_name}</span>
                        <span className="block truncate text-xs text-muted">{target.major_name}</span>
                      </span>
                      <span className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-semibold ${target.status === "existing" ? "bg-surface text-muted" : "bg-brand/10 text-brand-dark"}`}>
                        {target.status === "existing" ? "Dipertahankan" : "Baru"}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="rounded-lg border border-line bg-white px-4 py-3 text-sm text-muted">
                Tidak ada kelas standar yang cocok untuk pilihan ini.
              </p>
            )}

            {distributionPreview.review_classes.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
                <h3 className="text-sm font-semibold text-amber-900">
                  {distributionPreview.review_classes.length} kelas perlu ditinjau
                </h3>
                <ul className="mt-2 space-y-2 text-sm text-amber-900">
                  {distributionPreview.review_classes.map((schoolClass) => (
                    <li key={schoolClass.class_id}>
                      <span className="font-semibold">{schoolClass.class_name}</span>
                      {schoolClass.major_name && <span> · {schoolClass.major_name}</span>}
                      <span className="block text-xs leading-5 text-amber-800">{schoolClass.reason}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-col-reverse gap-3 border-t border-line/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs leading-5 text-muted">
                Guru tidak diubah. Penugasan baru dibuat tanpa guru; atur pengampunya pada daftar di bawah.
              </p>
              <button
                className="min-h-11 rounded-lg bg-brand px-5 text-sm font-semibold text-white transition hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50"
                disabled={isApplyingDistribution || isPreviewingDistribution || distributionPreview.class_count === 0}
                onClick={() => void handleApplyDistribution()}
                type="button"
              >
                {isApplyingDistribution ? "Menerapkan..." : "Konfirmasi distribusi"}
              </button>
            </div>
          </div>
        )}

        {distributionResult && (
          <div className="mt-4 rounded-xl border border-brand/20 bg-brand/5 p-4" role="status">
            <h3 className="text-sm font-semibold text-brand-dark">Hasil distribusi</h3>
            <p className="mt-1 text-sm text-ink">
              {distributionResult.created_count} berhasil dibuat, {distributionResult.preserved_count} sudah tersedia dan dipertahankan, {distributionResult.review_count} kelas perlu ditinjau.
            </p>
          </div>
        )}
      </section>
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
                      <td className={`px-5 py-4 text-sm ${teacher ? "text-ink" : "italic text-muted"}`}>{teacher?.Name ?? "Guru belum ditentukan"}</td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-2">
                          <button
                            aria-label={`Ubah guru pengampu kelas ${schoolClass?.ClassName ?? ""}`}
                            className="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-line px-3 text-xs font-semibold text-ink transition hover:border-brand/40 hover:bg-brand/5 hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                            onClick={() => openEditModal(assignment)}
                            type="button"
                          >
                            <span className="size-4"><EditIcon /></span>
                            {teacher ? "Ubah Guru" : "Tentukan Guru"}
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
      </div>
      ) : (
      <section aria-labelledby="academic-teachers-tab" className="overflow-hidden rounded-2xl border border-line/80 bg-white shadow-sm shadow-ink/5" id="academic-teachers-panel" role="tabpanel">
        <div className="border-b border-line/80 bg-gradient-to-r from-brand/5 via-white to-white p-4 sm:p-5">
          <SearchInput
            label="Cari nama, email, NIP, atau mapel"
            onChange={(value) => {
              setTeacherSearchTerm(value);
              setTeacherCurrentPage(1);
            }}
            placeholder="Cari nama, email, NIP, atau mapel..."
            value={teacherSearchTerm}
          />
        </div>

        {isLoading ? (
          <div className="p-5"><TableSkeleton columns={4} rows={7} /></div>
        ) : filteredTeacherRows.length === 0 ? (
          <EmptyState
            description={teacherSearchTerm ? "Coba ubah kata pencarian untuk melihat guru lainnya." : "Belum ada akun guru yang terdaftar."}
            icon={<span className="size-6"><SearchIcon /></span>}
            title="Tidak ada guru ditemukan"
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-left">
              <thead className="bg-gradient-to-r from-brand/10 via-brand/5 to-surface">
                <tr className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
                  <th className="px-5 py-3.5">Nama</th>
                  <th className="px-5 py-3.5">NIP</th>
                  <th className="px-5 py-3.5">Mapel Diampu</th>
                  <th className="px-5 py-3.5">Wali Kelas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {visibleTeacherRows.map(({ teacher, subjects: teacherSubjects, homeroomClasses }) => (
                  <tr className="transition-colors hover:bg-brand/5" key={teacher.ID}>
                    <td className="px-5 py-4">
                      <p className="text-sm font-semibold text-ink">{teacher.Name}</p>
                      <p className="mt-0.5 text-xs text-muted">{teacher.Email}</p>
                    </td>
                    <td className="px-5 py-4 text-sm text-muted">{teacher.NISN_NIP || "-"}</td>
                    <td className="px-5 py-4">
                      {teacherSubjects.length > 0 ? (
                        <div className="flex max-w-[420px] flex-wrap gap-1.5">
                          {teacherSubjects.map((subject) => (
                            <span className="inline-flex rounded-md border border-brand/15 bg-brand/10 px-2 py-1 text-xs font-medium text-brand-dark" key={subject.ID}>
                              {subject.SubjectName}
                            </span>
                          ))}
                        </div>
                      ) : <span className="text-sm text-muted">-</span>}
                    </td>
                    <td className="px-5 py-4 text-sm text-muted">{homeroomClasses}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!isLoading && filteredTeacherRows.length > 0 && (
          <Pagination
            onPageChange={setTeacherCurrentPage}
            page={safeTeacherPage}
            pageSize={teacherPageSize}
            total={filteredTeacherRows.length}
          />
        )}
      </section>
      )}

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

export default function AdminTeachingPage() {
  return (
    <Suspense fallback={null}>
      <AdminTeachingContent />
    </Suspense>
  );
}

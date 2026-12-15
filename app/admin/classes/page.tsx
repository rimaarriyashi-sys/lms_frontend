"use client";

import { Suspense, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import ConfirmDialog from "@/components/admin/ConfirmDialog";
import EmptyState from "@/components/admin/EmptyState";
import Modal from "@/components/admin/Modal";
import PageHeader from "@/components/admin/PageHeader";
import Pagination from "@/components/admin/Pagination";
import SearchInput from "@/components/admin/SearchInput";
import StudentFormFields, { type StudentFormValues } from "@/components/admin/StudentFormFields";
import TableSkeleton from "@/components/admin/TableSkeleton";
import { apiFetch, apiFetchList } from "@/lib/api";
import { exportTablePdf } from "@/lib/exportPdf";
import { majorFullName } from "@/lib/majors";
import type { Class, Major, Subject, User } from "@/types";

interface ClassForm {
  name: string;
  majorId: string;
  homeroomTeacherId: string;
}

interface ClassFormErrors {
  name?: string;
  majorId?: string;
  request?: string;
}

type ClassLevel = "" | "X" | "XI" | "XII";
type AssignmentFilter = "all" | "homeroom" | "subject";
type StudentStatusFilter = "all" | "active" | "inactive";

interface TeachingAssignment {
  ID: number;
  TeacherID: string | null;
  Teacher?: User;
  SubjectID: number;
  Subject?: Subject;
  ClassID: number;
  Class?: Class;
}

interface ManagedStudent extends User {
  Specialty?: string;
  TempatLahir?: string;
  TanggalLahir?: string;
  JenisKelamin?: string;
}

interface ClassGenerationResult {
  processed_count: number;
  processed_combinations: {
    major_id: number;
    major_name: string;
    level: string;
    target_count: number;
    existing_count: number;
    created_count: number;
    created_classes: string[];
  }[];
  created_count: number;
  created_classes: {
    major_id: number;
    major_name: string;
    level: string;
    class_name: string;
  }[];
  skipped_count: number;
  skipped_combinations: {
    major_id: number;
    major_name: string;
    level: string;
    reason: string;
  }[];
}

const UNASSIGNED_CLASS = "__without_class__";
const emptyStudentForm: StudentFormValues = {
  name: "",
  email: "",
  password: "",
  nisnNip: "",
  nis: "",
  tempatLahir: "",
  tanggalLahir: "",
  jenisKelamin: "",
  classId: "",
};
const emptyForm: ClassForm = { name: "", majorId: "", homeroomTeacherId: "" };
const pageSize = 12;
const levels: Exclude<ClassLevel, "">[] = ["X", "XI", "XII"];
const studentPageSize = 15;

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

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function getClassLevel(className: string): string {
  const firstWord = className.trim().split(/\s+/)[0] ?? "";
  return levels.includes(firstWord as Exclude<ClassLevel, "">) ? firstWord : "-";
}

function ClassesLoadingFallback() {
  return (
    <div className="mx-auto max-w-[1440px]">
      <PageHeader
        description="Kelola daftar kelas, jurusan, dan wali kelas."
        eyebrow="Administrasi akademik"
        title="Manajemen Kelas"
      />
      <div className="rounded-2xl border border-line/80 bg-white p-5 shadow-sm shadow-ink/5">
        <TableSkeleton columns={6} rows={8} />
      </div>
    </div>
  );
}

function AdminClassesContent() {
  const searchParams = useSearchParams();
  const [classes, setClasses] = useState<Class[]>([]);
  const [majors, setMajors] = useState<Major[]>([]);
  const [teachers, setTeachers] = useState<User[]>([]);
  const [students, setStudents] = useState<ManagedStudent[]>([]);
  const [teachingAssignments, setTeachingAssignments] = useState<TeachingAssignment[]>([]);
  const [activeTab, setActiveTab] = useState<"students" | "classes">(() =>
    searchParams.get("tab") === "students" ? "students" : "classes",
  );
  const [majorFilter, setMajorFilter] = useState(() => searchParams.get("jurusan") ?? "");
  const [levelFilter, setLevelFilter] = useState<ClassLevel>("");
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [studentsLoaded, setStudentsLoaded] = useState(false);
  const [pageError, setPageError] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<Class | null>(null);
  const [form, setForm] = useState<ClassForm>(emptyForm);
  const [formErrors, setFormErrors] = useState<ClassFormErrors>({});
  const [isSaving, setIsSaving] = useState(false);
  const [isGenerateModalOpen, setIsGenerateModalOpen] = useState(false);
  const [generateMajorIds, setGenerateMajorIds] = useState<string[]>([]);
  const [generateLevels, setGenerateLevels] = useState<string[]>([]);
  const [generateTargetCount, setGenerateTargetCount] = useState("2");
  const [generateError, setGenerateError] = useState("");
  const [isGeneratingClasses, setIsGeneratingClasses] = useState(false);
  const [classGenerationResult, setClassGenerationResult] = useState<ClassGenerationResult | null>(null);
  const [deletingClass, setDeletingClass] = useState<Class | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [selectedClass, setSelectedClass] = useState<Class | null>(null);
  const [studentSearch, setStudentSearch] = useState("");
  const [studentStatusFilter, setStudentStatusFilter] = useState<StudentStatusFilter>("all");
  const [assignmentFilter, setAssignmentFilter] = useState<AssignmentFilter>("all");
  const [studentMajorFilter, setStudentMajorFilter] = useState("");
  const [studentClassFilter, setStudentClassFilter] = useState("");
  const [studentPage, setStudentPage] = useState(1);
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<string>>(() => new Set());
  const [isBulkMoveModalOpen, setIsBulkMoveModalOpen] = useState(false);
  const [bulkMoveClassId, setBulkMoveClassId] = useState("");
  const [bulkMoveError, setBulkMoveError] = useState("");
  const [bulkMoveSuccess, setBulkMoveSuccess] = useState("");
  const [isBulkMoving, setIsBulkMoving] = useState(false);
  const selectCurrentPageRef = useRef<HTMLInputElement>(null);
  const [isExportingStudents, setIsExportingStudents] = useState(false);
  const [isStudentModalOpen, setIsStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<ManagedStudent | null>(null);
  const [studentForm, setStudentForm] = useState<StudentFormValues>(emptyStudentForm);
  const [studentFormError, setStudentFormError] = useState("");
  const [isSavingStudent, setIsSavingStudent] = useState(false);
  const [studentDetail, setStudentDetail] = useState<ManagedStudent | null>(null);
  const [classAssignmentStudent, setClassAssignmentStudent] = useState<ManagedStudent | null>(null);
  const [classAssignmentId, setClassAssignmentId] = useState("");
  const [isAssigningClass, setIsAssigningClass] = useState(false);

  async function loadData() {
    setIsLoading(true);
    setStudentsLoaded(false);
    const [classesResult, majorsResult, usersResult, teachingResult] = await Promise.allSettled([
      apiFetchList<Class>("/api/admin/classes"),
      apiFetchList<Major>("/api/admin/majors"),
      apiFetchList<User>("/api/admin/users"),
      apiFetchList<TeachingAssignment>("/api/admin/teaching"),
    ]);

    const failures: string[] = [];
    if (classesResult.status === "fulfilled") setClasses(classesResult.value);
    else failures.push(getErrorMessage(classesResult.reason, "Daftar kelas gagal dimuat."));
    if (majorsResult.status === "fulfilled") setMajors(majorsResult.value);
    else failures.push(getErrorMessage(majorsResult.reason, "Daftar jurusan gagal dimuat."));
    if (usersResult.status === "fulfilled") {
      setTeachers(usersResult.value.filter((user) => user.RoleID === 2));
      setStudents(usersResult.value.filter((user) => user.RoleID === 3));
      setStudentsLoaded(true);
    } else {
      failures.push(getErrorMessage(usersResult.reason, "Daftar pengguna gagal dimuat."));
    }
    if (teachingResult.status === "fulfilled") setTeachingAssignments(teachingResult.value);
    else failures.push(getErrorMessage(teachingResult.reason, "Data penugasan guru gagal dimuat."));

    setPageError(failures.join(" "));
    setIsLoading(false);
  }

  useEffect(() => {
    void Promise.resolve().then(() => loadData());
  }, []);

  const sortedTeachers = useMemo(
    () => [...teachers].sort((left, right) => left.Name.localeCompare(right.Name, "id")),
    [teachers],
  );
  const majorsById = useMemo(
    () => new Map(majors.map((major) => [major.ID, major])),
    [majors],
  );
  const filteredClasses = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLocaleLowerCase();
    return classes.filter((schoolClass) => {
      const matchesMajor = !majorFilter || String(schoolClass.MajorID ?? "") === majorFilter;
      const matchesLevel = !levelFilter || getClassLevel(schoolClass.ClassName) === levelFilter;
      const matchesName = schoolClass.ClassName.toLocaleLowerCase().includes(normalizedSearch);
      return matchesMajor && matchesLevel && matchesName;
    });
  }, [classes, levelFilter, majorFilter, searchTerm]);
  const pageCount = Math.max(1, Math.ceil(filteredClasses.length / pageSize));
  const safePage = Math.min(currentPage, pageCount);
  const visibleClasses = filteredClasses.slice((safePage - 1) * pageSize, safePage * pageSize);
  const studentRows = students.map((student) => {
    const schoolClass = classes.find((item) => item.ID === student.ClassID);
    const major = schoolClass?.MajorID == null ? undefined : majorsById.get(schoolClass.MajorID);
    return {
      student,
      className: schoolClass?.ClassName ?? "-",
      majorName: major?.MajorName ?? "-",
      majorId: schoolClass?.MajorID ?? null,
    };
  });
  const normalizedAllStudentSearch = studentSearch.trim().toLocaleLowerCase();
  const filteredStudentRows = studentRows.filter(({ student, majorId }) => {
    const matchesSearch = student.Name.toLocaleLowerCase().includes(normalizedAllStudentSearch) ||
      (student.NIS ?? "").toLocaleLowerCase().includes(normalizedAllStudentSearch);
    const matchesMajor = !studentMajorFilter || String(majorId ?? "") === studentMajorFilter;
    const matchesClass = !studentClassFilter ||
      (studentClassFilter === UNASSIGNED_CLASS
        ? student.ClassID == null
        : student.ClassID === Number(studentClassFilter));
    return matchesSearch && matchesMajor && matchesClass;
  });
  const studentPageCount = Math.max(1, Math.ceil(filteredStudentRows.length / studentPageSize));
  const safeStudentPage = Math.min(studentPage, studentPageCount);
  const visibleStudentRows = filteredStudentRows.slice((safeStudentPage - 1) * studentPageSize, safeStudentPage * studentPageSize);
  const selectedVisibleStudentCount = visibleStudentRows.filter(({ student }) => selectedStudentIds.has(student.ID)).length;
  const isCurrentPageSelected = visibleStudentRows.length > 0 &&
    selectedVisibleStudentCount === visibleStudentRows.length;
  const isCurrentPagePartiallySelected = selectedVisibleStudentCount > 0 && !isCurrentPageSelected;
  const filteredStudentClassCount = new Set(
    filteredStudentRows.flatMap(({ student }) => student.ClassID == null ? [] : [student.ClassID]),
  ).size;
  const studentClassGroups = (["X", "XI", "XII"] as const)
    .map((level) => ({
      level,
      classes: classes
        .filter((schoolClass) => {
          const matchesMajor = !studentMajorFilter || String(schoolClass.MajorID ?? "") === studentMajorFilter;
          return matchesMajor && getClassLevel(schoolClass.ClassName) === level;
        })
        .sort((left, right) => left.ClassName.localeCompare(right.ClassName, "id")),
    }))
    .filter((group) => group.classes.length > 0);

  useEffect(() => {
    if (selectCurrentPageRef.current) {
      selectCurrentPageRef.current.indeterminate = isCurrentPagePartiallySelected;
    }
  }, [isCurrentPagePartiallySelected]);
  const selectedClassStudents = selectedClass
    ? students.filter((student) => student.ClassID === selectedClass.ID)
    : [];
  const normalizedStudentSearch = studentSearch.trim().toLocaleLowerCase();
  const filteredSelectedStudents = selectedClassStudents.filter((student) => {
    const matchesSearch = student.Name.toLocaleLowerCase().includes(normalizedStudentSearch) ||
      student.Email.toLocaleLowerCase().includes(normalizedStudentSearch) ||
      (student.NIS ?? "").toLocaleLowerCase().includes(normalizedStudentSearch);
    const matchesStatus = studentStatusFilter !== "inactive";
    return matchesSearch && matchesStatus;
  });
  const selectedClassAssignments = selectedClass
    ? teachingAssignments.filter((assignment) => assignment.ClassID === selectedClass.ID)
    : [];
  const visibleClassAssignments = assignmentFilter === "homeroom" ? [] : selectedClassAssignments;
  const totalHomeroomAssignments = classes.filter((schoolClass) => Boolean(schoolClass.HomeroomTeacherID)).length;
  const majorCounts = majors.map((major) => ({
    major,
    count: classes.filter((schoolClass) => schoolClass.MajorID === major.ID).length,
  }));

  function openEditModal(schoolClass: Class) {
    setEditingClass(schoolClass);
    setForm({
      name: schoolClass.ClassName,
      majorId: schoolClass.MajorID == null ? "" : String(schoolClass.MajorID),
      homeroomTeacherId: schoolClass.HomeroomTeacherID ?? "",
    });
    setFormErrors({});
    setIsModalOpen(true);
  }

  function toggleGenerateMajor(majorID: string) {
    setGenerateMajorIds((current) => current.includes(majorID)
      ? current.filter((id) => id !== majorID)
      : [...current, majorID]);
    setGenerateError("");
  }

  function toggleGenerateLevel(level: string) {
    setGenerateLevels((current) => current.includes(level)
      ? current.filter((item) => item !== level)
      : [...current, level]);
    setGenerateError("");
  }

  async function handleGenerateClasses(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isGeneratingClasses) return;

    const targetCount = Number(generateTargetCount);
    if (generateMajorIds.length === 0) {
      setGenerateError("Pilih minimal satu jurusan.");
      return;
    }
    if (generateLevels.length === 0) {
      setGenerateError("Pilih minimal satu tingkat kelas.");
      return;
    }
    if (!Number.isInteger(targetCount) || targetCount < 1 || targetCount > 20) {
      setGenerateError("Jumlah rombel harus berupa bilangan bulat antara 1 dan 20.");
      return;
    }

    setIsGeneratingClasses(true);
    setGenerateError("");
    setClassGenerationResult(null);
    try {
      const result = await apiFetch<ClassGenerationResult>("/api/admin/classes/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          major_ids: generateMajorIds.map(Number),
          levels: generateLevels,
          target_count: targetCount,
        }),
      });
      setClassGenerationResult(result);
      setIsGenerateModalOpen(false);
      await loadData();
    } catch (error) {
      setGenerateError(getErrorMessage(error, "Generate kelas gagal. Silakan coba kembali."));
    } finally {
      setIsGeneratingClasses(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedName = form.name.trim();
    const errors: ClassFormErrors = {};
    if (!normalizedName) errors.name = "Nama kelas wajib diisi.";
    if (!form.majorId) errors.majorId = "Pilih jurusan untuk kelas ini.";
    if (!editingClass) errors.request = "Pembuatan kelas manual tidak tersedia.";
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsSaving(true);
    const body = {
      class_name: normalizedName,
      major_id: Number(form.majorId),
      homeroom_teacher_id: form.homeroomTeacherId || null,
    };

    try {
      await apiFetch(`/api/admin/classes/${editingClass!.ID}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      setIsModalOpen(false);
      await loadData();
    } catch (error) {
      setFormErrors({ request: getErrorMessage(error, "Kelas gagal disimpan.") });
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (!deletingClass || !studentsLoaded || studentCount(deletingClass.ID) > 0) return;

    setIsDeleting(true);
    setPageError("");
    try {
      await apiFetch(`/api/admin/classes/${deletingClass.ID}`, { method: "DELETE" });
      setDeletingClass(null);
      await loadData();
    } catch (error) {
      setPageError(getErrorMessage(error, "Kelas gagal dihapus."));
    } finally {
      setIsDeleting(false);
    }
  }

  function openAddStudent(classId: string) {
    setEditingStudent(null);
    setStudentForm({ ...emptyStudentForm, classId });
    setStudentFormError("");
    setIsStudentModalOpen(true);
    setSelectedClass(null);
  }

  function openEditStudent(student: ManagedStudent) {
    setEditingStudent(student);
    setStudentForm({
      name: student.Name,
      email: student.Email,
      password: "",
      nisnNip: student.NISN_NIP ?? "",
      nis: student.NIS ?? "",
      tempatLahir: student.TempatLahir ?? "",
      tanggalLahir: student.TanggalLahir?.slice(0, 10) ?? "",
      jenisKelamin: student.JenisKelamin ?? "",
      classId: student.ClassID == null ? "" : String(student.ClassID),
    });
    setStudentFormError("");
    setIsStudentModalOpen(true);
  }

  async function handleSaveStudent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!studentForm.name.trim()) {
      setStudentFormError("Nama lengkap wajib diisi.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(studentForm.email.trim())) {
      setStudentFormError("Masukkan alamat email yang valid.");
      return;
    }
    if (!editingStudent && !studentForm.password.trim()) {
      setStudentFormError("Password wajib diisi.");
      return;
    }

    setIsSavingStudent(true);
    setStudentFormError("");
    try {
      const body = {
        name: studentForm.name.trim(),
        email: studentForm.email.trim(),
        role_id: 3,
        nisn_nip: studentForm.nisnNip.trim(),
        nis: studentForm.nis.trim(),
        tempat_lahir: studentForm.tempatLahir.trim(),
        tanggal_lahir: studentForm.tanggalLahir,
        jenis_kelamin: studentForm.jenisKelamin,
        specialty: "",
        class_id: studentForm.classId ? Number(studentForm.classId) : null,
        ...(studentForm.password ? { password: studentForm.password } : {}),
      };
      await apiFetch(
        editingStudent ? `/api/admin/users/${encodeURIComponent(editingStudent.ID)}` : "/api/admin/users",
        {
          method: editingStudent ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      setIsStudentModalOpen(false);
      setStudentForm(emptyStudentForm);
      setEditingStudent(null);
      setStudentFormError("");
      await loadData();
    } catch (error) {
      setStudentFormError(getErrorMessage(error, "Data siswa gagal disimpan."));
    } finally {
      setIsSavingStudent(false);
    }
  }

  function openClassAssignment(student: ManagedStudent) {
    setClassAssignmentStudent(student);
    setClassAssignmentId(student.ClassID == null ? "" : String(student.ClassID));
    setPageError("");
  }

  async function handleAssignClass(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!classAssignmentStudent) return;
    setIsAssigningClass(true);
    setPageError("");
    try {
      await apiFetch(`/api/admin/students/${encodeURIComponent(classAssignmentStudent.ID)}/class`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ class_id: classAssignmentId ? Number(classAssignmentId) : null }),
      });
      setClassAssignmentStudent(null);
      await loadData();
    } catch (error) {
      setPageError(getErrorMessage(error, "Penempatan kelas siswa gagal diperbarui."));
    } finally {
      setIsAssigningClass(false);
    }
  }

  async function handleExportStudents() {
    if (filteredStudentRows.length === 0) return;
    setIsExportingStudents(true);
    setPageError("");
    try {
      await exportTablePdf({
        title: "Data Siswa",
        fileName: "data-siswa.pdf",
        columns: ["Nama", "Email", "NIS", "Kelas", "Jurusan"],
        rows: filteredStudentRows.map(({ student, className, majorName }) => [
          student.Name,
          student.Email,
          student.NIS || "-",
          className,
          majorName,
        ]),
      });
    } catch (error) {
      setPageError(getErrorMessage(error, "PDF gagal dibuat."));
    } finally {
      setIsExportingStudents(false);
    }
  }

  function toggleCurrentPageSelection() {
    setSelectedStudentIds((current) => {
      const next = new Set(current);
      if (isCurrentPageSelected) {
        visibleStudentRows.forEach(({ student }) => next.delete(student.ID));
      } else {
        visibleStudentRows.forEach(({ student }) => next.add(student.ID));
      }
      return next;
    });
  }

  function toggleStudentSelection(studentID: string) {
    setSelectedStudentIds((current) => {
      const next = new Set(current);
      if (next.has(studentID)) next.delete(studentID);
      else next.add(studentID);
      return next;
    });
  }

  function openBulkMoveModal() {
    setBulkMoveClassId("");
    setBulkMoveError("");
    setIsBulkMoveModalOpen(true);
  }

  async function handleBulkMove() {
    if (isBulkMoving) return;
    if (selectedStudentIds.size === 0) {
      setBulkMoveError("Pilih minimal satu siswa untuk dipindahkan.");
      return;
    }
    if (!bulkMoveClassId) {
      setBulkMoveError("Pilih kelas tujuan terlebih dahulu.");
      return;
    }

    setIsBulkMoving(true);
    setBulkMoveError("");
    setBulkMoveSuccess("");
    try {
      const result = await apiFetch<{ message: string; moved_count: number }>(
        "/api/admin/student-class-assignments/bulk",
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            student_ids: Array.from(selectedStudentIds),
            class_id: Number(bulkMoveClassId),
          }),
        },
      );
      setSelectedStudentIds(new Set());
      setIsBulkMoveModalOpen(false);
      setBulkMoveClassId("");
      setBulkMoveSuccess(`${result.moved_count} siswa berhasil dipindahkan.`);
      await loadData();
    } catch (error) {
      setBulkMoveError(getErrorMessage(error, "Pemindahan siswa gagal. Silakan coba kembali."));
    } finally {
      setIsBulkMoving(false);
    }
  }

  function openClassDetail(schoolClass: Class) {
    setSelectedClass(schoolClass);
    setStudentSearch("");
    setStudentStatusFilter("all");
    setAssignmentFilter("all");
    setStudentFormError("");
  }

  function studentCount(classId: number): number {
    return students.filter((student) => student.ClassID === classId).length;
  }

  const selectedClassTeacher = selectedClass
    ? selectedClass.HomeroomTeacher?.Name ?? teachers.find((teacher) => teacher.ID === selectedClass.HomeroomTeacherID)?.Name
    : undefined;
  const selectedClassMajor = selectedClass
    ? selectedClass.Major ?? majorsById.get(selectedClass.MajorID ?? 0)
    : undefined;

  return (
    <div className="mx-auto max-w-[1440px]">
      <PageHeader
        actions={activeTab === "students" ? (
          <div className="flex flex-wrap gap-2">
            <button
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-brand/30 bg-white px-4 text-sm font-semibold text-brand-dark transition hover:bg-brand/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50"
              disabled={filteredStudentRows.length === 0 || isExportingStudents}
              onClick={() => void handleExportStudents()}
              type="button"
            >
              <span className="size-[18px]"><svg aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12M7 10l5 5 5-5M4 17v4h16v-4" /></svg></span>
              {isExportingStudents ? "Menyiapkan PDF..." : "Export PDF"}
            </button>
          </div>
        ) : (
          <button
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50"
            disabled={isLoading || majors.length === 0 || isGeneratingClasses}
            onClick={() => {
              setGenerateMajorIds([]);
              setGenerateLevels([]);
              setGenerateTargetCount("2");
              setGenerateError("");
              setClassGenerationResult(null);
              setIsGenerateModalOpen(true);
            }}
            type="button"
          >
            <span className="size-[18px]"><AddIcon /></span>
            Generate Kelas Otomatis
          </button>
        )}
        description="Kelola data siswa, kelas, jurusan, wali kelas, dan penugasan akademik."
        eyebrow="Administrasi akademik"
        title="Manajemen Kelas"
      />

      {pageError && (
        <p className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {pageError}
        </p>
      )}
      {bulkMoveSuccess && (
        <p className="mb-5 rounded-lg border border-brand/20 bg-brand/5 px-4 py-3 text-sm text-brand-dark" role="status">
          {bulkMoveSuccess}
        </p>
      )}
      {activeTab === "classes" && classGenerationResult && (
        <section className="mb-5 rounded-2xl border border-brand/20 bg-white p-5 shadow-sm shadow-ink/5 sm:p-6" aria-live="polite">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[.16em] text-brand">Hasil generate kelas</p>
              <h2 className="mt-1 font-[family-name:var(--font-fraunces)] text-xl font-semibold text-ink">
                {classGenerationResult.created_count} kelas berhasil dibuat
              </h2>
            </div>
            <button
              aria-label="Tutup ringkasan hasil generate kelas"
              className="grid size-9 place-items-center rounded-lg border border-line text-muted transition hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              onClick={() => setClassGenerationResult(null)}
              type="button"
            >
              <svg aria-hidden="true" className="size-4" fill="none" viewBox="0 0 24 24">
                <path d="m18 6-12 12M6 6l12 12" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" />
              </svg>
            </button>
          </div>
          {classGenerationResult.created_count === 0 && (
            <p className="mt-3 rounded-lg border border-brand/15 bg-brand/5 px-3.5 py-3 text-sm text-brand-dark">
              {classGenerationResult.processed_count > 0
                ? "Tidak ada kelas baru yang perlu dibuat pada kombinasi yang diproses karena jumlah kelas yang tersedia sudah memenuhi atau melebihi target."
                : "Tidak ada kelas yang dibuat karena semua kombinasi pilihan dilewati. Periksa alasan peringatan di bawah."}
            </p>
          )}
          {classGenerationResult.created_classes.length > 0 && (
            <div className="mt-4">
              <h3 className="text-sm font-semibold text-ink">Kelas baru</h3>
              <ul className="mt-2 flex flex-wrap gap-2">
                {classGenerationResult.created_classes.map((schoolClass) => (
                  <li
                    className="rounded-full border border-brand/15 bg-brand/5 px-3 py-1.5 text-sm font-medium text-brand-dark"
                    key={`${schoolClass.major_id}-${schoolClass.class_name}`}
                  >
                    {schoolClass.class_name}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {classGenerationResult.processed_combinations.length > 0 && (
            <div className="mt-4">
              <h3 className="text-sm font-semibold text-ink">Ringkasan kombinasi diproses</h3>
              <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                {classGenerationResult.processed_combinations.map((combination) => (
                  <li
                    className="rounded-xl border border-line/80 bg-surface/60 px-3.5 py-3 text-sm"
                    key={`${combination.major_id}-${combination.level}`}
                  >
                    <span className="font-semibold text-ink">{combination.level} {combination.major_name}</span>
                    <span className="mt-1 block text-muted">
                      {combination.existing_count} tersedia · target {combination.target_count} · {combination.created_count} dibuat
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {classGenerationResult.skipped_combinations.length > 0 && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
              <h3 className="text-sm font-semibold text-amber-900">
                {classGenerationResult.skipped_count} kombinasi dilewati
              </h3>
              <ul className="mt-2 space-y-2">
                {classGenerationResult.skipped_combinations.map((combination, index) => (
                  <li className="text-sm text-amber-900" key={`${combination.major_id}-${combination.level}-${index}`}>
                    <span className="font-semibold">{combination.level} {combination.major_name}:</span> {combination.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      <div aria-label="Bagian manajemen kelas" className="mb-5 flex flex-wrap gap-2 border-b border-line">
        {([
          { id: "classes", label: "Manajemen Kelas" },
          { id: "students", label: "Daftar Siswa" },
        ] as const).map((tab) => (
          <button
            aria-pressed={activeTab === tab.id}
            className={`min-h-11 border-b-2 px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${activeTab === tab.id ? "border-brand text-brand-dark" : "border-transparent text-muted hover:text-ink"}`}
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            type="button"
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "students" ? (
        <section className="overflow-hidden rounded-2xl border border-line/80 bg-white shadow-sm shadow-ink/5">
          <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-2 xl:grid-cols-[minmax(240px,1fr)_220px_250px] sm:p-5">
            <SearchInput
              label="Cari nama atau NIS"
              onChange={(value) => {
                setStudentSearch(value);
                setStudentPage(1);
                setSelectedStudentIds(new Set());
              }}
              placeholder="Cari nama atau NIS..."
              value={studentSearch}
            />
            <label className="block">
              <span className="sr-only">Filter jurusan siswa</span>
              <select className="h-11 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15" onChange={(event) => {
                setStudentMajorFilter(event.target.value);
                setStudentClassFilter("");
                setStudentPage(1);
                setSelectedStudentIds(new Set());
              }} value={studentMajorFilter}>
                <option value="">Semua jurusan</option>
                {majors.map((major) => <option key={major.ID} value={major.ID}>{major.MajorName}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="sr-only">Filter kelas siswa</span>
              <select className="h-11 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15" onChange={(event) => {
                setStudentClassFilter(event.target.value);
                setStudentPage(1);
                setSelectedStudentIds(new Set());
              }} value={studentClassFilter}>
                <option value="">Semua kelas</option>
                {studentClassGroups.map((group) => (
                  <optgroup key={group.level} label={`Tingkat ${group.level}`}>
                    {group.classes.map((schoolClass) => <option key={schoolClass.ID} value={schoolClass.ID}>{schoolClass.ClassName}</option>)}
                  </optgroup>
                ))}
                <option value={UNASSIGNED_CLASS}>Tanpa kelas</option>
              </select>
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/80 bg-gradient-to-r from-brand/5 via-surface to-white px-4 py-3 sm:px-5">
            <p className="text-sm font-semibold text-ink">
              {filteredStudentRows.length.toLocaleString("id-ID")} siswa
              <span aria-hidden="true" className="mx-2 text-muted">·</span>
              {filteredStudentClassCount.toLocaleString("id-ID")} kelas
            </p>
            <p className="text-xs text-muted">Hasil sesuai filter saat ini</p>
          </div>
          {selectedStudentIds.size > 0 && (
            <div className="flex flex-col gap-3 border-b border-line bg-brand/5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <p className="text-sm font-semibold text-brand-dark" aria-live="polite">
                {selectedStudentIds.size.toLocaleString("id-ID")} siswa dipilih
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  className="min-h-10 rounded-lg border border-line bg-white px-3.5 text-sm font-semibold text-ink transition hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                  onClick={() => setSelectedStudentIds(new Set())}
                  type="button"
                >
                  Batalkan Pilihan
                </button>
                <button
                  className="min-h-10 rounded-lg bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={isBulkMoving}
                  onClick={openBulkMoveModal}
                  type="button"
                >
                  Pindahkan Siswa
                </button>
              </div>
            </div>
          )}
          {isLoading ? (
            <div className="p-5"><TableSkeleton columns={5} rows={8} /></div>
          ) : filteredStudentRows.length === 0 ? (
            <EmptyState
              description={students.length === 0 ? "Belum ada akun siswa yang terdaftar." : "Ubah kata pencarian atau filter untuk melihat siswa lainnya."}
              icon={<svg aria-hidden="true" className="size-6" fill="none" viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.8" stroke="currentColor" strokeWidth="1.7" /><path d="m16 16 4.5 4.5" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" /></svg>}
              title={students.length === 0 ? "Belum ada data siswa" : "Tidak ada siswa ditemukan"}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] border-collapse text-left">
                <thead className="bg-gradient-to-r from-brand/10 via-brand/5 to-surface">
                  <tr className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
                    <th className="w-12 px-4 py-3.5">
                      <input
                        aria-label="Pilih semua siswa di halaman ini"
                        checked={isCurrentPageSelected}
                        className="size-4 cursor-pointer rounded border-line accent-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                        disabled={visibleStudentRows.length === 0}
                        onChange={toggleCurrentPageSelection}
                        ref={selectCurrentPageRef}
                        type="checkbox"
                      />
                    </th>
                    <th className="px-5 py-3.5">Nama dan Email</th><th className="px-5 py-3.5">NIS</th><th className="px-5 py-3.5">Kelas</th><th className="px-5 py-3.5">Jurusan</th><th className="px-5 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {visibleStudentRows.map(({ student, className, majorName }) => (
                    <tr className="transition-colors hover:bg-brand/5" key={student.ID}>
                      <td className="px-4 py-4">
                        <input
                          aria-label={`Pilih ${student.Name}`}
                          checked={selectedStudentIds.has(student.ID)}
                          className="size-4 cursor-pointer rounded border-line accent-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                          onChange={() => toggleStudentSelection(student.ID)}
                          type="checkbox"
                        />
                      </td>
                      <td className="px-5 py-4">
                        <p className="text-sm font-semibold text-ink">{student.Name}</p>
                        <p className="mt-0.5 text-xs text-muted">{student.Email}</p>
                      </td>
                      <td className="px-5 py-4 text-sm text-muted">{student.NIS || "-"}</td>
                      <td className="px-5 py-4 text-sm text-ink">{className}</td>
                      <td className="px-5 py-4 text-sm text-muted">{majorName}</td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-2">
                          <button className="min-h-9 rounded-lg border border-line px-3 text-xs font-semibold text-ink transition hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand" onClick={() => setStudentDetail(student)} type="button">Detail</button>
                          <button className="min-h-9 rounded-lg border border-brand/30 px-3 text-xs font-semibold text-brand-dark transition hover:bg-brand/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand" onClick={() => openEditStudent(student)} type="button">Edit data</button>
                          <button className="min-h-9 rounded-lg border border-brand/30 px-3 text-xs font-semibold text-brand-dark transition hover:bg-brand/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand" onClick={() => openClassAssignment(student)} type="button">Atur kelas</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {!isLoading && filteredStudentRows.length > 0 && (
            <Pagination onPageChange={setStudentPage} page={safeStudentPage} pageSize={studentPageSize} total={filteredStudentRows.length} />
          )}
        </section>
      ) : (
      <>
      <section aria-label="Ringkasan dan distribusi kelas" className="mb-5 grid gap-5 xl:grid-cols-[minmax(0,1.05fr)_minmax(360px,.95fr)]">
        <div className="grid grid-cols-2 gap-3">
          {[
            { label: "Total kelas", value: classes.length, tone: "bg-brand text-white", note: "Seluruh rombongan belajar" },
            { label: "Total siswa terdaftar", value: students.length, tone: "bg-white text-ink", note: "Terdaftar pada sistem" },
            { label: "Wali kelas terisi", value: `${totalHomeroomAssignments}/${classes.length}`, tone: "bg-white text-ink", note: "Kelas dengan wali" },
            { label: "Jurusan dengan kelas", value: majorCounts.filter((item) => item.count > 0).length, tone: "bg-brand-dark text-white", note: "Jurusan terdata" },
          ].map((item) => (
            <article className={`flex min-h-36 flex-col justify-between rounded-2xl border border-line/70 p-4 shadow-sm sm:min-h-40 sm:p-5 ${item.tone}`} key={item.label}>
              <p className={`text-xs font-semibold uppercase tracking-[.1em] ${item.tone === "bg-white text-ink" ? "text-muted" : "text-white/70"}`}>{item.label}</p>
              <div>
                <p className="font-[family-name:var(--font-fraunces)] text-3xl font-semibold tabular-nums sm:text-4xl">{item.value}</p>
                <p className={`mt-1 text-xs ${item.tone === "bg-white text-ink" ? "text-muted" : "text-white/70"}`}>{item.note}</p>
              </div>
            </article>
          ))}
        </div>

        <section aria-label="Jumlah kelas per jurusan" className="rounded-2xl border border-line/80 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[.16em] text-brand">Sebaran rombongan belajar</p>
              <h2 className="mt-1 font-[family-name:var(--font-fraunces)] text-xl font-semibold text-ink">Kelas per Jurusan</h2>
            </div>
            <span aria-hidden="true" className="grid size-10 place-items-center rounded-2xl bg-brand/10 text-brand">
              <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19V5m0 14h16M8 15v-4m4 4V7m4 8v-6m4 6V4" /></svg>
            </span>
          </div>
          <div className="mt-5 space-y-3">
            {majorCounts.map(({ major, count }, index) => {
              const maxCount = Math.max(1, ...majorCounts.map((item) => item.count));
              return (
                <button
                  aria-pressed={majorFilter === String(major.ID)}
                  className="group w-full rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-brand/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                  key={major.ID}
                  onClick={() => {
                    setMajorFilter((current) => current === String(major.ID) ? "" : String(major.ID));
                    setCurrentPage(1);
                  }}
                  type="button"
                >
                  <span className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                    <span className="font-semibold text-ink">{major.MajorName}</span>
                    <span className="tabular-nums text-muted">{count} kelas</span>
                  </span>
                  <span className="block h-2 overflow-hidden rounded-full bg-brand/10">
                    <span className={`block h-full rounded-full transition-[width] duration-500 ${index % 2 ? "bg-brand-dark" : "bg-brand"}`} style={{ width: `${(count / maxCount) * 100}%` }} />
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </section>

      <section className="mb-5 flex flex-col gap-3 rounded-2xl border border-line/80 bg-white/90 p-4 shadow-sm sm:flex-row sm:flex-wrap sm:items-center sm:p-5">
        <label className="block w-full sm:w-auto">
          <span className="sr-only">Filter jurusan</span>
          <select
            className="h-11 w-full min-w-48 rounded-lg border border-line bg-white px-3 text-sm text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15"
            onChange={(event) => {
              setMajorFilter(event.target.value);
              setCurrentPage(1);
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
          <span className="sr-only">Filter tingkat</span>
          <select
            className="h-11 w-full min-w-36 rounded-lg border border-line bg-white px-3 text-sm text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15"
            onChange={(event) => {
              setLevelFilter(event.target.value as ClassLevel);
              setCurrentPage(1);
            }}
            value={levelFilter}
          >
            <option value="">Semua tingkat</option>
            {levels.map((level) => <option key={level} value={level}>{level}</option>)}
          </select>
        </label>
        <SearchInput
          label="Cari nama kelas"
          onChange={(value) => {
            setSearchTerm(value);
            setCurrentPage(1);
          }}
          placeholder="Cari nama kelas..."
          value={searchTerm}
        />
      </section>

      <section className="overflow-hidden rounded-2xl border border-line/80 bg-white shadow-sm shadow-ink/5">
        {isLoading ? (
          <div className="p-5"><TableSkeleton columns={6} rows={8} /></div>
        ) : filteredClasses.length === 0 ? (
          <EmptyState
            description={classes.length === 0 ? "Belum ada data kelas. Kelas standar dibuat melalui mekanisme sistem." : "Ubah filter atau kata pencarian untuk melihat kelas lainnya."}
            icon={<svg aria-hidden="true" className="size-6" fill="none" viewBox="0 0 24 24"><path d="M4 5.5h16v14H4zM8 5.5V3.8h8v1.7M8 10h8M8 14h5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" /></svg>}
            title={classes.length === 0 ? "Belum ada data kelas" : "Tidak ada kelas ditemukan"}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left">
              <thead className="bg-gradient-to-r from-brand/10 via-brand/5 to-surface">
                <tr className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
                  <th className="px-5 py-3.5">Kelas</th>
                  <th className="px-5 py-3.5">Jurusan</th>
                  <th className="px-5 py-3.5">Tingkat</th>
                  <th className="px-5 py-3.5">Wali Kelas</th>
                  <th className="px-5 py-3.5">Jumlah Siswa</th>
                  <th className="px-5 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {visibleClasses.map((schoolClass) => {
                  const major = schoolClass.MajorID == null
                    ? undefined
                    : majorsById.get(schoolClass.MajorID);
                  const teacher = schoolClass.HomeroomTeacher?.Name ?? teachers.find(
                    (item) => item.ID === schoolClass.HomeroomTeacherID,
                  )?.Name;

                  return (
                    <tr className="transition-colors hover:bg-brand/5" key={schoolClass.ID}>
                      <td className="px-5 py-4 text-sm font-semibold text-ink">{schoolClass.ClassName}</td>
                      <td className="px-5 py-4">
                        {major ? (
                          <div className="flex min-w-0 flex-col items-start gap-1">
                            <span className="inline-flex rounded-md bg-brand/10 px-2 py-0.5 text-[10px] font-bold text-brand-dark">
                              {major.MajorName}
                            </span>
                            <span className="max-w-64 text-xs leading-5 text-muted">
                              {majorFullName(major.MajorName)}
                            </span>
                          </div>
                        ) : <span className="text-sm text-muted">-</span>}
                      </td>
                      <td className="px-5 py-4 text-sm text-ink">{getClassLevel(schoolClass.ClassName)}</td>
                      <td className={`px-5 py-4 text-sm ${teacher ? "text-ink" : "italic text-muted"}`}>
                        {teacher || "Belum ditentukan"}
                      </td>
                      <td className="px-5 py-4 text-sm font-medium tabular-nums text-ink">
                        {studentCount(schoolClass.ID)}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-2">
                          <button
                            className="min-h-9 rounded-lg border border-brand/30 px-3 text-xs font-semibold text-brand-dark transition hover:bg-brand/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                            onClick={() => openClassDetail(schoolClass)}
                            type="button"
                          >
                            Lihat detail
                          </button>
                          <button
                            aria-label={`Edit kelas ${schoolClass.ClassName}`}
                            className="inline-flex size-9 items-center justify-center rounded-lg border border-line text-muted transition hover:border-brand/40 hover:bg-brand/5 hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                            onClick={() => openEditModal(schoolClass)}
                            title="Edit kelas"
                            type="button"
                          >
                            <span className="size-[17px]"><EditIcon /></span>
                          </button>
                          <button
                            aria-label={`Hapus kelas ${schoolClass.ClassName}`}
                            className="inline-flex size-9 items-center justify-center rounded-lg border border-line text-muted transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
                            disabled={!studentsLoaded || studentCount(schoolClass.ID) > 0}
                            onClick={() => {
                              setPageError("");
                              if (studentsLoaded && studentCount(schoolClass.ID) === 0) setDeletingClass(schoolClass);
                            }}
                            title={!studentsLoaded ? "Data siswa belum berhasil dimuat" : studentCount(schoolClass.ID) > 0 ? "Kelas yang digunakan siswa tidak dapat dihapus" : "Hapus kelas"}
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
        {!isLoading && filteredClasses.length > 0 && (
          <Pagination onPageChange={setCurrentPage} page={safePage} pageSize={pageSize} total={filteredClasses.length} />
        )}
      </section>
      </>
      )}

      {selectedClass && activeTab === "classes" && (
        <Modal
          maxWidth="max-w-5xl"
          onClose={() => setSelectedClass(null)}
          title={`Detail Kelas ${selectedClass.ClassName}`}
        >
          <div className="mt-6 max-h-[calc(100dvh-12rem)] space-y-6 overflow-y-auto overscroll-contain pr-1">
              <div className="flex flex-col justify-between gap-4 rounded-2xl border border-line/70 bg-gradient-to-r from-brand/10 via-surface to-white p-4 sm:flex-row sm:items-center">
                <div>
                  <p className="text-sm text-muted">{selectedClassMajor?.MajorName ?? "Jurusan belum ditentukan"}{selectedClassMajor ? ` · ${majorFullName(selectedClassMajor.MajorName)}` : ""}</p>
                  <h3 className="mt-1 font-[family-name:var(--font-fraunces)] text-xl font-semibold text-ink">{selectedClass.ClassName}</h3>
                </div>
                <div className="flex flex-wrap gap-2 text-sm">
                  <span className="rounded-lg border border-line bg-white px-3 py-2"><strong>{selectedClassStudents.length}</strong> siswa terdaftar</span>
                  <span className="rounded-lg border border-line bg-white px-3 py-2">Wali kelas: <strong>{selectedClassTeacher ?? "Belum ditentukan"}</strong></span>
                  <span className="rounded-lg border border-line bg-white px-3 py-2"><strong>{selectedClassAssignments.length}</strong> penugasan mapel</span>
                </div>
              </div>

              <section aria-label="Penugasan guru kelas">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                  <div>
                    <h3 className="text-base font-semibold text-ink">Guru Kelas & Penugasan</h3>
                    <p className="mt-1 text-sm text-muted">Ringkasan wali kelas dan guru mata pelajaran.</p>
                  </div>
                  <label className="block w-full sm:w-56">
                    <span className="sr-only">Filter jenis penugasan</span>
                    <select className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15" onChange={(event) => setAssignmentFilter(event.target.value as AssignmentFilter)} value={assignmentFilter}>
                      <option value="all">Semua penugasan</option>
                      <option value="homeroom">Wali kelas</option>
                      <option value="subject">Guru mata pelajaran</option>
                    </select>
                  </label>
                </div>
                <div className="mt-3 space-y-2">
                  {assignmentFilter !== "subject" && (
                    <article className="flex flex-col justify-between gap-2 rounded-lg border border-line p-3 sm:flex-row sm:items-center">
                      <span className="text-sm font-semibold text-ink">Wali kelas</span>
                      <span className="text-sm text-muted">{selectedClassTeacher ?? "Belum ditentukan"}</span>
                    </article>
                  )}
                  {assignmentFilter !== "homeroom" && visibleClassAssignments.map((assignment) => (
                    <article className="flex flex-col justify-between gap-2 rounded-lg border border-line p-3 sm:flex-row sm:items-center" key={assignment.ID}>
                      <span className="text-sm font-semibold text-ink">{assignment.Subject?.SubjectName ?? `Mata pelajaran #${assignment.SubjectID}`}</span>
                      <span className="text-sm text-muted">{assignment.Teacher?.Name ?? teachers.find((teacher) => teacher.ID === assignment.TeacherID)?.Name ?? "Guru belum ditentukan"}</span>
                    </article>
                  ))}
                  {assignmentFilter === "subject" && visibleClassAssignments.length === 0 && (
                    <p className="rounded-lg border border-dashed border-line p-4 text-sm text-muted">Belum ada guru mata pelajaran yang ditugaskan.</p>
                  )}
                </div>
              </section>

              <section>
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                  <div>
                    <h3 className="text-base font-semibold text-ink">Siswa Terdaftar</h3>
                    <p className="mt-1 text-sm text-muted">Cari siswa berdasarkan nama, email, atau NIS.</p>
                  </div>
                  <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand" onClick={() => openAddStudent(String(selectedClass.ID))} type="button">
                    <span className="size-4"><AddIcon /></span>
                    Tambah Siswa
                  </button>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px]">
                  <SearchInput label="Cari siswa di kelas" onChange={setStudentSearch} placeholder="Cari nama, email, atau NIS..." value={studentSearch} />
                  <label>
                    <span className="sr-only">Filter status siswa</span>
                    <select className="h-11 w-full rounded-lg border border-line bg-white px-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15" onChange={(event) => setStudentStatusFilter(event.target.value as StudentStatusFilter)} value={studentStatusFilter}>
                      <option value="all">Semua status</option>
                      <option value="active">Aktif</option>
                      <option value="inactive">Nonaktif</option>
                    </select>
                  </label>
                </div>
                <p className="mt-2 text-xs text-muted">Status siswa belum disediakan API; akun tanpa status ditampilkan sebagai Aktif.</p>
                <div className="mt-3 overflow-x-auto rounded-lg border border-line">
                  {filteredSelectedStudents.length === 0 ? (
                    <p className="p-5 text-center text-sm text-muted">{studentStatusFilter === "inactive" ? "Tidak ada data status nonaktif dari API." : "Tidak ada siswa yang cocok dengan pencarian."}</p>
                  ) : (
                    <table className="w-full min-w-[560px] text-left">
                      <thead className="bg-gradient-to-r from-brand/10 via-brand/5 to-surface">
                        <tr className="text-xs font-semibold uppercase tracking-wide text-muted">
                          <th className="px-4 py-3">Nama</th><th className="px-4 py-3">NIS</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {filteredSelectedStudents.map((student) => (
                          <tr className="transition-colors hover:bg-brand/5" key={student.ID}>
                            <td className="px-4 py-3 text-sm font-medium text-ink">{student.Name}</td>
                            <td className="px-4 py-3 text-sm text-muted">{student.NIS ?? "-"}</td>
                            <td className="px-4 py-3 text-sm text-muted">{student.Email}</td>
                            <td className="px-4 py-3"><span className="rounded-full bg-brand/10 px-2.5 py-1 text-xs font-semibold text-brand-dark">Aktif</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </section>
              <div className="flex justify-end border-t border-line pt-4">
                <button className="min-h-10 rounded-lg border border-line px-4 text-sm font-semibold text-ink hover:bg-surface" onClick={() => setSelectedClass(null)} type="button">Tutup detail</button>
              </div>
          </div>
        </Modal>
      )}

      {isBulkMoveModalOpen && (
        <Modal
          maxWidth="max-w-lg"
          onClose={() => {
            if (!isBulkMoving) setIsBulkMoveModalOpen(false);
          }}
          title="Pindahkan Siswa Massal"
        >
          <div className="mt-6 space-y-5">
            <p className="rounded-xl border border-brand/15 bg-brand/5 px-4 py-3 text-sm text-brand-dark">
              Anda akan memindahkan <strong>{selectedStudentIds.size.toLocaleString("id-ID")} siswa</strong> ke satu kelas tujuan.
            </p>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-ink">Kelas tujuan</span>
              <select
                className="h-11 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                disabled={isBulkMoving}
                onChange={(event) => {
                  setBulkMoveClassId(event.target.value);
                  setBulkMoveError("");
                }}
                value={bulkMoveClassId}
              >
                <option value="">Pilih kelas tujuan</option>
                {[...classes]
                  .sort((left, right) => left.ClassName.localeCompare(right.ClassName, "id"))
                  .map((schoolClass) => (
                    <option key={schoolClass.ID} value={schoolClass.ID}>{schoolClass.ClassName}</option>
                  ))}
              </select>
            </label>
            {bulkMoveError && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700" role="alert">
                {bulkMoveError}
              </p>
            )}
            <div className="flex justify-end gap-3 border-t border-line pt-4">
              <button
                className="min-h-11 rounded-lg border border-line px-4 text-sm font-semibold text-ink transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isBulkMoving}
                onClick={() => setIsBulkMoveModalOpen(false)}
                type="button"
              >
                Batal
              </button>
              <button
                className="min-h-11 rounded-lg bg-brand px-5 text-sm font-semibold text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isBulkMoving}
                onClick={() => void handleBulkMove()}
                type="button"
              >
                {isBulkMoving ? "Memindahkan..." : "Konfirmasi Pemindahan"}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {studentDetail && (
        <Modal maxWidth="max-w-2xl" onClose={() => setStudentDetail(null)} title="Informasi Lengkap Siswa">
          <div className="mt-6 space-y-5">
            <div className="rounded-2xl border border-line/70 bg-gradient-to-r from-brand/10 via-surface to-white p-5">
              <p className="text-[10px] font-bold uppercase tracking-[.14em] text-brand">Profil siswa</p>
              <h2 className="mt-1 font-[family-name:var(--font-fraunces)] text-2xl font-semibold text-ink">{studentDetail.Name}</h2>
              <p className="mt-1 text-sm text-muted">{studentDetail.Email}</p>
            </div>
            <dl className="grid gap-3 sm:grid-cols-2">
              {[
                ["NIS", studentDetail.NIS || "-"],
                ["NISN", studentDetail.NISN_NIP || "-"],
                ["Kelas", classes.find((item) => item.ID === studentDetail.ClassID)?.ClassName ?? "Tanpa kelas"],
                ["Jurusan", majorsById.get(classes.find((item) => item.ID === studentDetail.ClassID)?.MajorID ?? 0)?.MajorName ?? "-"],
                ["Tempat lahir", studentDetail.TempatLahir || "-"],
                ["Tanggal lahir", studentDetail.TanggalLahir ? new Date(studentDetail.TanggalLahir).toLocaleDateString("id-ID") : "-"],
                ["Jenis kelamin", studentDetail.JenisKelamin || "-"],
              ].map(([label, value]) => (
                <div className="rounded-xl border border-line/80 bg-white p-3.5" key={label}>
                  <dt className="text-xs font-medium text-muted">{label}</dt>
                  <dd className="mt-1 text-sm font-semibold text-ink">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="flex justify-end border-t border-line pt-4">
              <button className="min-h-10 rounded-lg border border-line px-4 text-sm font-semibold text-ink hover:bg-surface" onClick={() => setStudentDetail(null)} type="button">Tutup</button>
            </div>
          </div>
        </Modal>
      )}

      {isStudentModalOpen && (
        <Modal
          maxWidth="max-w-3xl"
          onClose={() => {
            if (!isSavingStudent) setIsStudentModalOpen(false);
          }}
          title={editingStudent ? "Edit Identitas Siswa" : "Tambah Siswa"}
        >
          <form className="mt-6 space-y-5" noValidate onSubmit={handleSaveStudent}>
            {editingStudent && (
              <p className="rounded-lg border border-brand/15 bg-brand/5 px-3 py-2.5 text-sm text-brand-dark">
                Email akun hanya dapat diubah dari Manajemen Pengguna. Atur penempatan kelas melalui aksi Atur kelas.
              </p>
            )}
            <StudentFormFields
              canManageCredentials={!editingStudent}
              classes={classes}
              errors={{}}
              idPrefix="class-student"
              isEditing={editingStudent !== null}
              onChange={(field, value) => setStudentForm((current) => ({ ...current, [field]: value }))}
              showClassField={!editingStudent}
              values={studentForm}
            />
            {studentFormError && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700" role="alert">{studentFormError}</p>}
            <div className="flex justify-end gap-3 border-t border-line pt-4">
              <button className="min-h-11 rounded-lg border border-line px-4 text-sm font-semibold text-ink hover:bg-surface disabled:opacity-60" disabled={isSavingStudent} onClick={() => setIsStudentModalOpen(false)} type="button">Batal</button>
              <button className="min-h-11 rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60" disabled={isSavingStudent} type="submit">{isSavingStudent ? "Menyimpan..." : editingStudent ? "Simpan Perubahan" : "Tambah Siswa"}</button>
            </div>
          </form>
        </Modal>
      )}

      {classAssignmentStudent && (
        <Modal maxWidth="max-w-lg" onClose={() => {
          if (!isAssigningClass) setClassAssignmentStudent(null);
        }} title="Atur Kelas Siswa">
          <form className="mt-6 space-y-5" noValidate onSubmit={handleAssignClass}>
            <p className="text-sm text-muted">Pilih kelas untuk {classAssignmentStudent.Name}. Pilih Tanpa kelas untuk melepas penempatan saat ini.</p>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-ink">Kelas</span>
              <select className="h-11 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15" onChange={(event) => setClassAssignmentId(event.target.value)} value={classAssignmentId}>
                <option value="">Tanpa kelas</option>
                {[...classes].sort((left, right) => left.ClassName.localeCompare(right.ClassName, "id")).map((schoolClass) => (
                  <option key={schoolClass.ID} value={schoolClass.ID}>{schoolClass.ClassName}</option>
                ))}
              </select>
            </label>
            <div className="flex justify-end gap-3 border-t border-line pt-4">
              <button className="min-h-11 rounded-lg border border-line px-4 text-sm font-semibold text-ink hover:bg-surface disabled:opacity-60" disabled={isAssigningClass} onClick={() => setClassAssignmentStudent(null)} type="button">Batal</button>
              <button className="min-h-11 rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60" disabled={isAssigningClass} type="submit">{isAssigningClass ? "Menyimpan..." : "Simpan Kelas"}</button>
            </div>
          </form>
        </Modal>
      )}

      {isGenerateModalOpen && (
        <Modal
          maxWidth="max-w-2xl"
          onClose={() => {
            if (!isGeneratingClasses) setIsGenerateModalOpen(false);
          }}
          title="Generate Kelas Otomatis"
        >
          <form className="mt-6 space-y-5" noValidate onSubmit={(event) => void handleGenerateClasses(event)}>
            <fieldset>
              <legend className="mb-2 text-sm font-semibold text-ink">Pilih jurusan</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {majors.map((major) => {
                  const majorID = String(major.ID);
                  const isSelected = generateMajorIds.includes(majorID);
                  return (
                    <label
                      className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 transition focus-within:ring-2 focus-within:ring-brand/20 ${isSelected ? "border-brand/40 bg-brand/5" : "border-line bg-white hover:bg-surface"}`}
                      key={major.ID}
                    >
                      <input
                        checked={isSelected}
                        className="mt-0.5 size-4 shrink-0 accent-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                        disabled={isGeneratingClasses}
                        onChange={() => toggleGenerateMajor(majorID)}
                        type="checkbox"
                      />
                      <span className="text-sm">
                        <span className="block font-semibold text-ink">{major.MajorName}</span>
                        <span className="mt-0.5 block text-xs text-muted">{majorFullName(major.MajorName)}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <fieldset>
              <legend className="mb-2 text-sm font-semibold text-ink">Pilih tingkat</legend>
              <div className="grid grid-cols-3 gap-2">
                {levels.map((level) => {
                  const isSelected = generateLevels.includes(level);
                  return (
                    <label
                      className={`flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition focus-within:ring-2 focus-within:ring-brand/20 ${isSelected ? "border-brand/40 bg-brand/5 text-brand-dark" : "border-line bg-white text-ink hover:bg-surface"}`}
                      key={level}
                    >
                      <input
                        checked={isSelected}
                        className="size-4 accent-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                        disabled={isGeneratingClasses}
                        onChange={() => toggleGenerateLevel(level)}
                        type="checkbox"
                      />
                      Tingkat {level}
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <label className="block max-w-xs">
              <span className="mb-1.5 block text-sm font-semibold text-ink">Jumlah akhir rombel per kombinasi</span>
              <input
                className="h-11 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15"
                disabled={isGeneratingClasses}
                max={20}
                min={1}
                onChange={(event) => {
                  setGenerateTargetCount(event.target.value);
                  setGenerateError("");
                }}
                required
                type="number"
                value={generateTargetCount}
              />
              <span className="mt-1 block text-xs text-muted">Masukkan bilangan bulat antara 1 dan 20. Kelas yang sudah ada tidak akan dihapus.</span>
            </label>

            <section aria-label="Ringkasan konfigurasi generate" className="rounded-xl border border-brand/15 bg-brand/5 p-4">
              <h3 className="text-sm font-semibold text-brand-dark">Ringkasan pilihan</h3>
              {generateMajorIds.length > 0 && generateLevels.length > 0 && Number(generateTargetCount) > 0 ? (
                <>
                  <p className="mt-1.5 text-sm text-ink">
                    Target <strong>{generateTargetCount} rombel</strong> untuk {generateMajorIds.length * generateLevels.length} kombinasi jurusan dan tingkat:
                  </p>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {generateMajorIds.flatMap((majorID) => {
                      const major = majors.find((item) => String(item.ID) === majorID);
                      return major ? generateLevels.map((level) => (
                        <li className="rounded-full border border-brand/15 bg-white px-3 py-1 text-xs font-medium text-brand-dark" key={`${majorID}-${level}`}>
                          {level} {major.MajorName}
                        </li>
                      )) : [];
                    })}
                  </ul>
                </>
              ) : (
                <p className="mt-1.5 text-sm text-muted">Pilih minimal satu jurusan dan satu tingkat untuk melihat ringkasan konfigurasi.</p>
              )}
            </section>

            {generateError && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700" role="alert">
                {generateError}
              </p>
            )}

            <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
              <button
                className="min-h-11 rounded-lg border border-line px-4 text-sm font-semibold text-ink transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isGeneratingClasses}
                onClick={() => setIsGenerateModalOpen(false)}
                type="button"
              >
                Batal
              </button>
              <button
                className="min-h-11 rounded-lg bg-brand px-5 text-sm font-semibold text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isGeneratingClasses || generateMajorIds.length === 0 || generateLevels.length === 0}
                type="submit"
              >
                {isGeneratingClasses ? "Membuat kelas..." : "Generate Kelas"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {isModalOpen && (
        <Modal
          onClose={() => {
            if (!isSaving) setIsModalOpen(false);
          }}
          title="Edit Kelas"
        >
          <form className="mt-6 space-y-5" noValidate onSubmit={handleSubmit}>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="class-name">Nama Kelas</label>
              <input
                autoComplete="off"
                className="h-11 w-full rounded-lg border border-line px-3 text-sm outline-none transition placeholder:text-muted/70 focus:border-brand focus:ring-2 focus:ring-brand/15"
                id="class-name"
                onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                placeholder="Contoh: X PPLG 1"
                required
                value={form.name}
              />
              {formErrors.name && <p className="mt-1 text-xs text-red-600">{formErrors.name}</p>}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="class-major">Jurusan</label>
                <select
                  className="h-11 w-full rounded-lg border border-line bg-white px-3 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15"
                  id="class-major"
                  onChange={(event) => setForm((current) => ({ ...current, majorId: event.target.value }))}
                  required
                  value={form.majorId}
                >
                  <option value="">Pilih jurusan</option>
                  {majors.map((major) => (
                    <option key={major.ID} value={major.ID}>
                      {major.MajorName} · {majorFullName(major.MajorName)}
                    </option>
                  ))}
                </select>
                {formErrors.majorId && <p className="mt-1 text-xs text-red-600">{formErrors.majorId}</p>}
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="class-teacher">Wali Kelas (opsional)</label>
                <select
                  className="h-11 w-full rounded-lg border border-line bg-white px-3 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15"
                  id="class-teacher"
                  onChange={(event) => setForm((current) => ({ ...current, homeroomTeacherId: event.target.value }))}
                  value={form.homeroomTeacherId}
                >
                  <option value="">Belum ditentukan</option>
                  {sortedTeachers.map((teacher) => (
                    <option key={teacher.ID} value={teacher.ID}>{teacher.Name}</option>
                  ))}
                </select>
              </div>
            </div>
            {formErrors.request && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700" role="alert">
                {formErrors.request}
              </p>
            )}
            <div className="flex justify-end gap-3 border-t border-line pt-4">
              <button className="min-h-11 rounded-lg border border-line px-4 text-sm font-semibold text-ink transition hover:bg-surface disabled:opacity-60" disabled={isSaving} onClick={() => setIsModalOpen(false)} type="button">
                Batal
              </button>
              <button className="min-h-11 rounded-lg bg-brand px-5 text-sm font-semibold text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60" disabled={isSaving} type="submit">
                {isSaving ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      <ConfirmDialog
        isLoading={isDeleting}
        isOpen={deletingClass !== null}
        message={deletingClass ? `Kelas ${deletingClass.ClassName} akan dihapus. Tindakan ini tidak dapat dibatalkan.` : ""}
        onCancel={() => {
          if (!isDeleting) setDeletingClass(null);
        }}
        onConfirm={() => void handleDelete()}
        title="Hapus Kelas?"
      />
    </div>
  );
}

export default function AdminClassesPage() {
  return (
    <Suspense fallback={<ClassesLoadingFallback />}>
      <AdminClassesContent />
    </Suspense>
  );
}

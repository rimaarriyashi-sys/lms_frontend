"use client";

import { Suspense, useEffect, useMemo, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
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
  TeacherID: string;
  Teacher?: User;
  SubjectID: number;
  Subject?: Subject;
  ClassID: number;
  Class?: Class;
}

interface NewStudentForm {
  name: string;
  email: string;
  password: string;
  nis: string;
  nisn: string;
}

const emptyStudentForm: NewStudentForm = { name: "", email: "", password: "", nis: "", nisn: "" };

const emptyForm: ClassForm = { name: "", majorId: "", homeroomTeacherId: "" };
const pageSize = 12;
const levels: Exclude<ClassLevel, "">[] = ["X", "XI", "XII"];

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
  const [students, setStudents] = useState<User[]>([]);
  const [teachingAssignments, setTeachingAssignments] = useState<TeachingAssignment[]>([]);
  const [majorFilter, setMajorFilter] = useState(() => searchParams.get("jurusan") ?? "");
  const [levelFilter, setLevelFilter] = useState<ClassLevel>("");
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<Class | null>(null);
  const [form, setForm] = useState<ClassForm>(emptyForm);
  const [formErrors, setFormErrors] = useState<ClassFormErrors>({});
  const [isSaving, setIsSaving] = useState(false);
  const [deletingClass, setDeletingClass] = useState<Class | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [selectedClass, setSelectedClass] = useState<Class | null>(null);
  const [studentSearch, setStudentSearch] = useState("");
  const [studentStatusFilter, setStudentStatusFilter] = useState<StudentStatusFilter>("all");
  const [assignmentFilter, setAssignmentFilter] = useState<AssignmentFilter>("all");
  const [isAddingStudent, setIsAddingStudent] = useState(false);
  const [newStudent, setNewStudent] = useState<NewStudentForm>(emptyStudentForm);
  const [studentFormError, setStudentFormError] = useState("");
  const [isSavingStudent, setIsSavingStudent] = useState(false);

  async function loadData() {
    setIsLoading(true);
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

  function openAddModal() {
    setEditingClass(null);
    setForm(emptyForm);
    setFormErrors({});
    setIsModalOpen(true);
  }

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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedName = form.name.trim();
    const errors: ClassFormErrors = {};
    if (!normalizedName) errors.name = "Nama kelas wajib diisi.";
    if (!form.majorId) errors.majorId = "Pilih jurusan untuk kelas ini.";
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsSaving(true);
    const body = {
      class_name: normalizedName,
      major_id: Number(form.majorId),
      homeroom_teacher_id: form.homeroomTeacherId || null,
    };

    try {
      if (editingClass) {
        await apiFetch(`/api/admin/classes/${editingClass.ID}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      } else {
        await apiFetch("/api/admin/classes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      }
      setIsModalOpen(false);
      await loadData();
    } catch (error) {
      setFormErrors({ request: getErrorMessage(error, "Kelas gagal disimpan.") });
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (!deletingClass) return;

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

  async function handleAddStudent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedClass) return;
    if (!newStudent.name.trim() || !newStudent.email.trim() || !newStudent.password.trim()) {
      setStudentFormError("Nama, email, dan password wajib diisi.");
      return;
    }

    setIsSavingStudent(true);
    setStudentFormError("");
    try {
      await apiFetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newStudent.name.trim(),
          email: newStudent.email.trim(),
          password: newStudent.password,
          role_id: 3,
          nisn_nip: newStudent.nisn.trim(),
          nis: newStudent.nis.trim(),
          tempat_lahir: "",
          tanggal_lahir: "",
          jenis_kelamin: "",
          specialty: "",
          class_id: selectedClass.ID,
        }),
      });
      setIsAddingStudent(false);
      setNewStudent(emptyStudentForm);
      setStudentFormError("");
      await loadData();
    } catch (error) {
      setStudentFormError(getErrorMessage(error, "Siswa gagal ditambahkan."));
    } finally {
      setIsSavingStudent(false);
    }
  }

  function openClassDetail(schoolClass: Class) {
    setSelectedClass(schoolClass);
    setStudentSearch("");
    setStudentStatusFilter("all");
    setAssignmentFilter("all");
    setIsAddingStudent(false);
    setNewStudent(emptyStudentForm);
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
        actions={(
          <button
            className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-lg bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:self-auto"
            onClick={openAddModal}
            type="button"
          >
            <span className="size-[18px]"><AddIcon /></span>
            Tambah Kelas
          </button>
        )}
        description="Atur pembagian kelas, tingkat, jurusan, dan wali kelas."
        eyebrow="Administrasi akademik"
        title="Manajemen Kelas"
      />

      {pageError && (
        <p className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {pageError}
        </p>
      )}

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
            description={classes.length === 0 ? "Tambahkan kelas untuk mulai mengelola rombongan belajar." : "Ubah filter atau kata pencarian untuk melihat kelas lainnya."}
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
                            onClick={() => {
                              setPageError("");
                              setDeletingClass(schoolClass);
                            }}
                            title="Hapus kelas"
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

      {selectedClass && (
        <Modal
          maxWidth="max-w-5xl"
          onClose={() => {
            if (!isSavingStudent) {
              setSelectedClass(null);
              setIsAddingStudent(false);
            }
          }}
          title={isAddingStudent ? `Tambah Siswa · ${selectedClass.ClassName}` : `Detail Kelas ${selectedClass.ClassName}`}
        >
          {isAddingStudent ? (
            <form className="mt-6 space-y-4" noValidate onSubmit={handleAddStudent}>
              <p className="text-sm leading-6 text-muted">
                Akun siswa baru akan langsung terdaftar di kelas {selectedClass.ClassName}.
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="class-student-name">Nama lengkap</label>
                  <input autoComplete="name" className="h-11 w-full rounded-lg border border-line px-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15" id="class-student-name" onChange={(event) => setNewStudent((current) => ({ ...current, name: event.target.value }))} required value={newStudent.name} />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="class-student-email">Email</label>
                  <input autoComplete="email" className="h-11 w-full rounded-lg border border-line px-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15" id="class-student-email" onChange={(event) => setNewStudent((current) => ({ ...current, email: event.target.value }))} required type="email" value={newStudent.email} />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="class-student-password">Password</label>
                  <input autoComplete="new-password" className="h-11 w-full rounded-lg border border-line px-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15" id="class-student-password" onChange={(event) => setNewStudent((current) => ({ ...current, password: event.target.value }))} required type="password" value={newStudent.password} />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="class-student-nisn">NISN</label>
                  <input className="h-11 w-full rounded-lg border border-line px-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15" id="class-student-nisn" onChange={(event) => setNewStudent((current) => ({ ...current, nisn: event.target.value }))} value={newStudent.nisn} />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="class-student-nis">NIS</label>
                  <input className="h-11 w-full rounded-lg border border-line px-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15" id="class-student-nis" onChange={(event) => setNewStudent((current) => ({ ...current, nis: event.target.value }))} value={newStudent.nis} />
                </div>
              </div>
              {studentFormError && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700" role="alert">{studentFormError}</p>}
              <div className="flex justify-between gap-3 border-t border-line pt-4">
                <button className="min-h-11 rounded-lg border border-line px-4 text-sm font-semibold text-ink hover:bg-surface" disabled={isSavingStudent} onClick={() => { setIsAddingStudent(false); setStudentFormError(""); }} type="button">Kembali</button>
                <button className="min-h-11 rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60" disabled={isSavingStudent} type="submit">{isSavingStudent ? "Menyimpan..." : "Tambah Siswa"}</button>
              </div>
            </form>
          ) : (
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
                  <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand" onClick={() => { setNewStudent(emptyStudentForm); setStudentFormError(""); setIsAddingStudent(true); }} type="button">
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
          )}
        </Modal>
      )}

      {isModalOpen && (
        <Modal
          onClose={() => {
            if (!isSaving) setIsModalOpen(false);
          }}
          title={editingClass ? "Edit Kelas" : "Tambah Kelas"}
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

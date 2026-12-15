"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import ConfirmDialog from "@/components/admin/ConfirmDialog";
import EmptyState from "@/components/admin/EmptyState";
import Modal from "@/components/admin/Modal";
import PageHeader from "@/components/admin/PageHeader";
import SearchInput from "@/components/admin/SearchInput";
import TableSkeleton from "@/components/admin/TableSkeleton";
import { apiFetch, apiFetchList } from "@/lib/api";
import { majorFullName } from "@/lib/majors";
import type { Class, Major, Subject, User } from "@/types";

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

const selectClassName =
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

function MajorIcon() {
  return (
    <svg aria-hidden="true" className="size-6" fill="none" viewBox="0 0 24 24">
      <path d="M4 20V8l8-4 8 4v12M2.5 20h19M8 10v2M12 10v2M16 10v2M8 15v2M12 15v2M16 15v2" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
    </svg>
  );
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export default function AdminMajorsPage() {
  const [majors, setMajors] = useState<Major[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [students, setStudents] = useState<User[]>([]);
  const [teachers, setTeachers] = useState<User[]>([]);
  const [teachingAssignments, setTeachingAssignments] = useState<TeachingAssignment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMajor, setEditingMajor] = useState<Major | null>(null);
  const [majorName, setMajorName] = useState("");
  const [headTeacherId, setHeadTeacherId] = useState("");
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [deletingMajor, setDeletingMajor] = useState<Major | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [selectedMajor, setSelectedMajor] = useState<Major | null>(null);
  const [detailSearch, setDetailSearch] = useState("");
  const [detailStatusFilter, setDetailStatusFilter] = useState<StudentStatusFilter>("all");
  const [detailAssignmentFilter, setDetailAssignmentFilter] = useState<AssignmentFilter>("all");

  async function loadData() {
    setIsLoading(true);
    const [majorsResult, classesResult, usersResult, teachingResult] = await Promise.allSettled([
      apiFetchList<Major>("/api/admin/majors"),
      apiFetchList<Class>("/api/admin/classes"),
      apiFetchList<User>("/api/admin/users"),
      apiFetchList<TeachingAssignment>("/api/admin/teaching"),
    ]);

    const failures: string[] = [];
    if (majorsResult.status === "fulfilled") setMajors(majorsResult.value);
    else failures.push(getErrorMessage(majorsResult.reason, "Daftar jurusan gagal dimuat."));
    if (classesResult.status === "fulfilled") setClasses(classesResult.value);
    else failures.push(getErrorMessage(classesResult.reason, "Data kelas gagal dimuat."));
    if (usersResult.status === "fulfilled") {
      setStudents(usersResult.value.filter((user) => user.RoleID === 3));
      setTeachers(usersResult.value.filter((user) => user.RoleID === 2));
    } else {
      failures.push(getErrorMessage(usersResult.reason, "Data siswa gagal dimuat."));
    }
    if (teachingResult.status === "fulfilled") setTeachingAssignments(teachingResult.value);
    else failures.push(getErrorMessage(teachingResult.reason, "Data penugasan guru gagal dimuat."));

    setPageError(failures.join(" "));
    setIsLoading(false);
  }

  useEffect(() => {
    void Promise.resolve().then(() => loadData());
  }, []);

  const studentsByMajor = useMemo(() => {
    const classMajorById = new Map(
      classes.map((schoolClass) => [schoolClass.ID, schoolClass.MajorID]),
    );
    return majors.map((major) => {
      const majorClasses = classes.filter((schoolClass) => schoolClass.MajorID === major.ID);
      const majorClassIds = new Set(majorClasses.map((schoolClass) => schoolClass.ID));
      const studentCount = students.filter(
        (student) => student.ClassID != null &&
          classMajorById.get(student.ClassID) === major.ID && majorClassIds.has(student.ClassID),
      ).length;
      const homeroomCount = majorClasses.filter(
        (schoolClass) => Boolean(schoolClass.HomeroomTeacherID),
      ).length;

      return { major, classCount: majorClasses.length, studentCount, homeroomCount };
    });
  }, [classes, majors, students]);
  const selectedMajorClasses = selectedMajor
    ? classes.filter((schoolClass) => schoolClass.MajorID === selectedMajor.ID)
      .sort((left, right) => left.ClassName.localeCompare(right.ClassName, "id"))
    : [];
  const selectedMajorClassIds = new Set(selectedMajorClasses.map((schoolClass) => schoolClass.ID));
  const selectedMajorStudents = students.filter((student) =>
    student.ClassID != null && selectedMajorClassIds.has(student.ClassID),
  );
  const normalizedDetailSearch = detailSearch.trim().toLocaleLowerCase();
  const filteredMajorStudents = selectedMajorStudents.filter((student) => {
    const matchesSearch = student.Name.toLocaleLowerCase().includes(normalizedDetailSearch) ||
      student.Email.toLocaleLowerCase().includes(normalizedDetailSearch) ||
      (student.NIS ?? "").toLocaleLowerCase().includes(normalizedDetailSearch);
    return matchesSearch && detailStatusFilter !== "inactive";
  });
  const selectedMajorAssignments = teachingAssignments.filter((assignment) =>
    selectedMajorClassIds.has(assignment.ClassID),
  );
  const selectedMajorHomeroomTeachers = selectedMajorClasses.filter((schoolClass) =>
    Boolean(schoolClass.HomeroomTeacherID),
  );

  function openMajorDetail(major: Major) {
    setSelectedMajor(major);
    setDetailSearch("");
    setDetailStatusFilter("all");
    setDetailAssignmentFilter("all");
  }

  function openAddModal() {
    setEditingMajor(null);
    setMajorName("");
    setHeadTeacherId("");
    setFormError("");
    setIsModalOpen(true);
  }

  function openEditModal(major: Major) {
    setEditingMajor(major);
    setMajorName(major.MajorName);
    setHeadTeacherId(major.HeadTeacherID ?? "");
    setFormError("");
    setIsModalOpen(true);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedName = majorName.trim();
    if (!normalizedName) {
      setFormError("Nama atau kode jurusan wajib diisi.");
      return;
    }

    setIsSaving(true);
    setFormError("");
    try {
      const body = JSON.stringify({
        major_name: normalizedName,
        head_teacher_id: headTeacherId || null,
      });
      if (editingMajor) {
        await apiFetch(`/api/admin/majors/${editingMajor.ID}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body,
        });
      } else {
        await apiFetch("/api/admin/majors", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
        });
      }
      setIsModalOpen(false);
      await loadData();
    } catch (error) {
      setFormError(getErrorMessage(error, "Jurusan gagal disimpan."));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (!deletingMajor) return;

    setIsDeleting(true);
    setPageError("");
    try {
      await apiFetch(`/api/admin/majors/${deletingMajor.ID}`, { method: "DELETE" });
      setDeletingMajor(null);
      await loadData();
    } catch (error) {
      setPageError(getErrorMessage(error, "Jurusan gagal dihapus."));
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
            onClick={openAddModal}
            type="button"
          >
            <span className="size-[18px]"><AddIcon /></span>
            Tambah Jurusan
          </button>
        )}
        description="Kelola program keahlian dan pantau kelengkapan datanya."
        eyebrow="Administrasi akademik"
        title="Manajemen Jurusan"
      />

      {pageError && (
        <p className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {pageError}
        </p>
      )}

      {isLoading ? (
        <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <div className="rounded-2xl border border-line/80 bg-white p-5 shadow-sm shadow-ink/5" key={index}>
              <TableSkeleton columns={2} rows={3} />
            </div>
          ))}
        </section>
      ) : majors.length === 0 ? (
        <section className="rounded-2xl border border-line/80 bg-white shadow-sm shadow-ink/5">
          <EmptyState
            description="Tambahkan jurusan untuk mulai mengelola kelas dan data akademik sekolah."
            icon={<MajorIcon />}
            title="Belum ada data jurusan"
          />
        </section>
      ) : (
        <section aria-label="Daftar jurusan" className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {studentsByMajor.map(({ major, classCount, studentCount, homeroomCount }) => (
            <article
              className="group relative overflow-hidden rounded-2xl border border-line/80 bg-gradient-to-br from-white via-white to-brand/5 shadow-sm shadow-ink/5 transition-all duration-200 hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-[0_14px_34px_-24px_rgba(17,17,17,0.35)] motion-reduce:transform-none motion-reduce:transition-none"
              key={major.ID}
            >
              <div className="relative z-10 flex h-full flex-col p-5">
                <div className="flex items-start justify-between gap-4">
                  <span className="inline-flex min-h-8 items-center rounded-md bg-brand px-2.5 py-1 text-xs font-bold tracking-wide text-white">
                    {major.MajorName}
                  </span>
                  <div className="flex shrink-0 gap-1.5">
                    <button
                      aria-label={`Lihat detail jurusan ${major.MajorName}`}
                      className="grid size-9 place-items-center rounded-lg border border-brand/30 bg-white text-brand-dark transition-colors hover:bg-brand/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                      onClick={() => openMajorDetail(major)}
                      title="Lihat detail jurusan"
                      type="button"
                    >
                      <svg aria-hidden="true" className="size-[17px]" fill="none" viewBox="0 0 24 24">
                        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.7" />
                        <path d="M12 11v5M12 8h.01" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" />
                      </svg>
                    </button>
                    <button
                      aria-label={`Edit jurusan ${major.MajorName}`}
                      className="grid size-9 place-items-center rounded-lg border border-line bg-white text-muted transition-colors hover:border-brand/40 hover:bg-brand/5 hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                      onClick={() => openEditModal(major)}
                      title="Edit jurusan"
                      type="button"
                    >
                      <span className="size-[17px]"><EditIcon /></span>
                    </button>
                    <button
                      aria-label={`Hapus jurusan ${major.MajorName}`}
                      className="grid size-9 place-items-center rounded-lg border border-line bg-white text-muted transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
                      onClick={() => {
                        setPageError("");
                        setDeletingMajor(major);
                      }}
                      title="Hapus jurusan"
                      type="button"
                    >
                      <span className="size-[17px]"><DeleteIcon /></span>
                    </button>
                  </div>
                </div>
                <h2 className="mt-5 font-[family-name:var(--font-fraunces)] text-xl font-semibold leading-snug text-ink">
                  {majorFullName(major.MajorName)}
                </h2>
                <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4">
                  <div>
                    <p className="text-xs text-muted">Jumlah kelas</p>
                    <p className="mt-1 text-lg font-semibold tabular-nums text-ink">{classCount}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted">Jumlah siswa</p>
                    <p className="mt-1 text-lg font-semibold tabular-nums text-ink">{studentCount}</p>
                  </div>
                  <div className="col-span-2 flex items-center justify-between gap-3 border-t border-line pt-3">
                    <p className="text-xs text-muted">Wali kelas terisi</p>
                    <p className="text-sm font-semibold tabular-nums text-ink">
                      {homeroomCount}/{classCount}
                    </p>
                  </div>
                  <div className="col-span-2 flex items-center justify-between gap-3 border-t border-line pt-3">
                    <p className="text-xs text-muted">Kepala Program</p>
                    <p className={`text-right text-sm ${major.HeadTeacher?.Name ? "font-medium text-ink" : "italic text-muted"}`}>
                      {major.HeadTeacher?.Name ?? "Belum ditentukan"}
                    </p>
                  </div>
                </div>
                <button
                  className="mt-4 min-h-10 w-full rounded-lg border border-brand/30 text-sm font-semibold text-brand-dark transition hover:bg-brand/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                  onClick={() => openMajorDetail(major)}
                  type="button"
                >
                  Lihat Detail Jurusan
                </button>
              </div>
            </article>
          ))}
        </section>
      )}

      {selectedMajor && (
        <Modal
          maxWidth="max-w-5xl"
          onClose={() => setSelectedMajor(null)}
          title={`Detail Jurusan ${selectedMajor.MajorName}`}
        >
          <div className="mt-6 max-h-[calc(100dvh-12rem)] space-y-6 overflow-y-auto overscroll-contain pr-1">
            <section className="rounded-2xl border border-line/70 bg-gradient-to-br from-surface to-brand/5 p-5 sm:p-6">
              <p className="text-sm text-brand">{selectedMajor.MajorName}</p>
              <h3 className="mt-1 font-[family-name:var(--font-fraunces)] text-xl font-semibold text-ink sm:text-2xl">
                {majorFullName(selectedMajor.MajorName)}
              </h3>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  { label: "Jumlah kelas", value: selectedMajorClasses.length },
                  { label: "Jumlah siswa", value: selectedMajorStudents.length },
                  { label: "Wali kelas terisi", value: `${selectedMajorHomeroomTeachers.length}/${selectedMajorClasses.length}` },
                  { label: "Pengampu mapel", value: selectedMajorAssignments.length },
                ].map((item) => (
                  <article className="rounded-lg border border-line bg-white p-3" key={item.label}>
                    <p className="text-xs text-muted">{item.label}</p>
                    <p className="mt-1 text-xl font-semibold tabular-nums text-ink">{item.value}</p>
                  </article>
                ))}
              </div>
              <p className="mt-4 border-t border-line pt-3 text-sm text-muted">
                Kepala Program: <span className="font-semibold text-ink">
                  {selectedMajor.HeadTeacher?.Name ??
                    teachers.find((teacher) => teacher.ID === selectedMajor.HeadTeacherID)?.Name ??
                    "Belum ditentukan"}
                </span>
              </p>
            </section>

            <section>
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                <div>
                  <h3 className="text-base font-semibold text-ink">Kelas & Wali Kelas</h3>
                  <p className="mt-1 text-sm text-muted">Ringkasan kelas yang terdaftar pada jurusan ini.</p>
                </div>
                <label className="block w-full sm:w-56">
                  <span className="sr-only">Filter jenis penugasan</span>
                  <select className={selectClassName} onChange={(event) => setDetailAssignmentFilter(event.target.value as AssignmentFilter)} value={detailAssignmentFilter}>
                    <option value="all">Semua penugasan</option>
                    <option value="homeroom">Wali kelas</option>
                    <option value="subject">Guru mata pelajaran</option>
                  </select>
                </label>
              </div>
              {selectedMajorClasses.length === 0 ? (
                <p className="mt-3 rounded-lg border border-dashed border-line p-5 text-center text-sm text-muted">Belum ada kelas di jurusan ini.</p>
              ) : (
                <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {selectedMajorClasses.map((schoolClass) => {
                    const homeroomTeacher = schoolClass.HomeroomTeacher?.Name ??
                      teachers.find((teacher) => teacher.ID === schoolClass.HomeroomTeacherID)?.Name;
                    const classAssignments = selectedMajorAssignments.filter((assignment) =>
                      assignment.ClassID === schoolClass.ID,
                    );

                    return (
                      <article className="rounded-lg border border-line bg-white p-4" key={schoolClass.ID}>
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="font-semibold text-ink">{schoolClass.ClassName}</h4>
                          <span className="rounded-md bg-brand/10 px-2 py-1 text-xs font-semibold text-brand-dark">
                            {students.filter((student) => student.ClassID === schoolClass.ID).length} siswa
                          </span>
                        </div>
                        {detailAssignmentFilter !== "subject" && (
                          <p className="mt-3 text-sm text-muted">
                            Wali kelas: <span className="font-medium text-ink">{homeroomTeacher ?? "Belum ditentukan"}</span>
                          </p>
                        )}
                        {detailAssignmentFilter !== "homeroom" && (
                          <div className="mt-3 border-t border-line pt-3">
                            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Guru mata pelajaran</p>
                            {classAssignments.length > 0 ? (
                              <ul className="mt-2 space-y-2">
                                {classAssignments.map((assignment) => (
                                  <li className="flex justify-between gap-2 text-xs" key={assignment.ID}>
                                    <span className="text-ink">{assignment.Subject?.SubjectName ?? `Mapel #${assignment.SubjectID}`}</span>
                                    <span className="text-right text-muted">
                                      {assignment.Teacher?.Name ?? teachers.find((teacher) => teacher.ID === assignment.TeacherID)?.Name ?? "Guru belum ditentukan"}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            ) : <p className="mt-2 text-xs text-muted">Belum ada penugasan mapel.</p>}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            <section>
              <div>
                <h3 className="text-base font-semibold text-ink">Siswa Terdaftar</h3>
                <p className="mt-1 text-sm text-muted">Cari siswa pada seluruh kelas di jurusan ini.</p>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px]">
                <SearchInput label="Cari siswa di jurusan" onChange={setDetailSearch} placeholder="Cari nama, email, atau NIS..." value={detailSearch} />
                <label>
                  <span className="sr-only">Filter status siswa</span>
                  <select className={selectClassName} onChange={(event) => setDetailStatusFilter(event.target.value as StudentStatusFilter)} value={detailStatusFilter}>
                    <option value="all">Semua status</option>
                    <option value="active">Aktif</option>
                    <option value="inactive">Nonaktif</option>
                  </select>
                </label>
              </div>
              <p className="mt-2 text-xs text-muted">Status siswa belum disediakan API; akun tanpa status ditampilkan sebagai Aktif.</p>
              <div className="mt-3 overflow-x-auto rounded-lg border border-line">
                {filteredMajorStudents.length === 0 ? (
                  <p className="p-5 text-center text-sm text-muted">
                    {detailStatusFilter === "inactive" ? "Tidak ada data status nonaktif dari API." : "Tidak ada siswa yang cocok dengan pencarian."}
                  </p>
                ) : (
                  <table className="w-full min-w-[650px] text-left">
                    <thead className="bg-gradient-to-r from-brand/10 via-brand/5 to-surface">
                      <tr className="text-xs font-semibold uppercase tracking-wide text-muted">
                        <th className="px-4 py-3">Nama</th><th className="px-4 py-3">NIS</th><th className="px-4 py-3">Kelas</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {filteredMajorStudents.map((student) => (
                        <tr className="transition-colors hover:bg-brand/5" key={student.ID}>
                          <td className="px-4 py-3 text-sm font-medium text-ink">{student.Name}</td>
                          <td className="px-4 py-3 text-sm text-muted">{student.NIS ?? "-"}</td>
                          <td className="px-4 py-3 text-sm text-ink">{selectedMajorClasses.find((schoolClass) => schoolClass.ID === student.ClassID)?.ClassName ?? "-"}</td>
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
              <button className="min-h-10 rounded-lg border border-line px-4 text-sm font-semibold text-ink hover:bg-surface" onClick={() => setSelectedMajor(null)} type="button">Tutup detail</button>
            </div>
          </div>
        </Modal>
      )}

      {isModalOpen && (
        <Modal
          onClose={() => {
            if (!isSaving) setIsModalOpen(false);
          }}
          title={editingMajor ? "Edit Jurusan" : "Tambah Jurusan"}
        >
          <form className="mt-6 space-y-5" noValidate onSubmit={handleSubmit}>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="major-name">
                Nama atau Kode Jurusan
              </label>
              <input
                autoComplete="off"
                className="h-11 w-full rounded-lg border border-line px-3 text-sm outline-none transition placeholder:text-muted/70 focus:border-brand focus:ring-2 focus:ring-brand/15"
                id="major-name"
                onChange={(event) => setMajorName(event.target.value)}
                placeholder="Contoh: PPLG"
                required
                value={majorName}
              />
              {formError && <p className="mt-1.5 text-sm text-red-600" role="alert">{formError}</p>}
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor="major-head-teacher">
                Kepala Program
              </label>
              <select
                className="h-11 w-full rounded-lg border border-line bg-white px-3 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15"
                id="major-head-teacher"
                onChange={(event) => setHeadTeacherId(event.target.value)}
                value={headTeacherId}
              >
                <option value="">Belum ditentukan</option>
                {teachers.map((teacher) => (
                  <option key={teacher.ID} value={teacher.ID}>{teacher.Name}</option>
                ))}
              </select>
            </div>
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
        isOpen={deletingMajor !== null}
        message={deletingMajor ? `Jurusan ${deletingMajor.MajorName} akan dihapus. Tindakan ini tidak dapat dibatalkan.` : ""}
        onCancel={() => {
          if (!isDeleting) setDeletingMajor(null);
        }}
        onConfirm={() => void handleDelete()}
        title="Hapus Jurusan?"
      />
    </div>
  );
}
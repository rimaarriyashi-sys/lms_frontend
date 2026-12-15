"use client";

import { useState, type FormEvent } from "react";
import ConfirmDialog from "@/components/admin/ConfirmDialog";
import EmptyState from "@/components/admin/EmptyState";
import Modal from "@/components/admin/Modal";
import Pagination from "@/components/admin/Pagination";
import SearchInput from "@/components/admin/SearchInput";
import TableSkeleton from "@/components/admin/TableSkeleton";
import { apiFetch } from "@/lib/api";
import type { Subject } from "@/types";

interface SubjectManagementTabProps {
  subjects: Subject[];
  isLoading: boolean;
  onRefresh: () => Promise<void>;
  onSubjectDeleted: (subjectId: number) => void;
}

function SearchIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></svg>;
}

function EditIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m14 5 5 5M4 20l4.5-1 10.8-10.8a2.1 2.1 0 0 0-3-3L5.5 16z" /></svg>;
}

function DeleteIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16M10 11v6M14 11v6M5.5 7l1 14h11l1-14M9 7V4h6v3" /></svg>;
}

function AddIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>;
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export default function SubjectManagementTab({
  subjects,
  isLoading,
  onRefresh,
  onSubjectDeleted,
}: SubjectManagementTabProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageError, setPageError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [formNames, setFormNames] = useState<string[]>([""]);
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [deletingSubject, setDeletingSubject] = useState<Subject | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const normalizedSearch = searchTerm.trim().toLocaleLowerCase();
  const filteredSubjects = subjects.filter((subject) =>
    subject.SubjectName.toLocaleLowerCase().includes(normalizedSearch),
  );
  const pageCount = Math.max(1, Math.ceil(filteredSubjects.length / 10));
  const safePage = Math.min(currentPage, pageCount);
  const visibleSubjects = filteredSubjects.slice((safePage - 1) * 10, safePage * 10);

  function openAddModal() {
    setEditingSubject(null);
    setFormNames([""]);
    setFormError("");
    setSuccessMessage("");
    setIsModalOpen(true);
  }

  function openEditModal(subject: Subject) {
    setEditingSubject(subject);
    setFormNames([subject.SubjectName]);
    setFormError("");
    setSuccessMessage("");
    setIsModalOpen(true);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedNames = formNames.map((name) => name.trim());
    const emptyNameIndex = normalizedNames.findIndex((name) => !name);
    if (emptyNameIndex !== -1) {
      setFormError(`Nama mapel pada baris ${emptyNameIndex + 1} wajib diisi.`);
      return;
    }

    const requestedNames = normalizedNames.map((name) => name.toLocaleLowerCase());
    if (new Set(requestedNames).size !== requestedNames.length) {
      setFormError("Nama mata pelajaran tidak boleh duplikat dalam satu proses.");
      return;
    }
    if (!editingSubject) {
      const existingNames = new Set(subjects.map((subject) => subject.SubjectName.trim().toLocaleLowerCase()));
      const existingName = normalizedNames.find((name) => existingNames.has(name.toLocaleLowerCase()));
      if (existingName) {
        setFormError(`Mata pelajaran "${existingName}" sudah ada.`);
        return;
      }
    }

    setIsSaving(true);
    setFormError("");
    setPageError("");
    setSuccessMessage("");

    try {
      if (editingSubject) {
        await apiFetch(`/api/admin/subjects/${editingSubject.ID}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ subject_name: normalizedNames[0] }),
        });
      } else {
        await apiFetch("/api/admin/subjects/bulk", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ subject_names: normalizedNames }),
        });
      }
      setIsModalOpen(false);
      setSuccessMessage(editingSubject
        ? "Mata pelajaran berhasil diperbarui."
        : `${normalizedNames.length} mata pelajaran berhasil ditambahkan.`);
      await onRefresh();
    } catch (error) {
      setFormError(getErrorMessage(error, "Mata pelajaran gagal disimpan."));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (!deletingSubject) return;

    setIsDeleting(true);
    setPageError("");
    try {
      await apiFetch(`/api/admin/subjects/${deletingSubject.ID}`, { method: "DELETE" });
      onSubjectDeleted(deletingSubject.ID);
      setDeletingSubject(null);
    } catch (error) {
      setPageError(getErrorMessage(error, "Mata pelajaran gagal dihapus."));
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <>
      {pageError && <p className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{pageError}</p>}
      {successMessage && <p className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">{successMessage}</p>}

      <div className="mb-5 flex justify-end">
        <button
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          onClick={openAddModal}
          type="button"
        >
          <span className="size-[18px]"><AddIcon /></span>
          Tambah Mapel
        </button>
      </div>

      <section className="overflow-hidden rounded-2xl border border-line/80 bg-white shadow-sm shadow-ink/5">
        <div className="border-b border-line p-4 sm:p-5">
          <SearchInput
            label="Cari nama mapel"
            onChange={(value) => {
              setSearchTerm(value);
              setCurrentPage(1);
            }}
            placeholder="Cari nama mata pelajaran..."
            value={searchTerm}
          />
        </div>

        {isLoading ? (
          <div className="p-5"><TableSkeleton columns={2} rows={7} /></div>
        ) : filteredSubjects.length === 0 ? (
          <EmptyState
            description={searchTerm ? "Coba ubah kata pencarian atau tambahkan mata pelajaran baru." : "Tambahkan satu atau beberapa nama mata pelajaran untuk mulai."}
            icon={<span className="size-6"><SearchIcon /></span>}
            title={searchTerm ? "Tidak ada mata pelajaran ditemukan" : "Belum ada mata pelajaran"}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-left">
              <thead className="bg-gradient-to-r from-brand/10 via-brand/5 to-surface">
                <tr className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
                  <th className="px-5 py-3.5">Mata Pelajaran</th>
                  <th className="px-5 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {visibleSubjects.map((subject) => (
                  <tr key={subject.ID} className="transition-colors hover:bg-brand/5">
                    <td className="px-5 py-4 text-sm font-semibold text-ink">{subject.SubjectName}</td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">
                        <button aria-label={`Edit mata pelajaran ${subject.SubjectName}`} className="inline-flex size-9 items-center justify-center rounded-lg border border-line text-muted transition hover:border-brand/40 hover:bg-brand/5 hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand" onClick={() => openEditModal(subject)} title="Edit mata pelajaran" type="button">
                          <span className="size-[17px]"><EditIcon /></span>
                        </button>
                        <button aria-label={`Hapus mata pelajaran ${subject.SubjectName}`} className="inline-flex size-9 items-center justify-center rounded-lg border border-line text-muted transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600" onClick={() => { setPageError(""); setDeletingSubject(subject); }} title="Hapus mata pelajaran" type="button">
                          <span className="size-[17px]"><DeleteIcon /></span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!isLoading && filteredSubjects.length > 0 && (
          <Pagination onPageChange={setCurrentPage} page={safePage} pageSize={10} total={filteredSubjects.length} />
        )}
      </section>

      {isModalOpen && (
        <Modal title={editingSubject ? "Edit Mata Pelajaran" : "Tambah Mata Pelajaran"} onClose={() => { if (!isSaving) setIsModalOpen(false); }}>
          <form className="mt-6 space-y-4" noValidate onSubmit={handleSubmit}>
            <div className="max-h-[calc(100dvh-18rem)] space-y-3 overflow-y-auto pr-1">
              {formNames.map((name, index) => (
                <div className="flex items-end gap-2" key={index}>
                  <div className="min-w-0 flex-1">
                    <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor={`subject-name-${index}`}>
                      {editingSubject ? "Nama Mata Pelajaran" : `Nama Mata Pelajaran ${index + 1}`}
                    </label>
                    <input
                      autoComplete="off"
                      className="h-11 w-full rounded-lg border border-line px-3 text-sm outline-none transition placeholder:text-muted/70 focus:border-brand focus:ring-2 focus:ring-brand/15"
                      id={`subject-name-${index}`}
                      maxLength={100}
                      onChange={(event) => setFormNames((current) => current.map((currentName, currentIndex) =>
                        currentIndex === index ? event.target.value : currentName,
                      ))}
                      placeholder="cth: Matematika"
                      required
                      value={name}
                    />
                  </div>
                  {!editingSubject && formNames.length > 1 && (
                    <button
                      aria-label={`Hapus baris mata pelajaran ${index + 1}`}
                      className="mb-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-lg border border-line text-muted transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
                      disabled={isSaving}
                      onClick={() => setFormNames((current) => current.filter((_, currentIndex) => currentIndex !== index))}
                      title="Hapus baris"
                      type="button"
                    >
                      <svg aria-hidden="true" className="size-4" fill="none" viewBox="0 0 24 24">
                        <path d="M5 12h14" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" />
                      </svg>
                    </button>
                  )}
                </div>
              ))}
            </div>
            {!editingSubject && (
              <button
                className="inline-flex min-h-9 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-brand-dark transition hover:bg-brand/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-60"
                disabled={isSaving}
                onClick={() => setFormNames((current) => [...current, ""])}
                type="button"
              >
                <span className="size-4"><AddIcon /></span>
                Tambah baris mapel
              </button>
            )}
            {formError && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700" role="alert">{formError}</p>}
            <div className="flex justify-end gap-3 border-t border-line pt-4">
              <button className="min-h-11 rounded-lg border border-line px-4 text-sm font-semibold text-ink transition hover:bg-surface disabled:opacity-60" disabled={isSaving} onClick={() => setIsModalOpen(false)} type="button">Batal</button>
              <button className="min-h-11 rounded-lg bg-brand px-5 text-sm font-semibold text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60" disabled={isSaving} type="submit">{isSaving ? "Menyimpan..." : editingSubject ? "Simpan perubahan" : `Tambah ${formNames.length} mapel`}</button>
            </div>
          </form>
        </Modal>
      )}

      <ConfirmDialog
        isLoading={isDeleting}
        isOpen={deletingSubject !== null}
        message="Yakin ingin menghapus mata pelajaran ini?"
        onCancel={() => { if (!isDeleting) setDeletingSubject(null); }}
        onConfirm={() => void handleDelete()}
        title="Hapus Mata Pelajaran?"
      />
    </>
  );
}

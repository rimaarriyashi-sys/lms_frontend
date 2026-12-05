"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import PageHeader from "@/components/admin/PageHeader";
import StudentAssignmentWork from "@/components/siswa/StudentAssignmentWork";
import { apiFetchList } from "@/lib/api";
import type { AssignmentItem, MySubmission } from "@/types/types/learning";

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "-"
    : new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export default function SiswaAssignmentDetailPage() {
  const params = useParams<{ id: string }>();
  const assignmentId = Number(params.id);
  const [assignment, setAssignment] = useState<AssignmentItem | null>(null);
  const [submission, setSubmission] = useState<MySubmission | undefined>();
  const [isLoading, setIsLoading] = useState(true);
  const [pageError, setPageError] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadAssignment() {
      if (!Number.isSafeInteger(assignmentId) || assignmentId <= 0) {
        setPageError("ID tugas tidak valid.");
        setIsLoading(false);
        return;
      }

      const [assignmentsResult, submissionsResult] = await Promise.allSettled([
        apiFetchList<AssignmentItem>("/api/assignments"),
        apiFetchList<MySubmission>("/api/siswa/my-submissions"),
      ]);

      if (!isMounted) return;
      const errors: string[] = [];
      if (assignmentsResult.status === "rejected") {
        errors.push(assignmentsResult.reason instanceof Error ? assignmentsResult.reason.message : "Daftar tugas gagal dimuat.");
      }
      if (submissionsResult.status === "rejected") {
        errors.push(submissionsResult.reason instanceof Error ? submissionsResult.reason.message : "Status pengumpulan gagal dimuat.");
      }
      if (errors.length > 0) setPageError(errors.join(" "));

      if (assignmentsResult.status === "fulfilled") {
        const found = assignmentsResult.value.find((item) => item.ID === assignmentId);
        if (found) {
          setAssignment(found);
        } else {
          setPageError((current) => current || "Tugas tidak ditemukan untuk kelas Anda.");
        }
      }
      if (submissionsResult.status === "fulfilled") {
        setSubmission(submissionsResult.value.find((item) => item.assignment_id === assignmentId));
      }
      setIsLoading(false);
    }

    void loadAssignment();
    return () => {
      isMounted = false;
    };
  }, [assignmentId]);

  return (
    <div className="mx-auto max-w-[1000px] pb-8">
      <div className="mb-5">
        <Link href="/siswa/assignments" className="text-sm font-semibold text-brand-dark hover:underline focus-visible:outline-2 focus-visible:outline-brand">
          Kembali ke Tugas & Projek
        </Link>
      </div>

      {isLoading ? (
        <div aria-label="Memuat tugas" aria-busy="true" className="motion-safe:animate-pulse h-80 rounded-xl border border-line bg-white" />
      ) : assignment ? (
        <>
          <div className="mb-7 overflow-hidden rounded-3xl border border-brand/10 bg-gradient-to-br from-white via-white to-brand/10 p-5 shadow-sm sm:p-7">
            <PageHeader
              eyebrow={assignment.Type === "projek" ? "Projek" : "Tugas"}
              title={assignment.Title}
              description={`Tenggat pengumpulan ${formatDate(assignment.Deadline)} · Nilai maksimal ${assignment.MaxScore}`}
            />
          </div>
          {pageError && (
            <p role="alert" className="mb-5 rounded-xl border border-red-300 bg-white px-4 py-3 text-sm text-red-700">
              Status pengumpulan belum dapat dimuat. {pageError}
            </p>
          )}
          <StudentAssignmentWork key={assignment.ID} assignment={assignment} initialSubmission={submission} />
        </>
      ) : (
        <div>
          <div className="mb-7 overflow-hidden rounded-3xl border border-brand/10 bg-gradient-to-br from-white via-white to-brand/10 p-5 shadow-sm sm:p-7">
            <PageHeader
              eyebrow="Kegiatan belajar"
              title="Tugas tidak ditemukan"
              description={pageError || "Tugas ini tidak tersedia untuk kelas Anda."}
            />
          </div>
          {pageError && (
            <p role="alert" className="mb-5 rounded-xl border border-red-300 bg-white px-4 py-3 text-sm text-red-700">
              {pageError}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

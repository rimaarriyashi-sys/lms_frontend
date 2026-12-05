import Link from "next/link";
import PageHeader from "@/components/admin/PageHeader";

const sections = [
  {
    href: "/viewer/grades",
    title: "Rekap nilai sementara",
    description: "Pratinjau nilai per kelas dan mata pelajaran berdasarkan penilaian yang sudah tersedia.",
  },
  {
    href: "/viewer/assignments",
    title: "Tugas dan projek",
    description: "Lihat aktivitas tugas dan projek yang diberikan guru beserta kelas dan mata pelajarannya.",
  },
  {
    href: "/viewer/quizzes",
    title: "Pembuat kuis dan ujian",
    description: "Lihat kuis atau ujian dan guru yang menyusunnya.",
  },
  {
    href: "/viewer/teachers",
    title: "Data guru",
    description: "Lihat data guru dan penugasan mata pelajarannya.",
  },
  {
    href: "/viewer/students",
    title: "Data siswa",
    description: "Lihat data siswa beserta kelas dan jurusannya.",
  },
];

export default function ViewerDashboardPage() {
  return (
    <div className="nx-dashboard mx-auto max-w-[1440px] pb-8">
      <div className="nx-viewer-welcome mb-7 rounded-3xl border border-brand/10 p-5 shadow-sm sm:p-7">
        <PageHeader
          description="Akses pemantauan akademik untuk Kurikulum dan Kepala Sekolah."
          eyebrow="Ruang pemantauan"
          title="Ringkasan"
        />
      </div>
      <section aria-label="Fitur pemantauan" className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {sections.map((section) => (
          <Link
            key={section.href}
            href={section.href}
            className="nx-viewer-card group relative overflow-hidden rounded-2xl border border-line/80 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-brand/35 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transform-none motion-reduce:transition-none sm:p-6"
          >
            <h2 className="font-[family-name:var(--font-fraunces)] text-xl text-ink group-hover:text-brand-dark">{section.title}</h2>
            <p className="mt-2 text-sm leading-6 text-muted">{section.description}</p>
            <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-brand-dark">
              Buka halaman
              <svg aria-hidden="true" className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </span>
          </Link>
        ))}
      </section>
    </div>
  );
}

import Reveal from "@/components/landing/Reveal";
import { MAJORS } from "@/lib/majors";

export default function Majors() {
  return (
    <section className="scroll-mt-24 bg-white" id="jurusan">
      <Reveal className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20 lg:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-bold uppercase tracking-[0.16em] text-brand">
            Pilihan program keahlian
          </span>
          <h2 className="mt-3 font-[family-name:var(--font-fraunces)] text-3xl leading-tight font-medium text-ink sm:text-4xl lg:text-[46px]">
            Enam Jurusan, Satu Ekosistem
          </h2>
          <p className="mt-4 text-sm leading-6 text-muted sm:text-base sm:leading-7">
            Ruang pembelajaran terhubung untuk setiap bidang keahlian.
          </p>
        </div>

        <div className="mt-9 grid gap-3 sm:grid-cols-2 lg:mt-12 lg:grid-cols-3 lg:gap-5">
          {MAJORS.map((major) => (
            <article
              className="flex min-h-[222px] flex-col rounded-2xl border border-line bg-white p-5 shadow-[0_14px_40px_-32px_rgba(17,17,17,0.28)] transition duration-200 hover:-translate-y-1 hover:border-brand/35 hover:shadow-[0_18px_44px_-30px_rgba(152,107,149,0.32)] motion-reduce:transform-none motion-reduce:transition-none sm:p-6"
              key={major.code}
            >
              <span className="inline-flex self-start rounded-lg bg-brand px-3 shadow-[0_8px_18px_-12px_rgba(152,107,149,0.6)] py-1 font-mono text-xs font-bold text-white">
                {major.code}
              </span>
              <h3 className="mt-4 text-base font-semibold leading-6 text-ink sm:text-lg">
                {major.name}
              </h3>
              <p className="mt-2 flex-1 text-sm leading-6 text-muted">
                {major.description}
              </p>
              <p className="mt-5 border-t border-line/80 pt-3 text-xs font-medium text-muted">
                Kelas X, XI, XII <span aria-hidden="true">·</span> 6 rombel
              </p>
            </article>
          ))}
        </div>
      </Reveal>
    </section>
  );
}
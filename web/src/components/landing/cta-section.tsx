"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Closing call-to-action band before the footer: one last, focused ask after
 * the visitor has seen the conditions, services, evidence and flows. */
export function CtaSection() {
  return (
    <section className="px-4 py-24 sm:px-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-80px" }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="relative isolate mx-auto max-w-5xl overflow-hidden rounded-[2.5rem] border border-border/70 bg-card px-6 py-16 text-center shadow-[0_1px_2px_rgba(23,19,16,0.04),0_24px_60px_-24px_rgba(23,19,16,0.18)] sm:px-12 sm:py-20"
      >
        {/* Optic-disc glow behind the copy. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-1/2 -z-10 h-80 w-[42rem] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-40 blur-3xl"
          style={{
            background:
              "radial-gradient(closest-side, var(--color-gold), color-mix(in oklab, var(--color-teal-deep) 60%, transparent), transparent)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 opacity-60"
          style={{
            backgroundImage: "radial-gradient(var(--border) 1px, transparent 1px)",
            backgroundSize: "20px 20px",
            maskImage: "radial-gradient(ellipse 60% 70% at 50% 0%, black, transparent)",
            WebkitMaskImage: "radial-gradient(ellipse 60% 70% at 50% 0%, black, transparent)",
          }}
        />

        <h2 className="mx-auto max-w-2xl text-3xl leading-[1.15] font-semibold tracking-tight text-balance text-foreground sm:text-[2.75rem]">
          Kiểm tra đôi mắt của bạn ngay hôm nay.
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg">
          Chỉ cần một ảnh chụp. Kết quả trong vài giây, lưu lại để theo dõi và bác sĩ xác nhận khi cần.
        </p>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/upload"
            className={cn(
              buttonVariants({ variant: "default", size: "lg" }),
              "glossy shadow-bubble group h-12 gap-2 rounded-full pr-5 pl-6 text-base transition-transform hover:scale-[1.02] active:scale-[0.98]"
            )}
          >
            Bắt đầu sàng lọc
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
          </Link>
          <Link
            href="/register"
            className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-12 rounded-full px-6 text-base")}
          >
            Tạo tài khoản miễn phí
          </Link>
        </div>
        <p className="mt-8 font-condensed text-[11px] uppercase tracking-wider text-muted-foreground">
          Công cụ hỗ trợ · Không thay thế chẩn đoán của bác sĩ chuyên khoa
        </p>
      </motion.div>
    </section>
  );
}

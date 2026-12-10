import Link from "next/link";

import { FundasMark } from "@/components/common/layout/site-header";

const COLUMNS = [
  {
    title: "Sàng lọc",
    links: [
      { href: "/upload", label: "Võng mạc tiểu đường" },
      { href: "/multidisease", label: "Sàng lọc đa bệnh" },
      { href: "/glaucoma", label: "Tăng nhãn áp" },
      { href: "/cataract", label: "Đục thủy tinh thể" },
      { href: "/amd", label: "Thoái hóa điểm vàng" },
    ],
  },
  {
    title: "Tìm hiểu",
    links: [
      { href: "/#benh-ve-mat", label: "Bệnh về mắt" },
      { href: "/#dich-vu", label: "Dịch vụ" },
      { href: "/#do-tin-cay", label: "Độ tin cậy" },
      { href: "/#cach-hoat-dong", label: "Quy trình" },
      { href: "/architecture", label: "Kiến trúc hệ thống" },
    ],
  },
  {
    title: "Tài khoản",
    links: [
      { href: "/login", label: "Đăng nhập" },
      { href: "/register", label: "Đăng ký" },
      { href: "/patient/history", label: "Lịch sử sàng lọc" },
    ],
  },
] as const;

export function SiteFooter() {
  return (
    <footer className="relative isolate overflow-hidden bg-[#12312e] text-[#f4f1ea]/70">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 -z-10 h-64 w-160 -translate-x-1/2 rounded-full bg-[#7fd6cc]/10 blur-3xl"
      />
      <div className="mx-auto max-w-6xl px-6 pt-16 pb-10">
        <div className="grid gap-12 md:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div className="max-w-xs">
            <Link href="/" className="flex items-center gap-2.5 font-display text-lg font-semibold text-[#f4f1ea]">
              <FundasMark />
              Fundas
            </Link>
            <p className="mt-4 text-sm leading-relaxed text-[#f4f1ea]/60">
              Sàng lọc bệnh mắt từ một ảnh chụp, bằng AI — kèm diễn giải dễ hiểu và bác sĩ xác nhận.
            </p>
            <span className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 font-condensed text-[10px] uppercase tracking-wider text-[#7fd6cc]">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inset-0 animate-ping rounded-full bg-[#7fd6cc]/60" />
                <span className="relative h-1.5 w-1.5 rounded-full bg-[#7fd6cc]" />
              </span>
              Đang thử nghiệm
            </span>
          </div>

          {COLUMNS.map((col) => (
            <div key={col.title}>
              <p className="font-condensed text-[11px] uppercase tracking-[0.2em] text-[#f4f1ea]/45">{col.title}</p>
              <ul className="mt-4 flex flex-col gap-2.5 font-display text-sm">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="text-[#f4f1ea]/75 transition-colors hover:text-[#f4f1ea]">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-14 flex flex-col gap-3 border-t border-white/10 pt-6 font-condensed text-xs uppercase tracking-wider text-[#f4f1ea]/50 sm:flex-row sm:items-center sm:justify-between">
          <span>
            © {new Date().getFullYear()} Fundas · Phát triển bởi{" "}
            <span className="font-display text-sm font-semibold normal-case tracking-normal text-[#f4f1ea]">
              Hà Minh Phương
            </span>
          </span>
          <span>Dự án cá nhân · Không thay thế chẩn đoán y khoa</span>
        </div>
      </div>
    </footer>
  );
}

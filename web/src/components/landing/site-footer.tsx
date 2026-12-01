export function SiteFooter() {
  return (
    <footer className="bg-[#12312e] text-[#f4f1ea]/60">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-6 py-8 font-condensed text-xs uppercase tracking-wider sm:flex-row sm:items-center sm:justify-between">
        <span>
          © {new Date().getFullYear()} Fundas · Phát triển bởi{" "}
          <span className="font-display text-sm font-semibold normal-case tracking-normal text-[#f4f1ea]">
            Hà Minh Phương
          </span>
        </span>
        <span>Dự án cá nhân, đang thử nghiệm · Không thay thế chẩn đoán y khoa</span>
      </div>
    </footer>
  );
}

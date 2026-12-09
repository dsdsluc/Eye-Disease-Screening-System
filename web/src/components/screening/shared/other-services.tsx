import Link from "next/link";
import { ArrowRight, Eye, Focus, Layers, ScanEye, ScanFace } from "lucide-react";

export type ScreeningKey = "dr" | "multidisease" | "glaucoma" | "amd" | "cataract";

// Every screening page -- same colors/icons as the landing page's cards.
// Exported for PatientHeader's "Sàng lọc" submenu.
export const SERVICES: {
  key: ScreeningKey;
  href: string;
  /** The patient-workspace route, where one exists (else `href` is used). */
  patientHref?: string;
  title: string;
  body: string;
  icon: typeof Eye;
  color: string;
}[] = [
  {
    key: "dr",
    href: "/upload",
    patientHref: "/patient/screening/dr",
    title: "Võng mạc tiểu đường",
    body: "Phân độ bệnh từ 0 đến 4",
    icon: ScanEye,
    color: "var(--color-gold-deep)",
  },
  {
    key: "multidisease",
    href: "/multidisease",
    patientHref: "/patient/screening/multidisease",
    title: "Sàng lọc đa bệnh",
    body: "8 nhóm bệnh từ một ảnh đáy mắt",
    icon: Layers,
    color: "var(--color-maroon-deep)",
  },
  {
    key: "glaucoma",
    href: "/glaucoma",
    patientHref: "/patient/screening/glaucoma",
    title: "Tăng nhãn áp",
    body: "Tự khoanh vùng đĩa thị",
    icon: Eye,
    color: "var(--color-teal-deep)",
  },
  {
    key: "amd",
    href: "/amd",
    patientHref: "/patient/screening/amd",
    title: "Thoái hóa điểm vàng",
    body: "Phân tích vùng hoàng điểm",
    icon: Focus,
    color: "var(--color-sev-3)",
  },
  {
    key: "cataract",
    href: "/cataract",
    patientHref: "/patient/screening/cataract",
    title: "Đục thủy tinh thể",
    body: "Dùng ảnh chụp cận mắt",
    icon: ScanFace,
    color: "var(--color-sev-1)",
  },
];

/** Drawer content: every screening page except `current` (if given), as
 * tappable rows -- "Khám thêm" on a screening page, "Sàng lọc" on the
 * patient workspace (no current page there, so all five are listed). */
export function OtherServicesContent({
  current,
  title = "Các dịch vụ sàng lọc khác",
  forPatient = false,
}: {
  current?: ScreeningKey;
  title?: string;
  /** Link to the patient-workspace routes (patientHref) where they exist. */
  forPatient?: boolean;
}) {
  return (
    <>
      <p className="mt-5 text-sm font-semibold text-foreground">{title}</p>
      <ul className="mt-3 flex flex-col gap-1.5">
        {SERVICES.filter((svc) => svc.key !== current).map((svc) => (
          <li key={svc.href}>
            <Link
              href={(forPatient && svc.patientHref) || svc.href}
              style={{ "--accent": svc.color } as React.CSSProperties}
              className="group -mx-2 flex items-center gap-3 rounded-xl border border-transparent px-2 py-2.5 transition-colors hover:border-border/70 hover:bg-secondary/50"
            >
              <span
                className="grid h-9 w-9 shrink-0 place-items-center rounded-lg"
                style={{ backgroundColor: "color-mix(in oklab, var(--accent) 12%, transparent)" }}
              >
                <svc.icon className="h-3.5 w-3.5" strokeWidth={1.75} style={{ color: "var(--accent)" }} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-foreground">{svc.title}</span>
                <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{svc.body}</span>
              </span>
              <ArrowRight
                className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform duration-300 group-hover:translate-x-0.5 group-hover:text-foreground"
                strokeWidth={1.75}
              />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

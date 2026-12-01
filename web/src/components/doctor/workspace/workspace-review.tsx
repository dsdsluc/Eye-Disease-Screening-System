"use client";

import { useRouter } from "next/navigation";

import type { DiseaseLabel } from "@/lib/screening/multidisease";
import type { GlaucomaLabel } from "@/lib/screening/glaucoma";
import type { CataractLabel } from "@/lib/screening/cataract";
import { DoctorConfirmationForm } from "@/components/doctor/review/doctor-confirmation-form";
import { ScreeningConfirmationForm } from "@/components/doctor/review/screening-confirmation-form";
import { GlaucomaConfirmationForm } from "@/components/doctor/review/glaucoma-confirmation-form";
import { CataractConfirmationForm } from "@/components/doctor/review/cataract-confirmation-form";

type Props =
  | { kind: "dr"; id: string; aiGrade: number }
  | { kind: "multidisease"; id: string; topLabel: DiseaseLabel }
  | { kind: "glaucoma"; id: string; aiLabel: GlaucomaLabel }
  | { kind: "cataract"; id: string; aiLabel: CataractLabel };

/** The doctor's confirmation on a workspace case page -- the real
 * confirmation forms (saved to the review tables), in their compact
 * layout; refreshes the page data after a save. */
export function WorkspaceReview(props: Props) {
  const router = useRouter();
  const onSaved = () => router.refresh();
  switch (props.kind) {
    case "dr":
      return <DoctorConfirmationForm aiGrade={props.aiGrade} caseId={props.id} embedded onSaved={onSaved} />;
    case "multidisease":
      return <ScreeningConfirmationForm topLabel={props.topLabel} caseId={props.id} embedded onSaved={onSaved} />;
    case "glaucoma":
      return <GlaucomaConfirmationForm aiLabel={props.aiLabel} caseId={props.id} embedded onSaved={onSaved} />;
    case "cataract":
      return <CataractConfirmationForm aiLabel={props.aiLabel} caseId={props.id} embedded onSaved={onSaved} />;
  }
}

"use client";

import { useState } from "react";
import type { PatientProfile } from "@/lib/doctor/client";
import { PatientProfileCard } from "@/components/doctor/patients/patient-profile-card";
import { PatientProfileEditForm } from "@/components/doctor/patients/patient-profile-edit-form";

/** Owns the view/edit toggle for the patient chart's profile card
 * (app/doctor/patients/[id]) -- same small client-wrapper shape as
 * DoctorProfileView, kept separate from PatientProfileCard so that stays a
 * plain presentational component. No canEdit gate here (unlike
 * DoctorProfileView's session.id === doctor.id check): every /doctor/* page
 * is still auth-only, not per-doctor-scoped, matching PATCH /api/doctor/
 * patients/[id]'s own current phase-1 scope. */
export function PatientProfileView({ patient: initialPatient }: { patient: PatientProfile }) {
  const [patient, setPatient] = useState(initialPatient);
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <PatientProfileEditForm
        patient={patient}
        onCancel={() => setEditing(false)}
        onSaved={(updated) => {
          setPatient(updated);
          setEditing(false);
        }}
      />
    );
  }

  return <PatientProfileCard patient={patient} onEdit={() => setEditing(true)} />;
}

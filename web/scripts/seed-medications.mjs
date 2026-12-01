// Seeds the Medication catalogue (danh mục thuốc) with common ophthalmic
// drugs. Idempotent: upserts by name.
//
//   node --env-file=.env --env-file=.env.local scripts/seed-medications.mjs
//
// Sample catalogue for the demo -- dosages are typical starting regimens,
// the doctor edits each prescription line anyway.

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const MEDICATIONS = [
  // Hạ nhãn áp (glaucoma)
  { name: "Xalatan", activeIngredient: "Latanoprost", strength: "0.005%", form: "Thuốc nhỏ mắt", unit: "lọ", category: "Hạ nhãn áp", defaultDosage: "1 giọt/lần, 1 lần/ngày (buổi tối)" },
  { name: "Lumigan", activeIngredient: "Bimatoprost", strength: "0.01%", form: "Thuốc nhỏ mắt", unit: "lọ", category: "Hạ nhãn áp", defaultDosage: "1 giọt/lần, 1 lần/ngày (buổi tối)" },
  { name: "Timolol Maleate", activeIngredient: "Timolol", strength: "0.5%", form: "Thuốc nhỏ mắt", unit: "lọ", category: "Hạ nhãn áp", defaultDosage: "1 giọt/lần, 2 lần/ngày" },
  { name: "Alphagan P", activeIngredient: "Brimonidine", strength: "0.15%", form: "Thuốc nhỏ mắt", unit: "lọ", category: "Hạ nhãn áp", defaultDosage: "1 giọt/lần, 2–3 lần/ngày" },
  { name: "Azopt", activeIngredient: "Brinzolamide", strength: "1%", form: "Thuốc nhỏ mắt", unit: "lọ", category: "Hạ nhãn áp", defaultDosage: "1 giọt/lần, 2 lần/ngày" },
  { name: "Cosopt", activeIngredient: "Dorzolamide + Timolol", strength: "2% / 0.5%", form: "Thuốc nhỏ mắt", unit: "lọ", category: "Hạ nhãn áp", defaultDosage: "1 giọt/lần, 2 lần/ngày" },
  { name: "Diamox", activeIngredient: "Acetazolamide", strength: "250 mg", form: "Viên nén", unit: "viên", category: "Hạ nhãn áp", defaultDosage: "1 viên/lần, 2 lần/ngày" },

  // Kháng VEGF / võng mạc (tiêm nội nhãn)
  { name: "Eylea", activeIngredient: "Aflibercept", strength: "40 mg/ml", form: "Tiêm nội nhãn", unit: "lọ", category: "Kháng VEGF", defaultDosage: "Tiêm nội nhãn 2 mg (0.05 ml) tại cơ sở" },
  { name: "Lucentis", activeIngredient: "Ranibizumab", strength: "10 mg/ml", form: "Tiêm nội nhãn", unit: "lọ", category: "Kháng VEGF", defaultDosage: "Tiêm nội nhãn 0.5 mg (0.05 ml) tại cơ sở" },
  { name: "Avastin", activeIngredient: "Bevacizumab", strength: "25 mg/ml", form: "Tiêm nội nhãn", unit: "lọ", category: "Kháng VEGF", defaultDosage: "Tiêm nội nhãn 1.25 mg (0.05 ml) tại cơ sở" },

  // Kháng sinh
  { name: "Tobrex", activeIngredient: "Tobramycin", strength: "0.3%", form: "Thuốc nhỏ mắt", unit: "lọ", category: "Kháng sinh", defaultDosage: "1–2 giọt/lần, 4 lần/ngày" },
  { name: "Vigamox", activeIngredient: "Moxifloxacin", strength: "0.5%", form: "Thuốc nhỏ mắt", unit: "lọ", category: "Kháng sinh", defaultDosage: "1 giọt/lần, 3 lần/ngày" },
  { name: "Oflovid", activeIngredient: "Ofloxacin", strength: "0.3%", form: "Thuốc mỡ tra mắt", unit: "tuýp", category: "Kháng sinh", defaultDosage: "Tra 1 lần/ngày trước khi ngủ" },

  // Kháng viêm
  { name: "Pred Forte", activeIngredient: "Prednisolone acetate", strength: "1%", form: "Thuốc nhỏ mắt", unit: "lọ", category: "Kháng viêm", defaultDosage: "1 giọt/lần, 4 lần/ngày" },
  { name: "Tobradex", activeIngredient: "Tobramycin + Dexamethasone", strength: "0.3% / 0.1%", form: "Thuốc nhỏ mắt", unit: "lọ", category: "Kháng viêm", defaultDosage: "1 giọt/lần, 4 lần/ngày" },
  { name: "Nevanac", activeIngredient: "Nepafenac", strength: "0.1%", form: "Thuốc nhỏ mắt", unit: "lọ", category: "Kháng viêm", defaultDosage: "1 giọt/lần, 3 lần/ngày" },

  // Nước mắt nhân tạo / khô mắt
  { name: "Systane Ultra", activeIngredient: "Polyethylene glycol + Propylene glycol", strength: null, form: "Thuốc nhỏ mắt", unit: "lọ", category: "Nước mắt nhân tạo", defaultDosage: "1–2 giọt/lần khi khô mắt, tối đa 6 lần/ngày" },
  { name: "Refresh Tears", activeIngredient: "Carboxymethylcellulose", strength: "0.5%", form: "Thuốc nhỏ mắt", unit: "lọ", category: "Nước mắt nhân tạo", defaultDosage: "1–2 giọt/lần, 4 lần/ngày" },
  { name: "Hylo-Comod", activeIngredient: "Sodium hyaluronate", strength: "0.1%", form: "Thuốc nhỏ mắt", unit: "lọ", category: "Nước mắt nhân tạo", defaultDosage: "1 giọt/lần, 3 lần/ngày" },

  // Giãn đồng tử / liệt điều tiết
  { name: "Mydrin-P", activeIngredient: "Tropicamide + Phenylephrine", strength: "0.5% / 0.5%", form: "Thuốc nhỏ mắt", unit: "lọ", category: "Giãn đồng tử", defaultDosage: "1 giọt trước khám đáy mắt 15–20 phút" },
  { name: "Atropin", activeIngredient: "Atropine sulfate", strength: "1%", form: "Thuốc nhỏ mắt", unit: "lọ", category: "Giãn đồng tử", defaultDosage: "1 giọt/lần, 1–2 lần/ngày" },

  // Hỗ trợ võng mạc / bổ sung
  { name: "PreserVision AREDS 2", activeIngredient: "Vitamin C, E, Kẽm, Đồng, Lutein, Zeaxanthin", strength: null, form: "Viên nang", unit: "viên", category: "Bổ sung", defaultDosage: "1 viên/lần, 2 lần/ngày sau ăn" },
  { name: "Daflon", activeIngredient: "Diosmin + Hesperidin", strength: "500 mg", form: "Viên nén", unit: "viên", category: "Bổ sung", defaultDosage: "1 viên/lần, 2 lần/ngày" },

  // Bệnh nền (kê kèm khi cần)
  { name: "Glucophage", activeIngredient: "Metformin", strength: "500 mg", form: "Viên nén", unit: "viên", category: "Bệnh nền", defaultDosage: "1 viên/lần, 2 lần/ngày sau ăn" },
];

let created = 0;
for (const m of MEDICATIONS) {
  const res = await prisma.medication.upsert({ where: { name: m.name }, create: m, update: m });
  if (res.createdAt.getTime() === res.updatedAt.getTime()) created++;
}
console.log(`Medication catalogue: ${MEDICATIONS.length} entries (${created} new).`);
await prisma.$disconnect();

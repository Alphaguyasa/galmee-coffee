import type { TrustChecklist } from "@/lib/galmee/trust";

/**
 * Claims checklist for the trust page of this app. A feature is `live` only when it has
 * shipped here and the evidence named next to it passes. Repo paths are checked by
 * `trust-claims.test.ts`; database facts are re-read before a feature is switched on.
 * When a pending feature ships, set it live in the same commit as its test.
 */
export const TRUST_CHECKLIST: TrustChecklist = {
  tenant_isolation: { live: true, evidence: "supabase/tests/core_rls_test.sql supabase/tests/cf_rls_test.sql" },
  staff_logins: { live: true, evidence: "src/components/galmee/staff.test.ts" },
  // Coffee words: weighings and advances are read-only to every user (checked live 2026-12-20: SELECT only on
  // cf_purchases and cf_advances); managers cancel one with cf_void_purchase / cf_void_advance and a reason.
  ledger_no_edit: {
    live: true,
    evidence: "database: cf_purchases and cf_advances have only SELECT for users; corrections through cf_void_purchase / cf_void_advance (supabase/migrations/20261108231100_cf_rpcs.sql)",
    text: {
      en: "No. A saved weighing or advance cannot be edited or deleted, not by staff and not by the owner. A mistake is cancelled by a manager with a reason, and stays on the farmer's statement.",
      am: "አይቻልም። የተመዘገበ ሚዛን ወይም ቅድመ ክፍያ በሠራተኛም በባለቤትም ሊስተካከል ወይም ሊሰረዝ አይችልም። ስህተት በሥራ አስኪያጅ ከምክንያት ጋር ይሰረዛል፤ በአርሶ አደሩ መግለጫ ላይም ይታያል።",
      om: "Hin danda'amu. Madaallii ykn kaffaltii dursaa galmaa'e hojjetaanis abbaan qabeenyaas sirreessuu ykn haquu hin danda'u. Dogoggorri hoggansaan sababa wajjin haqama; ibsa qonnaan bulaa irrattis ni mul'ata.",
    },
  },
  // Covered by the sentence above for this app's own records.
  ledger_no_delete: { live: false, evidence: "" },
  server_copy: { live: true, evidence: "src/lib/offline/purchase-queue.test.ts" },
  sign_out_everywhere: { live: false, evidence: "" },
  offline_queue: {
    live: true,
    evidence: "src/lib/offline/purchase-queue.test.ts src/lib/offline/page-cache.test.ts",
    text: {
      en: "You keep weighing and paying farmers. Each weighing is saved on the phone and sent when the network is back, only once.",
      am: "መመዘንና ለአርሶ አደሮች መክፈል ይቀጥላሉ። እያንዳንዱ ሚዛን በስልኩ ላይ ተቀምጦ ኔትወርክ ሲመለስ አንድ ጊዜ ብቻ ይላካል።",
      om: "Madaaluu fi qonnaan bultootaaf kaffaluu itti fuftu. Madaalliin tokkoon tokkoon bilbila irratti kuufamee yeroo neetworkiin deebi'u al tokko qofa ergama.",
    },
  },
  nightly_backups: { live: false, evidence: "" },
  restore_drills: { live: false, evidence: "" },
  csv_export: { live: true, evidence: "src/lib/tenant-export.test.ts src/lib/xlsx.test.ts" },
  deletion_on_request: { live: false, evidence: "" },
  message_caps: { live: true, evidence: "notification sender: per-business daily cap, rows over the cap are skipped" },
  no_custody: { live: true, evidence: "the app records cash and Telebirr payments to farmers; it has no payment collection code" },
  disclosure: { live: true, evidence: "src/lib/galmee/trust.test.ts src/app/.well-known/security.txt/route.ts" },
  monday_numbers: { live: false, evidence: "" },
};

/** Where security reports go (shown on the trust page and in security.txt). */
export const SECURITY_CONTACT = "alphaguyasa@gmail.com";

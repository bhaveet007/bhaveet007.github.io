import type { Area } from "./types";

export default {
  slug: "loans", title: "Loans and interest", rail: "money",
  intro: "A loan is years of small calculations that must agree to the last paisa with the schedule, the ledger and the customer's statement.",
  demo: "own",
  groups: [
    { name: "Opening a loan", topics: [
      ["Loan application, approval, booking and disbursal", "Approval is a decision, booking creates the account and disbursal moves money. Interest starts at disbursal, so a failed transfer must undo booking."],
      ["Principal, interest, fees and penalties", "Track each separately, since tax, accounting and the order of recovery differ. One combined outstanding figure cannot be split again later."],
      ["Co-lending splits", "Two lenders fund fixed shares and may charge different rates. Round one share and give the other the remainder, so they always total exactly."],
    ] },
    { name: "Interest arithmetic", topics: [
      ["Reducing-balance versus flat-rate interest", "Flat interest is charged on the original amount throughout. At 12% flat over two years the true rate is close to 22%."],
      ["EMI calculation", "P × r × (1+r)^n / ((1+r)^n − 1) gives equal instalments. Early ones are mostly interest, later ones mostly principal."],
      ["Rounding rule for the final instalment", "Rounding each EMI leaves a few paise over the term. The last instalment absorbs them so the balance ends at exactly zero."],
      ["Day-count conventions", "Actual/365, Actual/360 and 30/360 give different interest for the same dates. Write the convention into the product and the test cases."],
      ["Broken-period interest", "The days between disbursal and the first full cycle are charged by day, either with the first instalment or collected up front."],
      ["Accrual versus posting", "Interest is earned daily but charged monthly. Accrue at high precision and round only when posting, or small errors build up."],
      ["XIRR and APR calculation", "Both describe the cost including fees and exact dates. XIRR is found by iteration, so it needs bounds and a check that it converged."],
    ] },
    { name: "Repayment", topics: [
      ["Statements and amortisation schedules", "The schedule splits each instalment into interest and principal. Keep every version, because a prepayment or rate change creates a new one."],
      ["Payment allocation waterfall", "A fixed order decides which dues a payment clears first. Paying charges before principal costs the customer more, and rules may restrict it."],
      ["Partial payment and prepayment", "A part payment leaves some dues open. Prepaying principal can shorten the term or lower the EMI, and shortening saves more interest."],
      ["Foreclosure", "Closing early means outstanding principal, interest up to that day and any permitted charge. Quote with an expiry date, because the amount changes daily."],
      ["Due-date and holiday rules", "Decide whether a due date on a holiday moves forward or back, and whether interest runs for the added days."],
      ["Reversal and failed debit", "A debit can bounce after it was credited. Undo the allocation in reverse, reopen the dues and apply any bounce fee once."],
    ] },
    { name: "When payments stop", topics: [
      ["Grace periods and delinquency", "Within grace no late fee applies, though interest may still run. Counting overdue days starts from the due date, not the end of grace."],
      ["Delinquency buckets", "Loans are grouped by days past due, such as 1 to 30 and 31 to 60. The movement between buckets predicts losses early."],
      ["Non-performing asset (NPA) classification", "In India a term loan overdue for more than 90 days is generally an NPA. Interest is then recognised only when received."],
      ["Moratorium handling", "Payments pause but interest usually continues. Adding it to principal raises the total, so show the customer the new schedule and cost."],
      ["Rescheduling and restructuring", "Changing the terms makes a new schedule from an effective date. The old one stays on record, and the classification may be affected."],
    ] },
    { name: "Running it every day", topics: [
      ["Job idempotency and reruns", "The accrual job will be rerun after a crash. A unique key on loan and business date stops a day being charged twice."],
      ["Reconciliation between schedule and ledger", "Compare principal outstanding on the schedule with the ledger every day. Small differences found early have few possible causes."],
    ] },
  ],
} satisfies Area;

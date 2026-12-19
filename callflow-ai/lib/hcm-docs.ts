// lib/hcm-docs.ts
// Assistive ATS resume signal parser and Payslip PDF generator

import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export function parseResumeSignals(text: string) {
  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = text.match(/\+?[\d][\d\s\-()]{7,18}\d/);
  const expMatch = text.match(/(\d+(?:\.\d+)?)\+?\s*(?:years?|yrs?)\s+(?:of\s+)?experience/i);
  const keywords = [
    "typescript", "javascript", "react", "next.js", "node.js", "python", "postgresql",
    "sql", "prisma", "docker", "aws", "kubernetes", "hr", "payroll", "accounting",
  ].filter((kw) => text.toLowerCase().includes(kw));

  return {
    extractedEmail: emailMatch?.[0] || null,
    extractedPhone: phoneMatch?.[0]?.trim() || null,
    estimatedYearsExperience: expMatch ? parseFloat(expMatch[1]) : null,
    matchedKeywords: keywords,
    wordCount: text.trim() ? text.trim().split(/\s+/).length : 0,
  };
}

export async function generatePayslipPdfBytes(payslip: {
  payPeriod: string;
  currency: string;
  grossSalaryCents: number;
  totalDeductionsCents: number;
  netSalaryCents: number;
  generatedAt: Date;
  organizationName: string;
  employeeName: string;
  employeeCode: string;
  basicSalaryCents?: number;
  allowancesCents?: number;
  taxDeductionCents?: number;
  otherDeductionsCents?: number;
}): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595, 842]);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const fmt = (cents: number) => `${payslip.currency} ${(cents / 100).toFixed(2)}`;
  let y = 780;

  const draw = (text: string, x: number, size = 11, bold = false) => {
    page.drawText(text, {
      x,
      y,
      size,
      font: bold ? fontBold : fontRegular,
      color: rgb(0.1, 0.1, 0.12),
    });
  };

  draw(payslip.organizationName, 50, 18, true);
  y -= 24;
  draw(`PAYSLIP — ${payslip.payPeriod}`, 50, 13, true);
  y -= 28;
  draw(`Employee: ${payslip.employeeName} (${payslip.employeeCode})`, 50, 11);
  y -= 18;
  draw(`Generated: ${new Date(payslip.generatedAt).toLocaleDateString()}`, 50, 10);
  y -= 30;

  const rows: Array<[string, string, boolean?]> = [
    ["Basic Salary", fmt(payslip.basicSalaryCents ?? payslip.grossSalaryCents)],
    ["Allowances", fmt(payslip.allowancesCents ?? 0)],
    ["Gross Salary", fmt(payslip.grossSalaryCents), true],
    ["Tax Deduction", fmt(payslip.taxDeductionCents ?? 0)],
    ["Other Deductions", fmt(payslip.otherDeductionsCents ?? 0)],
    ["Total Deductions", fmt(payslip.totalDeductionsCents), true],
    ["Net Salary", fmt(payslip.netSalaryCents), true],
  ];

  for (const [label, val, isBold] of rows) {
    draw(label, 50, 11, Boolean(isBold));
    draw(val, 420, 11, Boolean(isBold));
    y -= 22;
  }

  return pdfDoc.save();
}

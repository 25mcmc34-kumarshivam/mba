import PDFDocument from "pdfkit";
import type { Question } from "@/lib/questions";

const LETTERS = ["A", "B", "C", "D", "E"];

// Builds a printable PDF: questions first, then an answer key with solutions and tricks.
export function buildQuestionPdf(title: string, questions: Question[], chosen?: Record<string, number | null>): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 50, info: { Title: title } });
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.fontSize(18).text(title, { align: "left" });
    doc.moveDown(0.3).fontSize(10).fillColor("#555").text(`${questions.length} questions  |  Generated ${new Date().toLocaleString("en-IN")}`);
    doc.fillColor("#000").moveDown(1);

    questions.forEach((q, i) => {
      doc.fontSize(11).font("Helvetica-Bold").text(`Q${i + 1}. [${q.topic} | ${q.difficulty}]`);
      doc.font("Helvetica").fontSize(11).text(q.question, { lineGap: 2 });
      doc.moveDown(0.3);
      q.options.forEach((opt, idx) => doc.fontSize(10).text(`   ${LETTERS[idx]}) ${opt}`));
      doc.moveDown(0.8);
    });

    doc.addPage();
    doc.fontSize(16).font("Helvetica-Bold").text("Answer key and solutions");
    doc.moveDown(0.8);
    questions.forEach((q, i) => {
      doc.fontSize(11).font("Helvetica-Bold").text(`Q${i + 1}. Answer: ${LETTERS[q.answer]}) ${q.options[q.answer]}`);
      if (chosen) {
        const mine = chosen[q.id];
        const status = mine === undefined || mine === null ? "not answered" : mine === q.answer ? "correct" : `wrong (you chose ${LETTERS[mine]})`;
        doc.font("Helvetica").fontSize(10).fillColor("#555").text(`Your answer: ${status}`).fillColor("#000");
      }
      doc.font("Helvetica").fontSize(10).text(`Solution: ${q.solution}`, { lineGap: 2 });
      if (q.tricks) doc.fillColor("#1d4ed8").text(`Trick: ${q.tricks}`).fillColor("#000");
      doc.moveDown(0.8);
    });

    doc.end();
  });
}

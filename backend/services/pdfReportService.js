import PDFDocument from 'pdfkit';

/**
 * Generates a multi-page InterviewIQ PDF performance report from real MySQL data.
 * Pipes directly to the Express HTTP response stream.
 */
export function streamInterviewReportPdf(res, { candidate, reportData }) {
  const { interview, progress, rubric, questions, report } = reportData;

  const doc = new PDFDocument({
    size: 'A4',
    margin: 50,
    bufferPages: true,
    info: {
      Title: `InterviewIQ Report - ${interview.jobRole}`,
      Author: 'InterviewIQ',
    },
  });

  const safeRole = interview.jobRole.replace(/[^a-z0-9]+/gi, '_').toLowerCase();
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="InterviewIQ_Report_${safeRole}_${interview.interviewId}.pdf"`
  );

  doc.pipe(res);

  // Header Banner
  doc.rect(0, 0, doc.page.width, 85).fill('#0b1633');
  doc
    .fillColor('#ffffff')
    .fontSize(22)
    .font('Helvetica-Bold')
    .text('InterviewIQ', 50, 24);
  doc
    .fillColor('#93c5fd')
    .fontSize(10)
    .font('Helvetica')
    .text('AI-Powered Mock Interview & Candidate Performance Report', 50, 52);

  doc.moveDown(2.5);
  doc.fillColor('#0f172a');

  // Candidate & Interview Details
  doc.fontSize(14).font('Helvetica-Bold').text('Candidate & Session Overview', 50, 105);
  doc.moveTo(50, 124).lineTo(545, 124).strokeColor('#cbd5e1').stroke();

  doc.fontSize(10).font('Helvetica');
  const detailsY = 132;
  doc.text(`Candidate: ${candidate.fullName} (${candidate.email})`, 50, detailsY);
  doc.text(`Target Role: ${interview.jobRole} (${interview.experienceLevel})`, 50, detailsY + 16);
  doc.text(
    `Type & Difficulty: ${interview.interviewType} | ${interview.difficulty}`,
    50,
    detailsY + 32
  );
  doc.text(
    `Date: ${new Date(interview.createdAt).toLocaleDateString()} | Questions Attempted: ${progress.answeredCount}/${progress.totalQuestions} | Evaluated: ${rubric.evaluatedCount}`,
    50,
    detailsY + 48
  );

  // Overall Score Box
  doc.roundedRect(50, detailsY + 72, 495, 58, 8).fillAndStroke('#eff6ff', '#bfdbfe');
  doc
    .fillColor('#1e3a8a')
    .fontSize(12)
    .font('Helvetica-Bold')
    .text(`Overall Score: ${rubric.overallScore} / 100`, 66, detailsY + 86);
  doc
    .fillColor('#1d4ed8')
    .fontSize(12)
    .text(`Performance Grade: ${report.performanceGrade}`, 330, detailsY + 86);
  doc
    .fillColor('#334155')
    .fontSize(9)
    .font('Helvetica')
    .text(
      `Technical: ${rubric.technicalAccuracy} | Conceptual: ${rubric.conceptualUnderstanding} | Relevance: ${rubric.relevance} | Clarity: ${rubric.communicationClarity} | Completeness: ${rubric.completeness}`,
      66,
      detailsY + 106
    );

  doc.y = detailsY + 148;
  doc.fillColor('#0f172a');

  // AI Performance Summary
  doc.fontSize(13).font('Helvetica-Bold').text('Executive Performance Summary');
  doc.moveDown(0.3);
  doc.fontSize(10).font('Helvetica').text(report.overallAssessment || 'N/A');
  doc.moveDown(0.5);

  if (report.strongestAreas?.length > 0) {
    doc.fontSize(11).font('Helvetica-Bold').text('Strongest Areas:');
    doc.fontSize(10).font('Helvetica');
    report.strongestAreas.forEach((item) => doc.text(`• ${item}`, { indent: 10 }));
    doc.moveDown(0.4);
  }

  if (report.weakestAreas?.length > 0) {
    doc.fontSize(11).font('Helvetica-Bold').text('Areas Requiring Improvement:');
    doc.fontSize(10).font('Helvetica');
    report.weakestAreas.forEach((item) => doc.text(`• ${item}`, { indent: 10 }));
    doc.moveDown(0.4);
  }

  if (report.recommendations?.length > 0) {
    doc.fontSize(11).font('Helvetica-Bold').text('Personalized Recommendations:');
    doc.fontSize(10).font('Helvetica');
    report.recommendations.forEach((item) => doc.text(`• ${item}`, { indent: 10 }));
    doc.moveDown(0.8);
  }

  // Question-by-Question Evaluation
  doc.addPage();
  doc.fontSize(14).font('Helvetica-Bold').fillColor('#0f172a').text('Question-Wise Analysis');
  doc.moveDown(0.5);

  questions.forEach((q, idx) => {
    if (doc.y > 680) {
      doc.addPage();
    }

    doc
      .fontSize(11)
      .font('Helvetica-Bold')
      .fillColor('#1e3a8a')
      .text(`Q${idx + 1}. [${q.category}] ${q.questionText}`);
    doc.moveDown(0.2);

    doc.fontSize(9.5).font('Helvetica').fillColor('#334155');
    if (q.answer) {
      doc.text(`Your Answer: ${q.answer.answerText}`);
    } else {
      doc.text('Your Answer: (Not answered)');
    }
    doc.moveDown(0.2);

    if (q.evaluation) {
      doc
        .font('Helvetica-Bold')
        .fillColor('#0f172a')
        .text(
          `Score: ${q.evaluation.overallScore}/100 (Tech: ${q.evaluation.technicalAccuracy}, Concept: ${q.evaluation.conceptualUnderstanding}, Clarity: ${q.evaluation.communicationClarity})`
        );
      doc.font('Helvetica').fillColor('#334155');
      if (q.evaluation.strengths?.length > 0) {
        doc.text(`What was good: ${q.evaluation.strengths.join('; ')}`);
      }
      if (q.evaluation.weaknesses?.length > 0) {
        doc.text(`What was missing: ${q.evaluation.weaknesses.join('; ')}`);
      }
      if (q.evaluation.sampleAnswer) {
        doc.text(`Suggested Answer: ${q.evaluation.sampleAnswer}`);
      }
    }

    doc.moveDown(0.7);
  });

  // Add page numbers to every page
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i += 1) {
    doc.switchToPage(i);
    doc
      .fontSize(8.5)
      .fillColor('#64748b')
      .text(
        `InterviewIQ Performance Report • Page ${i + 1} of ${range.count}`,
        50,
        doc.page.height - 40,
        { align: 'center', width: doc.page.width - 100 }
      );
  }

  doc.end();
}

import type {
  DegreeDoc,
  MigrationDoc,
  ProvisionalDoc,
  StatementOfMarksDoc,
} from './types'

/**
 * Sample values for the document preview screen.
 *
 * Invented, not copied from the specimens the client supplied: those are real
 * students' records — names, parents' names, roll numbers and marks — and
 * they do not belong in a source repository. The field LENGTHS here match the
 * longest real ones, which is what the layout actually needs to be proved
 * against.
 */

export const SAMPLE_MARKS: StatementOfMarksDoc = {
  // The long form, because that is what buildStatementOfMarks actually
  // prints: `formatSerial(result.verifyToken, 'SOM')`. The client's specimens
  // carry a six-digit number, and a sample that copied them would be showing
  // a document the system never produces — the S.No. box has to be proved
  // against the string that really lands in it.
  serialNo: 'JNU-SOM-7K3M-Q9XA-2BCD',
  programme: 'BACHELOR OF COMPUTER APPLICATIONS',
  examLabel: 'I Sem Examination (DEC 2016)',
  candidateName: 'SPECIMEN CANDIDATE NAME',
  fatherName: 'SPECIMEN FATHER NAME',
  motherName: 'SPECIMEN MOTHER NAME',
  rollNo: '1462405',
  enrollmentNo: 'JNU-BCA-160926',
  attempt: '1',
  theoryMax: 100,
  theoryMin: 35,
  practicalMax: 50,
  practicalMin: 18,
  papers: [
    { code: 'BCA-101', name: 'CREATIVE ENGLISH', theory: 71, practical: null, totalMax: 100, totalObtained: 71 },
    { code: 'BCA-102', name: 'FOUNDATIONAL MATHEMATICS', theory: 66, practical: null, totalMax: 100, totalObtained: 66 },
    { code: 'BCA-103', name: 'DIGITAL COMPUTER FUNDAMENTALS', theory: 67, practical: null, totalMax: 100, totalObtained: 67 },
    { code: 'BCA-104', name: 'INTRODUCTION TO PROGRAMMING USING C', theory: 64, practical: null, totalMax: 100, totalObtained: 64 },
    { code: 'BCA-105', name: 'C PROGRAMMING LAB', theory: null, practical: 71, totalMax: 100, totalObtained: 71 },
  ],
  totals: { theory: 268, practical: 71, max: 500, obtained: 339 },
  remark: 'First Division',
  issuedOn: '09 MARCH 2017',
  place: 'Jodhpur',
  verifyUrl:
    'https://www.jodhpurnationaluniversityjodhpur.org/verify/marksheet/?sn=JNU-SOM-7K3M-Q9XA-2BCD',
  signatureUrl: '/images/university/signature-controller.png',
}

/** The final semester, which also carries the running-totals strip. */
export const SAMPLE_MARKS_FINAL: StatementOfMarksDoc = {
  ...SAMPLE_MARKS,
  serialNo: 'JNU-SOM-4T8N-P2VR-6HJS',
  verifyUrl:
    'https://www.jodhpurnationaluniversityjodhpur.org/verify/marksheet/?sn=JNU-SOM-4T8N-P2VR-6HJS',
  examLabel: 'VI Sem Examination (JUNE 2019)',
  papers: [
    { code: 'BCA-601', name: 'DESIGN AND ANALYSIS OF ALGORITHMS', theory: 67, practical: null, totalMax: 100, totalObtained: 67 },
    { code: 'BCA-602', name: 'CLIENT-SERVER COMPUTING', theory: 76, practical: null, totalMax: 100, totalObtained: 76 },
    { code: 'BCA-603', name: 'COMPUTER ARCHITECTURE', theory: 68, practical: null, totalMax: 100, totalObtained: 68 },
    { code: 'BCA-604', name: 'MULTIMEDIA APPLICATIONS', theory: 70, practical: null, totalMax: 100, totalObtained: 70 },
    { code: 'BCA-605', name: 'ADVANCED DATABASE MANAGEMENT SYSTEM LAB', theory: null, practical: 79, totalMax: 100, totalObtained: 79 },
  ],
  totals: { theory: 281, practical: 79, max: 500, obtained: 360 },
  summary: {
    columns: [
      { label: 'I SEM', obtained: 339, max: 500 },
      { label: 'II SEM', obtained: 333, max: 500 },
      { label: 'III SEM', obtained: 341, max: 500 },
      { label: 'IV SEM', obtained: 350, max: 500 },
      { label: 'V SEM', obtained: 342, max: 500 },
      { label: 'VI SEM', obtained: 360, max: 500 },
    ],
    grandTotal: { obtained: 2065, max: 3000 },
    result: 'PASS',
  },
  issuedOn: '10 SEPT. 2019',
}

export const SAMPLE_DEGREE: DegreeDoc = {
  rollAndYear: '1962410/2019',
  enrollmentNo: 'JNU-BCA-160926',
  candidateName: 'Specimen Candidate Name',
  division: 'FIRST',
  awardName: 'BACHELOR OF COMPUTER APPLICATIONS',
  awardAbbr: '(BCA)',
  examHeldOn: 'June 2019',
  dateOfIssue: '15/07/2020',
  establishmentLine:
    'The University has been established by the Jodhpur National University, Jodhpur Act, 2009 of Govt. of Rajasthan and is recognised as per Sec.2(f) of the U.G.C. Act,1956',
  chancellorSignatureUrl: '/images/university/signature-chancellor.png',
  viceChancellorSignatureUrl: '/images/university/signature-vice-chancellor.png',
}

export const SAMPLE_MIGRATION: MigrationDoc = {
  serialNo: '620940',
  candidateName: 'SPECIMEN CANDIDATE NAME',
  fatherName: 'SPECIMEN FATHER NAME',
  enrollmentNo: 'JNU-BCA-160926',
  place: 'Jodhpur',
  dated: '10-11-2019',
  signatureUrl: '/images/university/signature-asst-registrar.png',
  signatory: 'Asstt. Registrar',
}

export const SAMPLE_PROVISIONAL: ProvisionalDoc = {
  serialNo: '621406',
  rollNo: '1962410',
  candidateName: 'SPECIMEN CANDIDATE NAME',
  fatherName: 'SPECIMEN FATHER NAME',
  motherName: 'SPECIMEN MOTHER NAME',
  programme: 'BACHELOR OF COMPUTER APPLICATIONS',
  examSession: 'JUNE-2019',
  division: 'FIRST',
  place: 'Jodhpur',
  dated: '10-11-2019',
  signatureUrl: '/images/university/signature-registrar.png',
  signatory: 'Registrar',
  notes: [
    'The printed degree of passing the examination will be issued to him/her later on.',
    'In case of any mistake being detected during the preparation of the Provisional Certificate or brought to notice afterwards, the University will be fully empowered to correct the same.',
  ],
}

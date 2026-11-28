const GECME_NOTU = 60;
const FINAL_BARAJI = 50;

export const HISTOLOGY_PRACTICAL_WEIGHT = 0.08;
const HISTOLOGY_THEORY_WEIGHT = 1 - HISTOLOGY_PRACTICAL_WEIGHT;

export type Course = {
  id: number;
  name: string;
  credit: number;
  score: string;
  practicalId?: number;
};

export type SemesterCourses = { guz: Course[]; bahar: Course[] };
export type AllCoursesData = { sinif1: SemesterCourses; sinif2: SemesterCourses };

type CourseDefinition = [id: number, name: string, credit: number, practicalId?: number];

const defineCourses = (definitions: CourseDefinition[]): Course[] =>
  definitions.map(([id, name, credit, practicalId]) => ({ id, name, credit, practicalId, score: '' }));

// 2026–2027 müfredatı, DHF100/DHF200 ders satırlarındaki K sütunu (AKTS değil).
// Anatomi: 2 teorik + 1 pratik kredi. Histoloji: teorik/pratik birleşik 2,5 kredi.
export const DEFAULT_COURSES: AllCoursesData = {
  sinif1: {
    guz: defineCourses([
      [1, 'Anatomi I', 2],
      [10, 'Anatomi I Pratik', 1],
      [2, 'Fizyoloji I', 2],
      [3, 'Histoloji ve Embriyoloji I', 2.5, 11],
      [4, 'Organik Kimya', 2],
      [5, 'Diş Anatomisi ve Fizyolojisi', 1],
      [6, 'Dental Materyaller', 1],
      [7, 'Tıbbi Biyokimya', 2],
      [8, 'Tıbbi Biyoloji ve Genetik', 2],
      [9, 'Öğrenci Oryantasyonu ve Diş Hekimliği Tarihi', 1],
      [11, 'Histoloji ve Embriyoloji I Pratik', 0],
    ]),
    bahar: defineCourses([
      [101, 'Anatomi II', 2],
      [110, 'Anatomi II Pratik', 1],
      [102, 'Fizyoloji II', 2],
      [103, 'Histoloji ve Embriyoloji II (Teorik + Pratik)', 2.5],
      [104, 'Biyoistatistik', 1],
      [105, 'Diş Anatomisi ve Fizyolojisi', 1],
      [106, 'Dental Materyaller', 1],
      [107, 'Biyofizik', 2],
      [108, 'Mikrobiyoloji I', 1],
    ]),
  },
  sinif2: {
    // DHF200 başlığı 11/11 yazsa da ders satırlarının toplamı 10/12'dir.
    guz: defineCourses([
      [201, 'Protetik Diş Tedavisi', 2],
      [202, 'Restoratif Diş Tedavisi', 2],
      [203, 'Endodonti', 2],
      [204, 'Patoloji I', 1],
      [205, 'Mikrobiyoloji II', 1],
      [206, 'Periodontoloji', 1],
      [208, 'Farmakoloji I', 1],
    ]),
    bahar: defineCourses([
      [301, 'Protetik Diş Tedavisi', 2],
      [302, 'Restoratif Diş Tedavisi', 2],
      [303, 'Endodonti', 2],
      [304, 'Ağız Diş ve Çene Radyolojisi', 1],
      [305, 'Ağız Diş ve Çene Cerrahisi', 2],
      [306, 'Periodontoloji', 1],
      [307, 'Kariyer Planlama', 1],
      [308, 'Pedodonti', 1],
    ]),
  },
};

function readScore(score: unknown): number | undefined {
  if (typeof score !== 'string' || score.trim() === '') return;
  const value = Number(score);
  if (Number.isFinite(value) && value >= 0 && value <= 100) return value;
}

function combineHistology(theory: number, practical?: number) {
  return practical === undefined
    ? theory
    : theory * HISTOLOGY_THEORY_WEIGHT + practical * HISTOLOGY_PRACTICAL_WEIGHT;
}

function restoreSemester(defaults: Course[], saved: unknown, mergeBaharHistology = false): Course[] {
  const scores = new Map<number, number>();
  if (Array.isArray(saved)) {
    for (const course of saved) {
      const score = readScore(course?.score);
      if (typeof course?.id === 'number' && score !== undefined) scores.set(course.id, score);
    }
  }

  return defaults.map((course) => {
    let score = scores.get(course.id);
    // Eski sürümlerde bahar histoloji pratiği ayrı kaydedilmiş olabiliyordu.
    if (mergeBaharHistology && course.id === 103 && score !== undefined) {
      score = combineHistology(score, scores.get(111));
    }
    return { ...course, score: score === undefined ? '' : String(score) };
  });
}

export function restoreCourses(saved: string | null): AllCoursesData {
  if (!saved) return DEFAULT_COURSES;
  try {
    const data = JSON.parse(saved) as Partial<{
      sinif1: Partial<SemesterCourses>;
      sinif2: Partial<SemesterCourses>;
    }> | null;
    return {
      sinif1: {
        guz: restoreSemester(DEFAULT_COURSES.sinif1.guz, data?.sinif1?.guz),
        bahar: restoreSemester(DEFAULT_COURSES.sinif1.bahar, data?.sinif1?.bahar, true),
      },
      sinif2: {
        guz: restoreSemester(DEFAULT_COURSES.sinif2.guz, data?.sinif2?.guz),
        bahar: restoreSemester(DEFAULT_COURSES.sinif2.bahar, data?.sinif2?.bahar),
      },
    };
  } catch {
    return DEFAULT_COURSES;
  }
}

function calculateSemester(courses: Course[]) {
  const scores = new Map(courses.map(({ id, score }) => [id, readScore(score)]));
  let weightedScore = 0;
  let gradedCredits = 0;
  let totalCredits = 0;

  for (const course of courses) {
    if (!course.credit) continue;
    totalCredits += course.credit;
    const score = scores.get(course.id);
    if (score === undefined) continue;
    const grade = course.practicalId === undefined
      ? score
      : combineHistology(score, scores.get(course.practicalId));
    weightedScore += grade * course.credit;
    gradedCredits += course.credit;
  }

  return { average: gradedCredits ? weightedScore / gradedCredits : 0, totalCredits };
}

export function calculateBlockResults({ guz, bahar }: SemesterCourses) {
  const fall = calculateSemester(guz);
  const spring = calculateSemester(bahar);
  const vizeAvg = (fall.average * fall.totalCredits + spring.average * spring.totalCredits)
    / (fall.totalCredits + spring.totalCredits);
  // Mevcut %50 vize / %50 final kuralı. Ara ortalamalar yuvarlanmaz.
  const neededFinal = Math.max(FINAL_BARAJI, Math.ceil(2 * GECME_NOTU - vizeAvg - 1e-10));
  return { guzAvg: fall.average, baharAvg: spring.average, vizeAvg, neededFinal };
}

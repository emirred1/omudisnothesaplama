'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  calculateBlockResults,
  DEFAULT_COURSES,
  HISTOLOGY_PRACTICAL_WEIGHT,
  restoreCourses,
  type AllCoursesData,
  type Course,
  type SemesterCourses,
} from '@/lib/ders-bloklari';
import { analytics } from '@/lib/analytics';
import styles from './GradeCalculator.module.css';

const SCORES_KEY = 'uni_data_2026_2027';
const LEGACY_SCORES_KEY = 'uni_data_v9';
const format = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });
const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;
type Period = keyof SemesterCourses;
type ClassKey = keyof AllCoursesData;
const PERIODS = ['guz', 'bahar'] as const;
const PERIOD_NAMES = { guz: 'Güz', bahar: 'Bahar' } as const;
type IconName = 'moon' | 'sun' | 'arrow' | 'reset' | 'check' | 'info' | 'target';

function Icon({ name, className }: { name: IconName; className?: string }) {
  const paths: Record<IconName, React.ReactNode> = {
    moon: <path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z" />,
    sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4" /></>,
    arrow: <path d="M5 12h14m-6-6 6 6-6 6" />,
    reset: <><path d="M3 10a9 9 0 1 1 2 8M3 4v6h6" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6m0-10v.01" /></>,
    target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>,
  };
  return <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function ScoreInput({ course, period, onChange }: {
  course: Course;
  period: Period;
  onChange: (id: number, value: string, period: Period) => void;
}) {
  const id = `score-${period}-${course.id}`;
  return (
    <div className={styles.scoreField}>
      <input
        id={id}
        aria-label={`${course.name} notu (0–100)`}
        type="number"
        inputMode="decimal"
        min={0}
        max={100}
        step="any"
        autoComplete="off"
        placeholder="—"
        value={course.score}
        data-filled={course.score !== ''}
        onChange={(event) => onChange(course.id, event.target.value, period)}
      />
    </div>
  );
}

function CourseList({ courses, period, classKey, onChange }: {
  courses: Course[];
  period: Period;
  classKey: ClassKey;
  onChange: (id: number, value: string, period: Period) => void;
}) {
  const pairs = classKey === 'sinif1'
    ? period === 'guz' ? [{ theory: 1, practical: 10 }, { theory: 3, practical: 11 }] : [{ theory: 101, practical: 110 }]
    : [];
  const visible = courses.filter((course) => !pairs.some((pair) => pair.practical === course.id));

  return (
    <ol className={styles.courseList}>
      {visible.map((course, index) => {
        const pair = pairs.find((group) => group.theory === course.id);
        const practical = courses.find((item) => item.id === pair?.practical);
        return (
          <li key={course.id} className={styles.course}>
            <div className={styles.courseRow}>
              <span className={styles.courseNumber} aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
              <div className={styles.courseName}>
                <label htmlFor={`score-${period}-${course.id}`}>{course.name}</label>
                <p>{format.format(course.credit)} kredi{practical ? ' · Teorik' : ''}</p>
              </div>
              <ScoreInput course={course} period={period} onChange={onChange} />
            </div>
            {practical && (
              <div className={styles.practicalRow}>
                <div className={styles.practicalName}>
                  <label htmlFor={`score-${period}-${practical.id}`}>Laboratuvar / Pratik</label>
                  <span>{course.id === 3 ? `%${HISTOLOGY_PRACTICAL_WEIGHT * 100} etki` : `${practical.credit} kredi`}</span>
                </div>
                <ScoreInput course={practical} period={period} onChange={onChange} />
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export default function GradeCalculator() {
  const hydrated = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  return hydrated ? <Calculator /> : <div className="min-h-screen bg-zinc-50" />;
}

function Calculator() {
  const [allCourses, setAllCourses] = useState(() => restoreCourses(
    localStorage.getItem(SCORES_KEY) ?? localStorage.getItem(LEGACY_SCORES_KEY)
  ));
  const [activeClass, setActiveClass] = useState<ClassKey>(() =>
    localStorage.getItem('uni_class_v9') === 'sinif2' ? 'sinif2' : 'sinif1'
  );
  const [period, setPeriod] = useState<Period>('guz');
  const [classSlide, setClassSlide] = useState<'left' | 'right'>();
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('uni_theme_v9') === 'dark');
  const scoreTrackedKeys = useRef(new Set<string>());

  useEffect(() => {
    localStorage.setItem('uni_theme_v9', darkMode ? 'dark' : 'light');
    localStorage.setItem(SCORES_KEY, JSON.stringify(allCourses));
    localStorage.setItem('uni_class_v9', activeClass);
  }, [allCourses, activeClass, darkMode]);

  function updateScore(id: number, value: string, selectedPeriod: Period) {
    if (!Number.isFinite(Number(value)) || Number(value) > 100 || Number(value) < 0) return;
    if (value !== '') {
      const key = `${activeClass}-${selectedPeriod}`;
      if (!scoreTrackedKeys.current.has(key)) {
        scoreTrackedKeys.current.add(key);
        analytics.scoreEntered(activeClass, selectedPeriod);
      }
    }
    setAllCourses((prev) => ({
      ...prev,
      [activeClass]: {
        ...prev[activeClass],
        [selectedPeriod]: prev[activeClass][selectedPeriod].map((course) => course.id === id ? { ...course, score: value } : course),
      },
    }));
  }

  function resetScores() {
    analytics.clearScores(activeClass, period);
    scoreTrackedKeys.current.delete(`${activeClass}-${period}`);
    setAllCourses((prev) => ({
      ...prev,
      [activeClass]: { ...prev[activeClass], [period]: DEFAULT_COURSES[activeClass][period] },
    }));
  }

  const current = allCourses[activeClass];
  const courses = current[period];
  const results = calculateBlockResults(current);
  const entered = courses.filter((course) => course.score !== '').length;
  const all = [...current.guz, ...current.bahar];
  const totalEntered = all.filter((course) => course.score !== '').length;
  const hasScores = totalEntered > 0;
  const isComplete = totalEntered === all.length;
  const totalCredit = courses.reduce((total, course) => total + course.credit, 0);
  const periodName = PERIOD_NAMES[period];
  const className = activeClass === 'sinif1' ? 'Dönem 1' : 'Dönem 2';

  return (
    <div className={`${styles.app} ${darkMode ? 'bg-black text-zinc-100' : 'bg-zinc-50 text-zinc-900'}`} data-theme={darkMode ? 'dark' : 'light'}>
      <a href="#dersler" className={styles.skipLink}>Ders notlarına geç</a>
      <div className={styles.container}>
        <header className={styles.header}>
          <div className={styles.brand}>
            <span className={styles.brandTitle}>OMÜ <span>Diş Not</span></span>
          </div>
          <div className={styles.headerActions}>
            <span className={styles.academicYear}>2026–2027</span>
            <button className={styles.iconButton} aria-label={darkMode ? 'Açık temaya geç' : 'Koyu temaya geç'} title={darkMode ? 'Açık tema' : 'Koyu tema'} onClick={() => {
              setDarkMode(!darkMode);
              analytics.toggleTheme(darkMode ? 'light' : 'dark');
            }}><Icon name={darkMode ? 'sun' : 'moon'} /></button>
          </div>
        </header>

        <main>
          <section className={styles.intro} aria-labelledby="page-title">
            <div>
              <p className={styles.eyebrow}><span /> ONDOKUZ MAYIS ÜNİVERSİTESİ · DİŞ HEKİMLİĞİ</p>
              <h1 id="page-title" className={styles.srOnly}>OMÜ Diş Not Hesaplama</h1>
              <p className={styles.introDescription}>Ders bloğu ortalamanı ve final hedefini hesapla.</p>
            </div>
          </section>

          <div className={styles.workspace}>
            <section id="dersler" className={styles.coursePanel} aria-labelledby="courses-title">
              <div className={styles.panelHeader}>
                <div><p className={styles.sectionKicker}>01 / NOT GİRİŞİ</p><h2 id="courses-title">Derslerin</h2></div>
                <div className={styles.pickers}>
                  <div className={styles.segmentedPicker} data-second={activeClass === 'sinif2'} role="group" aria-label="Dönem seçimi">
                    {(['sinif1', 'sinif2'] as const).map((key, index) => (
                      <button key={key} type="button" aria-pressed={activeClass === key} aria-controls="course-list" onClick={() => {
                        if (activeClass === key) return;
                        setClassSlide(key === 'sinif1' ? 'left' : 'right');
                        setActiveClass(key);
                        analytics.selectDonem(key === 'sinif1' ? 'donem_1' : 'donem_2');
                      }}>Dönem {index + 1}</button>
                    ))}
                  </div>
                  <div className={styles.segmentedPicker} data-second={period === 'bahar'} role="group" aria-label="Yarıyıl seçimi">
                    {PERIODS.map((key) => (
                      <button key={key} type="button" aria-pressed={period === key} aria-controls="course-list" onClick={() => {
                        if (period === key) return;
                        setPeriod(key);
                        analytics.selectYariyil(key);
                      }}>{PERIOD_NAMES[key]}</button>
                    ))}
                  </div>
                </div>
              </div>

              <div className={styles.listHeading}>
                <span>DERS / KREDİ <span className={styles.creditBadge}>{format.format(totalCredit)} kredi</span></span>
                <span>NOT <span className={styles.range}>/ 100</span></span>
              </div>
              <div id="course-list" className={styles.courseViewport}>
                <div key={activeClass} className={styles.classSlide} data-direction={classSlide}>
                  <div className={styles.courseTrack} data-second={period === 'bahar'}>
                    {PERIODS.map((key) => (
                      <div key={key} className={styles.courseSlide} inert={key !== period} role="group" aria-label={`${className} ${PERIOD_NAMES[key]} dersleri`}>
                        <CourseList courses={current[key]} classKey={activeClass} period={key} onChange={updateScore} />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div className={styles.panelFooter}>
                <p><Icon name="check" /> {entered}/{courses.length} not girildi</p>
                <button className={styles.resetButton} disabled={entered === 0} onClick={resetScores} aria-label={`${periodName} yarıyılı notlarını temizle`}><Icon name="reset" /> Temizle</button>
              </div>
            </section>

            <aside id="sonuclar" className={styles.sidebar} aria-labelledby="results-title">
              <section className={styles.resultCard}>
                <p className={`${styles.sectionKicker} ${styles.resultHeader}`}>02 / SONUÇLARIN</p>
                <div className={styles.semesterResults}>
                  <div><p>Güz ortalaması</p><strong>{current.guz.some((course) => course.score !== '') ? format.format(results.guzAvg) : '—'}</strong></div>
                  <div><p>Bahar ortalaması</p><strong>{current.bahar.some((course) => course.score !== '') ? format.format(results.baharAvg) : '—'}</strong></div>
                </div>

                <h2 id="results-title">Genel vize ortalaman</h2>
                <div className={styles.average} aria-live="polite" aria-atomic="true"><span className={styles.srOnly}>Genel vize ortalaması: </span>{hasScores ? format.format(results.vizeAvg) : '—'}<span className={styles.outOf}>/ 100</span></div>
                <p className={styles.resultCaption}>Yıl sonu notuna %50 etkili</p>

                <div className={styles.finalTarget}>
                  <div className={styles.targetHeading}><Icon name="target" /><h3>Final hedefin</h3></div>
                  <div className={styles.targetValue}>{hasScores ? results.neededFinal : '—'}<span>{hasScores ? 'en az puan' : 'notlarını bekliyor'}</span></div>
                  <p>{!hasScores ? 'İlk notunu gir, hedefin burada belirsin.' : results.neededFinal > 100 ? 'Girdiğin notlarla gereken final puanı 100’ü aşıyor.' : 'Geçme notu 60, final barajı 50 esas alınır.'}</p>
                </div>
                <p className={styles.partialNote}><Icon name={isComplete ? 'check' : 'info'} />{isComplete ? 'Tüm notların girildi. Hesabın hazır.' : hasScores ? 'Eksik notlar var. Sonucun, girdikçe güncellenir.' : 'Hesaplama için ders notlarını girmeye başla.'}</p>
              </section>

              <section className={styles.guideCard} aria-labelledby="guide-title">
                <div className={styles.guideTitle}><span className={styles.guideIcon}><Icon name="info" /></span><h2 id="guide-title">Nasıl hesaplanıyor?</h2></div>
                <p>Ders notların, müfredattaki <strong>kredi değerleriyle</strong> ağırlıklandırılır. AKTS kullanılmaz.</p>
                <div className={styles.formula}><span>Vize <strong>%50</strong></span><span>+</span><span>Final <strong>%50</strong></span></div>
                <details className={styles.details}><summary>Hesaplama detayları</summary><div>
                  <p>Güz ve bahar ortalamaları, yarıyılın toplam ders bloğu kredileriyle birleştirilir. Boş ders notları yarıyıl ortalamasına katılmaz; tamamen boş bir yarıyıl genel hesapta 0 kabul edilir.</p>
                  <p>Dönem 1 anatomi: 2 kredi teorik + 1 kredi pratik. Güz histoloji: %92 teorik + %8 pratik; toplam 2,5 kredi. Bahar histolojisine birleşik not girilir.</p>
                  <p>Yalnızca ders blokları dahildir. Final hedefi bir üst tam puana yuvarlanır.</p>
                </div></details>
              </section>
              <p className={styles.savedNote}><Icon name="check" /> Notların bu tarayıcıda otomatik saklanır.</p>
            </aside>
          </div>
        </main>

        <footer className={styles.footer}>
          <div className={styles.footerTop}><a href="https://www.instagram.com/emirdemyr/" target="_blank" rel="noopener noreferrer">Made by <strong>Emir</strong> <Icon name="arrow" /></a></div>
          <p>Bu site, üniversitenin resmî not hesaplama aracı değildir. Hesaplamalar küçük hatalar içerebilir.</p>
        </footer>
      </div>
    </div>
  );
}

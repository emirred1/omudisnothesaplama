'use client';

import { useState, useEffect, useRef, useSyncExternalStore } from 'react';
import { analytics } from '@/lib/analytics';
import {
  calculateBlockResults,
  DEFAULT_COURSES,
  HISTOLOGY_PRACTICAL_WEIGHT,
  restoreCourses,
  type AllCoursesData,
  type Course,
  type SemesterCourses,
} from '@/lib/ders-bloklari';

// ==========================================
// 1. AYARLAR VE MÜFREDAT
// ==========================================

const UNI_NAME_LINE1 = "Ondokuz Mayıs Üniversitesi"; 
const UNI_NAME_LINE2 = "Diş Hekimliği Fakültesi";
const BASLIK_ALT = "ORTALAMA HESAPLAMA"; 

const SCORES_KEY = 'uni_data_2026_2027';
const LEGACY_SCORES_KEY = 'uni_data_v9';
const averageFormat = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });
const subscribeToHydration = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

type PracticalDisplay = 'weighted' | 'credit';

type TheoryPracticalGroup = {
  theoryId: number;
  practicalId: number;
  practicalDisplay: PracticalDisplay;
};

const DONEM1_GUZ_GROUPS: TheoryPracticalGroup[] = [
  { theoryId: 1, practicalId: 10, practicalDisplay: 'credit' },
  { theoryId: 3, practicalId: 11, practicalDisplay: 'weighted' },
];

const DONEM1_BAHAR_GROUPS: TheoryPracticalGroup[] = [
  { theoryId: 101, practicalId: 110, practicalDisplay: 'credit' },
];

type CourseGroupItem = {
  kind: 'group';
  theory: Course;
  practical: Course;
  practicalDisplay: PracticalDisplay;
};
type CourseListItem = Course | CourseGroupItem;

const buildGroupedCourseList = (
  courses: Course[],
  groups: TheoryPracticalGroup[],
  enabled: boolean
): CourseListItem[] => {
  if (!enabled || groups.length === 0) return courses;

  const byId = Object.fromEntries(courses.map((c) => [c.id, c]));
  const practicalIds = new Set(groups.map((g) => g.practicalId));
  const items: CourseListItem[] = [];

  for (const course of courses) {
    if (practicalIds.has(course.id)) continue;

    const group = groups.find((g) => g.theoryId === course.id);
    if (group && byId[group.practicalId]) {
      items.push({
        kind: 'group',
        theory: course,
        practical: byId[group.practicalId],
        practicalDisplay: group.practicalDisplay,
      });
    } else {
      items.push(course);
    }
  }

  return items;
};

// ==========================================
// KODUN GERİ KALANI
// ==========================================

function SemesterCourseList({
  items,
  period,
  darkMode,
  onScoreChange,
}: {
  items: CourseListItem[];
  period: 'guz' | 'bahar';
  darkMode: boolean;
  onScoreChange: (id: number, value: string, period: 'guz' | 'bahar') => void;
}) {
  const scoreInputClass = (size: 'md' | 'sm') =>
    `w-full bg-transparent text-center font-bold outline-none ${
      size === 'md' ? 'text-lg' : 'text-base'
    } ${darkMode ? 'text-emerald-400 placeholder:text-zinc-800' : 'text-emerald-600 placeholder:text-zinc-200'}`;

  return (
    <div className="space-y-3 mb-6">
      {items.map((item) => {
        if ('kind' in item && item.kind === 'group') {
          const { theory, practical, practicalDisplay } = item;
          return (
            <div
              key={`group-${theory.id}`}
              className={`rounded-2xl border transition-colors overflow-hidden ${
                darkMode ? 'bg-zinc-900/50 border-zinc-800' : 'bg-white border-zinc-100 shadow-sm'
              }`}
            >
              <div className="flex items-center gap-3 p-3">
                <input
                  type="text"
                  value={theory.name}
                  readOnly
                  className={`flex-grow bg-transparent border-none outline-none text-sm font-medium cursor-default ${
                    darkMode ? 'text-zinc-300' : 'text-zinc-700'
                  }`}
                />
                <div className="flex flex-col items-center w-12">
                  <label className="text-[8px] font-bold text-zinc-500 uppercase">KREDİ</label>
                  <input
                    type="number"
                    value={theory.credit}
                    readOnly
                    className={`w-full text-center bg-transparent border-none outline-none font-bold cursor-default ${
                      darkMode ? 'text-zinc-500' : 'text-zinc-400'
                    }`}
                  />
                </div>
                <div className="flex flex-col items-center w-16">
                  <label className="text-[8px] font-bold text-zinc-500 uppercase">TEORİK</label>
                  <input
                    type="number"
                    value={theory.score}
                    placeholder="-"
                    min={0}
                    max={100}
                    onChange={(e) => onScoreChange(theory.id, e.target.value, period)}
                    className={scoreInputClass('md')}
                  />
                </div>
              </div>
              <div
                className={`mx-3 mb-3 flex items-center gap-2 rounded-xl border-l-2 py-2 pl-3 pr-2 ${
                  darkMode ? 'border-zinc-600/80 bg-zinc-950/60' : 'border-zinc-300 bg-zinc-50'
                }`}
              >
                <span
                  className={`flex-grow text-[11px] font-medium ${
                    darkMode ? 'text-zinc-500' : 'text-zinc-500'
                  }`}
                >
                  Pratik
                </span>
                <div className="flex flex-col items-center w-10 shrink-0">
                  <label className="text-[7px] font-bold text-zinc-500 uppercase">
                    {practicalDisplay === 'weighted' ? 'Etki' : 'Kredi'}
                  </label>
                  {practicalDisplay === 'weighted' ? (
                    <span
                      className={`text-[10px] font-bold ${
                        darkMode ? 'text-zinc-600' : 'text-zinc-400'
                      }`}
                    >
                      %{HISTOLOGY_PRACTICAL_WEIGHT * 100}
                    </span>
                  ) : (
                    <span
                      className={`text-[10px] font-bold ${
                        darkMode ? 'text-zinc-600' : 'text-zinc-400'
                      }`}
                    >
                      {practical.credit}
                    </span>
                  )}
                </div>
                <div className="flex flex-col items-center w-14 shrink-0">
                  <label className="text-[7px] font-bold text-zinc-500 uppercase">Puan</label>
                  <input
                    type="number"
                    value={practical.score}
                    placeholder="-"
                    min={0}
                    max={100}
                    onChange={(e) => onScoreChange(practical.id, e.target.value, period)}
                    className={scoreInputClass('sm')}
                  />
                </div>
              </div>
            </div>
          );
        }

        const course = item as Course;
        return (
          <div
            key={course.id}
            className={`flex items-center gap-3 p-3 rounded-2xl border transition-colors ${
              darkMode ? 'bg-zinc-900/50 border-zinc-800' : 'bg-white border-zinc-100 shadow-sm'
            }`}
          >
            <input
              type="text"
              value={course.name}
              readOnly
              className={`flex-grow bg-transparent border-none outline-none text-sm font-medium cursor-default ${
                darkMode ? 'text-zinc-400' : 'text-zinc-700'
              }`}
            />
            <div className="flex flex-col items-center w-12">
              <label className="text-[8px] font-bold text-zinc-500 uppercase">KREDİ</label>
              <input
                type="number"
                value={course.credit}
                readOnly
                className={`w-full text-center bg-transparent border-none outline-none font-bold cursor-default ${
                  darkMode ? 'text-zinc-500' : 'text-zinc-400'
                }`}
              />
            </div>
            <div className="flex flex-col items-center w-16">
              <label className="text-[8px] font-bold text-zinc-500 uppercase">PUAN</label>
              <input
                type="number"
                value={course.score}
                placeholder="-"
                min={0}
                max={100}
                onChange={(e) => onScoreChange(course.id, e.target.value, period)}
                className={scoreInputClass('md')}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function Home() {
  const isHydrated = useSyncExternalStore(subscribeToHydration, getClientSnapshot, getServerSnapshot);
  return isHydrated ? <Calculator /> : null;
}

function Calculator() {
  const [allCourses, setAllCourses] = useState(() => restoreCourses(
    localStorage.getItem(SCORES_KEY) ?? localStorage.getItem(LEGACY_SCORES_KEY)
  ));
  
  const [activeClass, setActiveClass] = useState<keyof AllCoursesData>(() =>
    localStorage.getItem('uni_class_v9') === 'sinif2' ? 'sinif2' : 'sinif1'
  );
  const [activeTab, setActiveTab] = useState<keyof SemesterCourses>('guz');

  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('uni_theme_v9') === 'dark');
  const scoreTrackedKeys = useRef(new Set<string>());

  useEffect(() => {
    localStorage.setItem('uni_theme_v9', darkMode ? 'dark' : 'light');
    localStorage.setItem(SCORES_KEY, JSON.stringify(allCourses));
    localStorage.setItem('uni_class_v9', activeClass);
  }, [allCourses, activeClass, darkMode]);

  // NOT: Artık hem Güz hem Bahar aynı anda render edildiği için
  // updateScore fonksiyonunun hangi dönemi güncellediğini bilmesi gerek.
  const updateScore = (id: number, value: string, period: 'guz' | 'bahar') => {
    if (Number(value) > 100) return;
    if (Number(value) < 0) return;

    if (value !== '') {
      const trackKey = `${activeClass}-${period}`;
      if (!scoreTrackedKeys.current.has(trackKey)) {
        scoreTrackedKeys.current.add(trackKey);
        analytics.scoreEntered(activeClass, period);
      }
    }

    setAllCourses((prev) => {
      return {
        ...prev,
        [activeClass]: {
          ...prev[activeClass],
          [period]: prev[activeClass][period].map((c) =>
            c.id === id ? { ...c, score: value } : c
          ),
        },
      };
    });
  };

  const resetCurrentScores = () => {
    analytics.clearScores(activeClass, activeTab);

    scoreTrackedKeys.current.delete(`${activeClass}-${activeTab}`);

    setAllCourses((prev) => ({
      ...prev,
      [activeClass]: {
        ...prev[activeClass],
        [activeTab]: DEFAULT_COURSES[activeClass][activeTab],
      },
    }));
  };

  // Şu anki sınıfın dersleri (Dönem ayrımı yapmadan alıyoruz, çünkü ikisini de çizeceğiz)
  const currentClassData = allCourses[activeClass];
  const results = calculateBlockResults(currentClassData);
  const groupDonem1Courses = activeClass === 'sinif1';
  const guzDisplayItems = buildGroupedCourseList(
    currentClassData.guz,
    DONEM1_GUZ_GROUPS,
    groupDonem1Courses
  );
  const baharDisplayItems = buildGroupedCourseList(
    currentClassData.bahar,
    DONEM1_BAHAR_GROUPS,
    groupDonem1Courses
  );

  return (
    <main className={`min-h-screen transition-all duration-700 flex flex-col items-center justify-center p-6 text-[13px] overflow-hidden ${darkMode ? 'bg-black text-zinc-100' : 'bg-zinc-50 text-zinc-900'}`}>
      
      {/* Sağ Üst Kontroller */}
      <div className="fixed top-6 right-6 flex items-center gap-2 z-50">
        <button onClick={resetCurrentScores} title="Temizle" className={`p-3 rounded-full transition-all active:scale-90 ${darkMode ? 'bg-zinc-900 text-zinc-500 border border-zinc-800' : 'bg-white shadow-sm text-zinc-400 border border-zinc-100'}`}>
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>
        </button>
        <button
          onClick={() => {
            const nextDark = !darkMode;
            setDarkMode(nextDark);
            analytics.toggleTheme(nextDark ? 'dark' : 'light');
          }}
          className={`p-3 rounded-full transition-all active:scale-90 ${darkMode ? 'bg-zinc-900 text-zinc-400 border border-zinc-800' : 'bg-white shadow-sm text-zinc-600 border border-zinc-100'}`}
        >
          {darkMode ? 
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg> : 
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
          }
        </button>
      </div>

      <div className={`w-full max-w-md flex-grow flex flex-col justify-center py-10 overflow-hidden`}>
        <header className="mb-8 text-center z-10 relative">
          <h1 className={`text-3xl font-light tracking-tight ${darkMode ? 'text-white' : 'text-zinc-800'}`}>
            {UNI_NAME_LINE1}
            <span className="block mt-1 font-medium">{UNI_NAME_LINE2}</span>
          </h1>
          <p className="text-zinc-500 text-[10px] mt-3 font-medium uppercase tracking-[0.3em]">{BASLIK_ALT}</p>
          <p className="mt-2 text-[10px] text-zinc-500">2026–2027 · Ders blokları · Kredi ağırlıklı</p>
        
          {/* SEÇİM KUTUSU */}
          <div className={`mt-8 inline-flex flex-col p-1.5 rounded-[20px] transition-all w-64 ${darkMode ? 'bg-zinc-900 border border-zinc-800' : 'bg-zinc-100/80 border border-zinc-200'}`}>
            
            {/* ÜST SATIR: SINIF SEÇİMİ */}
            <div className="relative flex w-full mb-1 bg-transparent h-10 items-center">
              <div className={`absolute top-0 bottom-0 w-[50%] rounded-xl shadow-sm transition-all duration-300 ease-out 
                 ${activeClass === 'sinif1' ? 'translate-x-0' : 'translate-x-full'} 
                 ${darkMode ? 'bg-zinc-800' : 'bg-white'}`} 
              />
              <button
                onClick={() => {
                  if (activeClass === 'sinif1') return;
                  setActiveClass('sinif1');
                  analytics.selectDonem('donem_1');
                }}
                className={`flex-1 z-10 text-[11px] font-bold uppercase tracking-wider transition-colors duration-300 ${activeClass === 'sinif1' ? (darkMode ? 'text-white' : 'text-zinc-900') : 'text-zinc-500 hover:text-zinc-400'}`}
              >
                  DÖNEM 1
              </button>
              <button
                onClick={() => {
                  if (activeClass === 'sinif2') return;
                  setActiveClass('sinif2');
                  analytics.selectDonem('donem_2');
                }}
                className={`flex-1 z-10 text-[11px] font-bold uppercase tracking-wider transition-colors duration-300 ${activeClass === 'sinif2' ? (darkMode ? 'text-white' : 'text-zinc-900') : 'text-zinc-500 hover:text-zinc-400'}`}
              >
                  DÖNEM 2
              </button>
            </div>

            {/* ALT SATIR: DÖNEM SEÇİMİ */}
            <div className="relative flex w-full bg-transparent h-10 items-center">
               <div className={`absolute top-0 bottom-0 w-[50%] rounded-xl shadow-sm transition-all duration-300 ease-out 
                 ${activeTab === 'guz' ? 'translate-x-0' : 'translate-x-full'} 
                 ${darkMode ? 'bg-zinc-800' : 'bg-white'}`} 
               />
              <button
                onClick={() => {
                  if (activeTab === 'guz') return;
                  setActiveTab('guz');
                  analytics.selectYariyil('guz');
                }}
                className={`flex-1 z-10 text-[11px] font-bold uppercase tracking-wider transition-colors duration-300 ${activeTab === 'guz' ? (darkMode ? 'text-white' : 'text-zinc-900') : 'text-zinc-500 hover:text-zinc-400'}`}
              >
                GÜZ
              </button>
              <button
                onClick={() => {
                  if (activeTab === 'bahar') return;
                  setActiveTab('bahar');
                  analytics.selectYariyil('bahar');
                }}
                className={`flex-1 z-10 text-[11px] font-bold uppercase tracking-wider transition-colors duration-300 ${activeTab === 'bahar' ? (darkMode ? 'text-white' : 'text-zinc-900') : 'text-zinc-500 hover:text-zinc-400'}`}
              >
                BAHAR
              </button>
            </div>
          </div>
        </header>

        {/* --- DERS LİSTESİ (INSTAGRAM TARZI SLIDER) --- */}
        {/* Kapsayıcı: Sadece 1 ekran genişliğinde, taşanları gizler */}
        <div className="relative overflow-hidden w-full">
             
             {/* İçteki Uzun Şerit: 2 ekran genişliğinde (%200) */}
             {/* Güz seçiliyse translateX(0), Bahar seçiliyse translateX(-50%) yani sola kayar */}
             <div 
                className={`flex w-[200%] transition-transform duration-500 ease-[cubic-bezier(0.25,1,0.5,1)] ${activeTab === 'guz' ? 'translate-x-0' : '-translate-x-1/2'}`}
             >
                {/* SOL TARAF: GÜZ DERSLERİ */}
                <div className="w-[50%] px-1">
                  <SemesterCourseList
                    items={guzDisplayItems}
                    period="guz"
                    darkMode={darkMode}
                    onScoreChange={updateScore}
                  />
                </div>

                {/* SAĞ TARAF: BAHAR DERSLERİ */}
                <div className="w-[50%] px-1">
                  <SemesterCourseList
                    items={baharDisplayItems}
                    period="bahar"
                    darkMode={darkMode}
                    onScoreChange={updateScore}
                  />
                </div>

             </div>
        </div>

        {/* --- SONUÇ ALANI --- */}
        <div className={`mt-2 rounded-[32px] p-6 transition-all duration-500 flex flex-col gap-6 ${darkMode ? 'bg-zinc-900/80 text-white border border-zinc-700 shadow-2xl' : 'bg-white text-zinc-900 shadow-xl border border-zinc-50'}`}>
          <div className="grid grid-cols-2 gap-4">
            <div className={`p-4 rounded-2xl text-center ${darkMode ? 'bg-zinc-800/50' : 'bg-zinc-50'}`}>
              <p className="text-[9px] font-bold uppercase tracking-widest text-zinc-500 mb-1">Güz Ort.</p>
              <p className="text-2xl font-bold">{averageFormat.format(results.guzAvg)}</p>
            </div>
            <div className={`p-4 rounded-2xl text-center ${darkMode ? 'bg-zinc-800/50' : 'bg-zinc-50'}`}>
              <p className="text-[9px] font-bold uppercase tracking-widest text-zinc-500 mb-1">Bahar Ort.</p>
              <p className="text-2xl font-bold">{averageFormat.format(results.baharAvg)}</p>
            </div>
          </div>

          <div className="text-center">
             <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500 mb-1">GENEL VİZE ORTALAMASI</p>
             <p className={`text-5xl font-black tracking-tighter ${darkMode ? 'text-white' : 'text-zinc-800'}`}>
               {averageFormat.format(results.vizeAvg)}
             </p>
             <p className="text-[9px] text-zinc-400 mt-1">(%50 Etkili)</p>
          </div>

          <div className={`p-6 rounded-2xl text-center border-2 border-dashed transition-all ${
             results.neededFinal > 100 
               ? (darkMode ? 'border-red-900/50 bg-red-900/10' : 'border-red-200 bg-red-50') 
               : (results.neededFinal <= 0 ? (darkMode ? 'border-emerald-900/50 bg-emerald-900/10' : 'border-emerald-200 bg-emerald-50') : (darkMode ? 'border-zinc-700 bg-zinc-800/50' : 'border-zinc-200 bg-zinc-50'))
          }`}>
             <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500 mb-2">FİNALDEN ALMAN GEREKEN</p>
             
             {results.neededFinal > 100 ? (
               <div>
                 <p className="text-3xl font-black text-red-500">GEÇMİŞ OLSUN</p>
                 <p className="text-[10px] text-red-400 mt-1">({results.neededFinal.toFixed(0)} gerekiyor)</p>
               </div>
             ) : results.neededFinal <= 0 ? (
               <div>
                 <p className="text-3xl font-black text-emerald-500">GEÇTİNİZ! 🎉</p>
               </div>
             ) : (
               <p className={`text-4xl font-black ${darkMode ? 'text-white' : 'text-zinc-900'}`}>
                 {results.neededFinal.toFixed(0)}
               </p>
             )}
          </div>
        </div>
      </div>
      
      <footer className="w-full max-w-md mt-10 mb-6 space-y-3 text-center">
        <div className="flex items-center justify-center gap-4">
          <div className={`h-[1px] flex-grow ${darkMode ? 'bg-zinc-900' : 'bg-zinc-200'}`}></div>
          <p className={`text-[9px] font-bold uppercase tracking-[0.2em] ${darkMode ? 'text-zinc-600' : 'text-zinc-400'}`}>
            Made by{' '}
            <a
              href="https://www.instagram.com/emirdemyr/"
              target="_blank"
              rel="noopener noreferrer"
              className={`transition-colors hover:underline underline-offset-2 ${
                darkMode ? 'text-zinc-400 hover:text-zinc-200' : 'text-zinc-500 hover:text-zinc-700'
              }`}
            >
              Emir
            </a>
          </p>
          <div className={`h-[1px] flex-grow ${darkMode ? 'bg-zinc-900' : 'bg-zinc-200'}`}></div>
        </div>
        <p className={`text-xs ${darkMode ? 'text-zinc-400' : 'text-zinc-500'}`}>
          Bu site, üniversitenin resmî not hesaplama aracı değildir. Hesaplamalar küçük hatalar içerebilir.
        </p>
      </footer>
    </main>
  );
}

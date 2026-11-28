export interface CalendarDate {
  year: number;
  month: number; // 1..12
  day: number; // 1..30 (meses de 30 días para determinismo y balance claro)
}

export interface DayAdvanceResult {
  date: CalendarDate;
  isMonthEnd: boolean;
  isYearEnd: boolean;
  isElectionDay: boolean;
}

/** Avanza 1 día en el calendario del juego y señala cierres de mes, año y elecciones semestrales */
export function advanceCalendarDay(current: CalendarDate): DayAdvanceResult {
  let { year, month, day } = current;
  day += 1;

  let isMonthEnd = false;
  let isYearEnd = false;

  if (day > 30) {
    day = 1;
    month += 1;
    isMonthEnd = true;
    if (month > 12) {
      month = 1;
      year += 1;
      isYearEnd = true;
    }
  }

  // Elecciones automáticas cada 6 meses (enero y julio día 1)
  const isElectionDay = isMonthEnd && (month === 1 || month === 7);

  return {
    date: { year, month, day },
    isMonthEnd,
    isYearEnd,
    isElectionDay,
  };
}

export function formatCalendarDate(d: CalendarDate): string {
  const dd = String(d.day).padStart(2, '0');
  const mm = String(d.month).padStart(2, '0');
  return `${dd}/${mm}/${d.year}`;
}

const paths = {
  swap: "M8 3 4 7l4 4 M4 7h15 M16 13l4 4-4 4 M20 17H5",
  alert: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 7v6 M12 16v.2",
  review: "M21 11a9 8 0 0 1-9 8l-3-.4L4 21l1-5a9 8 0 1 1 16-5 M8 10h8 M8 13h5",
  wallet: "M3 8V6a2 2 0 0 1 2-2h13v4 M3 8h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M21 12h-5v4h5",
  check: "M4 12l5 5L20 6",
  down: "M6 9l6 6 6-6",
  Обзор: "M3 4h7v7H3z M14 4h7v4h-7z M3 15h7v5H3z M14 12h7v8h-7z",
  Задачи: "M9 4H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3 M9 3h6v4H9z M8 14l3 3 5-6",
  Проекты: "M3 7V5a1 1 0 0 1 1-1h6l2 3h8a1 1 0 0 1 1 1v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M3 10h18",
  Команда: "M2 20v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1 M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M17 4a3.5 3.5 0 0 1 0 7 M18 14a5 5 0 0 1 4 5",
  Клиенты: "M3 6h18v14H3z M8 6V3h8v3 M3 11q9 4 18 0 M12 11v4",
  Аналитика: "M4 20v-6 M10 20V4 M16 20V8 M22 20V2",
  income: "M4 5h14v14H4z M18 10h3v5h-3 M8 10l3 3 4-5",
  expense: "M5 19 19 5 M6 5h13v13",
  balance: "M3 17l6-6 4 4 8-10 M14 5h7v7",
  debt: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 6v6l4 2",
  back: "M19 12H4 M10 6l-6 6 6 6",
  plus: "M12 5v14 M5 12h14",
  next: "M8 5l7 7-7 7",
  calendar: "M3 5h18v16H3z M3 10h18 M8 3v4 M16 3v4",
};

export function Icon({ name }: { name: keyof typeof paths }) {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}

import { addDays, iso, today } from "@/lib/plans";

export const STAGES = ["В работе", "На согласовании", "Сдан"] as const;
export type Stage = typeof STAGES[number];
export type Member = {
  id: string; name: string; role: string; capacity: number;
  department?: string; duties?: string; execute?: boolean; manage?: boolean;
  profile?: { id: string; username: string };
};
export type Client = { id: string; name: string };
export type Task = { id: string; title: string; assignee: string; done: boolean; due?: string; hours?: number; urgent?: boolean };
export type Project = { id: string; clientId: string; lead?: string; name: string; deadline: string; stage: Stage; tasks: Task[]; paymentDue?: string; budget?: number };
export type Payment = { id: string; projectId: string; date: string; amount: number; kind: "income" | "expense"; note: string };
export type Studio = { clients: Client[]; projects: Project[]; members: Member[]; payments: Payment[] };
export type Assignment = { task: Task; project: Project };

export const MEMBERS: Member[] = [
  { id: "anya", name: "Анна Белова", role: "Дизайнер", department: "Креатив", capacity: 32 },
  { id: "sasha", name: "Александр Ким", role: "Продюсер", department: "Продакшн", manage: true, capacity: 40 },
  { id: "misha", name: "Михаил Орлов", role: "Аккаунт-менеджер", department: "Клиенты", manage: true, capacity: 30 },
];

export function seedStudio(): Studio {
  const date = (offset: number) => iso(addDays(new Date(), offset));
  return upgradeStudio({
    clients: [{ id: "north", name: "Бюро Север" }, { id: "form", name: "Форма" }, { id: "line", name: "Линия" }],
    projects: [
      { id: "site", lead: "misha", paymentDue: date(0), clientId: "north", name: "Сайт дизайн-бюро", deadline: date(2), stage: "На согласовании", tasks: [
        { id: "brief", title: "Собрать бриф", assignee: "misha", done: true },
        { id: "desktop", title: "Подготовить главную", assignee: "anya", done: true },
        { id: "approve", title: "Согласовать главную с клиентом", assignee: "misha", done: false },
      ] },
      { id: "launch", clientId: "form", name: "Запуск коллекции", deadline: date(-1), stage: "В работе", tasks: [
        { id: "script", title: "Согласовать сценарий съёмки", assignee: "misha", done: true },
        { id: "shoot", title: "Собрать подборку кадров", assignee: "sasha", done: false },
      ] },
      { id: "brand", clientId: "line", name: "Фирменный стиль", deadline: date(5), stage: "В работе", tasks: [
        { id: "sketch", title: "Показать эскизы логотипа", assignee: "anya", done: false },
        { id: "deck", title: "Подготовить презентацию", assignee: "", done: false },
      ] },
    ],
  });
}

// Существующие студии сохраняют проекты и правки. Примеры операций относятся только к исходным демо-проектам.
export function upgradeStudio(data: Pick<Studio, "projects" | "clients"> & Partial<Studio>): Studio {
  const budgets: Record<string, number> = { site: 480000, launch: 360000, brand: 290000 };
  const estimates: Record<string, number> = { approve: 6, shoot: 24, sketch: 14, deck: 8 };
  const projects = data.projects.map((project) => ({
    ...project,
    budget: project.budget ?? budgets[project.id] ?? 0,
    tasks: project.tasks.map((task) => ({ ...task, hours: task.hours ?? estimates[task.id] ?? 2 })),
  }));
  return {
    ...data, projects,
    members: data.members ?? MEMBERS,
    payments: data.payments ?? samplePayments(projects),
  };
}

function samplePayments(projects: Project[]): Payment[] {
  const entries: [number, string, number, string][] = [
    [-53, "site", 90000, "Предоплата"], [-48, "site", -37000, "Исследование"],
    [-42, "launch", 84000, "Аванс"], [-38, "launch", -32000, "Бронь студии"],
    [-34, "brand", 55000, "Старт проекта"], [-31, "brand", -21000, "Аналитика"],
    [-29, "site", 72000, "Прототип"], [-27, "site", -28000, "UX-дизайн"],
    [-25, "brand", 35000, "Концепция"], [-23, "launch", -44000, "Аренда техники"],
    [-21, "launch", 110000, "Подготовка съёмки"], [-18, "brand", -18000, "Иллюстрации"],
    [-16, "site", 45000, "Макеты"], [-14, "site", -38000, "Разработка"],
    [-12, "brand", 78000, "Айдентика"], [-10, "launch", -27000, "Монтаж"],
    [-8, "launch", 35000, "Раскадровка"], [-6, "brand", -24000, "Шрифты"],
    [-5, "site", 96000, "Вёрстка"], [-3, "launch", -13000, "Ретушь"],
    [-2, "brand", 42000, "Логотип"], [-1, "site", -26000, "Тестирование"],
    [0, "launch", 48000, "Съёмка"],
  ];
  return entries.filter(([, id]) => projects.some((project) => project.id === id))
    .map(([offset, projectId, amount, note]) => ({
      id: "sample-" + offset, date: iso(addDays(new Date(), offset)), projectId,
      kind: amount > 0 ? "income" : "expense", amount: Math.abs(amount), note,
    }));
}

export function totals(entries: Payment[]) {
  let income = 0;
  let expense = 0;
  for (const entry of entries) {
    if (entry.kind === "income") income += entry.amount;
    else expense += entry.amount;
  }
  return { income, expense, balance: income - expense };
}

export function periodData(payments: Payment[], days: number, date: string) {
  const end = new Date(date + "T12:00:00");
  const start = iso(addDays(end, 1 - days));
  const previous = iso(addDays(end, 1 - days * 2));
  const entries = payments.filter((item) => item.date >= start && item.date <= date);
  const prior = totals(payments.filter((item) => item.date >= previous && item.date < start));
  const step = days === 90 ? 6 : days === 30 ? 3 : 1;
  const series = [];
  for (let index = 0; index < days; index += step) {
    const from = iso(addDays(end, 1 - days + index));
    const to = iso(addDays(end, index + step - days));
    series.push({ from, to, ...totals(entries.filter((item) => item.date >= from && item.date <= to)) });
  }
  return { entries, prior, series, ...totals(entries) };
}

export function dueOf({ project, task }: Assignment) {
  return task.due || project.deadline;
}

export function weekLoad(rows: Assignment[], memberId: string, date = today()) {
  const end = iso(addDays(new Date(date + "T12:00:00"), 6));
  return rows.filter((row) => row.project.stage !== "Сдан" && row.task.assignee === memberId && !row.task.done && dueOf(row) <= end)
    .reduce((hours, row) => hours + (row.task.hours ?? 0), 0);
}

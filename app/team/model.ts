import { addDays, iso } from "@/lib/plans";

export const STAGES = ["В работе", "На согласовании", "Сдан"] as const;
export type Stage = typeof STAGES[number];
export type Member = { id: string; name: string; role: string };
export type Client = { id: string; name: string };
export type Task = { id: string; title: string; assignee: string; done: boolean };
export type Project = { id: string; clientId: string; name: string; deadline: string; stage: Stage; tasks: Task[] };
export type Studio = { clients: Client[]; projects: Project[] };

export const MEMBERS: Member[] = [
  { id: "anya", name: "Анна Белова", role: "Дизайн" },
  { id: "sasha", name: "Александр Ким", role: "Продакшн" },
  { id: "misha", name: "Михаил Орлов", role: "Работа с клиентами" },
];

export function seedStudio(): Studio {
  const date = (offset: number) => iso(addDays(new Date(), offset));
  return {
    clients: [{ id: "north", name: "Бюро Север" }, { id: "form", name: "Форма" }, { id: "line", name: "Линия" }],
    projects: [
      { id: "site", clientId: "north", name: "Сайт дизайн-бюро", deadline: date(2), stage: "На согласовании", tasks: [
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
  };
}

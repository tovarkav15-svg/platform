"use client";

import { useState } from "react";
import { addDays, dueLabel, iso, today } from "@/lib/plans";
import styles from "./TeamPreview.module.css";

type Task = { id: number; title: string; assignee: string; due: string; done: boolean };
type Project = { id: number; client: string; name: string; deadline: string; tasks: Task[] };
type Filter = "all" | "week" | "late";
const PEOPLE = ["Аня", "Саша", "Миша"];

function sampleProjects(): Project[] {
  const offset = (days: number) => iso(addDays(new Date(), days));
  return [
    { id: 1, client: "Бюро Север", name: "Сайт дизайн-бюро", deadline: offset(2), tasks: [
      { id: 1, title: "Согласовать главную страницу", assignee: "Аня", due: offset(-1), done: false },
      { id: 2, title: "Подготовить адаптивы", assignee: "Саша", due: offset(2), done: false },
      { id: 3, title: "Собрать референсы", assignee: "Аня", due: offset(-3), done: true },
    ] },
    { id: 2, client: "Форма", name: "Запуск коллекции", deadline: offset(5), tasks: [
      { id: 1, title: "Утвердить сценарий съёмки", assignee: "Миша", due: offset(3), done: false },
      { id: 2, title: "Собрать подборку кадров", assignee: "Саша", due: offset(5), done: false },
    ] },
    { id: 3, client: "Линия", name: "Фирменный стиль", deadline: offset(10), tasks: [
      { id: 1, title: "Показать эскизы логотипа", assignee: "Аня", due: offset(8), done: false },
    ] },
  ];
}

const isActive = (project: Project) => project.tasks.some((task) => !task.done);
const isLate = (project: Project, date: string) => project.tasks.some((task) => !task.done && task.due < date);

export function TeamPreview() {
  const [projects, setProjects] = useState(sampleProjects);
  const [selectedId, setSelectedId] = useState(1);
  const [filter, setFilter] = useState<Filter>("all");
  const [creating, setCreating] = useState(false);
  const date = today();
  const nextWeek = iso(addDays(new Date(), 6));
  const active = projects.filter(isActive);
  const due = active.filter((project) => project.deadline >= date && project.deadline <= nextWeek);
  const late = active.filter((project) => isLate(project, date));
  const visible = filter === "week" ? due : filter === "late" ? late : active;
  const selected = visible.find((project) => project.id === selectedId) ?? visible[0];

  function updateTask(projectId: number, taskId: number, change: Partial<Pick<Task, "done" | "assignee">>) {
    setProjects((current) => current.map((project) => project.id === projectId
      ? { ...project, tasks: project.tasks.map((task) => task.id === taskId ? { ...task, ...change } : task) }
      : project));
  }

  return (
    <section className={styles.preview} aria-label="Relic Team">
      <header className={styles.hero}>
        <div>
          <p>Закрытое превью · Демо-данные</p>
          <h1>Relic Team</h1>
          <div>Рабочее пространство агентства</div>
        </div>
        <button type="button" className={styles.primary} aria-expanded={creating} onClick={() => setCreating(!creating)}>
          {creating ? "Отмена" : "Создать проект"}
        </button>
      </header>

      {creating && (
        <form className={styles.form} onSubmit={(event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          const client = String(fields.get("client")).trim();
          const name = String(fields.get("name")).trim();
          const deadline = String(fields.get("deadline"));
          if (!client || !name || !deadline) return;
          const id = Math.max(...projects.map((project) => project.id)) + 1;
          const tasks = ["Собрать бриф", "Подготовить первый вариант", "Передать результат клиенту"].map(
            (title, index) => ({ id: index + 1, title, assignee: "", due: deadline, done: false }),
          );
          setProjects((current) => [...current, { id, client, name, deadline, tasks }]);
          setSelectedId(id);
          setFilter("all");
          setCreating(false);
        }}>
          <label>Клиент<input name="client" required maxLength={70} /></label>
          <label>Название проекта<input name="name" required maxLength={90} /></label>
          <label>Срок сдачи<input name="deadline" type="date" required min={date} defaultValue={nextWeek} /></label>
          <button type="submit" className={styles.primary}>Создать из шаблона</button>
        </form>
      )}

      <div className={styles.metrics} aria-label="Фильтры проектов">
        {([
          ["all", "Активные проекты", active.length],
          ["week", "Сдачи за 7 дней", due.length],
          ["late", "С просрочкой", late.length],
        ] as const).map(([id, label, count]) => (
          <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>
            <span>{label}</span><strong>{count}</strong>
          </button>
        ))}
      </div>

      <div className={styles.board}>
        <section className={styles.panel} aria-label="Проекты">
          <h2>Проекты</h2>
          {visible.length === 0 && <p>В этом списке пока нет проектов.</p>}
          {visible.map((project) => (
            <button type="button" key={project.id} className={styles.project} aria-pressed={selected?.id === project.id}
              onClick={() => setSelectedId(project.id)}>
              <small>{project.client}</small><strong>{project.name}</strong>
              <span>{isLate(project, date) ? "Есть просроченные задачи · " : ""}Сдача {dueLabel(project.deadline)}</span>
            </button>
          ))}
        </section>

        <section className={styles.panel} aria-label="Задачи проекта">
          <h2>{selected?.name ?? "Задачи"}</h2>
          {selected ? selected.tasks.map((task) => (
            <div className={styles.task} key={task.id}>
              <label>
                <input type="checkbox" checked={task.done}
                  onChange={(event) => updateTask(selected.id, task.id, { done: event.target.checked })} />
                <span>{task.title}<small>{!task.done && task.due < date ? "Просрочено · " : ""}{dueLabel(task.due)}</small></span>
              </label>
              <select aria-label={`Ответственный: ${task.title}`} value={task.assignee}
                onChange={(event) => updateTask(selected.id, task.id, { assignee: event.target.value })}>
                <option value="">Не назначен</option>
                {PEOPLE.map((person) => <option key={person}>{person}</option>)}
              </select>
            </div>
          )) : <p>Выбери проект, чтобы увидеть его задачи.</p>}
        </section>
      </div>
      <p className={styles.note}>Демо-проекты и правки сбрасываются при выходе из раздела.</p>
    </section>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { addDays, dueLabel, iso, today } from "@/lib/plans";
import type { Profile } from "@/lib/supabase";
import { Avatar } from "../Avatar";
import { MEMBERS, STAGES, seedStudio, type Project, type Stage, type Studio, type Task } from "./model";
import s from "./team.module.css";

const VIEWS = ["Обзор", "Проекты", "Клиенты", "Команда"] as const;
type View = typeof VIEWS[number];
const FILTERS = ["Все", "Активные", "Сдачи за 7 дней", "Просрочено", "На согласовании"] as const;
type Filter = typeof FILTERS[number];

function loadStudio(key: string) {
  try {
    const saved = window.localStorage.getItem(key);
    if (saved) {
      const studio = JSON.parse(saved) as Studio;
      if (Array.isArray(studio.clients) && Array.isArray(studio.projects)) return studio;
    }
  } catch {
    // Без доступа к хранилищу студия работает до закрытия страницы.
  }
  return seedStudio();
}

export function TeamStudio({ profile }: { profile: Profile }) {
  const storageKey = `relic:team:studio:v1:${profile.id}`;
  const [studio, setStudio] = useState(() => loadStudio(storageKey));
  const [saved, setSaved] = useState(true);
  const [view, setView] = useState<View>("Обзор");
  const [filter, setFilter] = useState<Filter>("Все");
  const [clientFilter, setClientFilter] = useState("");
  const [openId, setOpenId] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(studio));
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }, [storageKey, studio]);

  useEffect(() => {
    document.title = `${view} · Relic Team`;
  }, [view]);

  const date = today();
  const week = iso(addDays(new Date(), 6));
  const active = studio.projects.filter((project) => project.stage !== "Сдан");
  const due = active.filter((project) => project.deadline >= date && project.deadline <= week);
  const late = active.filter((project) => project.deadline < date);
  const review = active.filter((project) => project.stage === "На согласовании");
  const queues = { "Все": studio.projects, "Активные": active, "Сдачи за 7 дней": due, "Просрочено": late, "На согласовании": review };
  const visible = queues[filter].filter((project) => !clientFilter || project.clientId === clientFilter);
  const selected = studio.projects.find((project) => project.id === openId);
  const clientName = (id: string) => studio.clients.find((client) => client.id === id)?.name ?? "Без клиента";

  function navigate(next: View) {
    setView(next);
    setFilter("Все");
    setClientFilter("");
    setOpenId("");
    setCreating(false);
  }

  function showProjects(next: Filter, clientId = "") {
    navigate("Проекты");
    setFilter(next);
    setClientFilter(clientId);
  }

  function openProject(id: string) {
    showProjects("Все");
    setOpenId(id);
  }

  function changeProject(id: string, change: (project: Project) => Project) {
    setStudio((current) => ({ ...current, projects: current.projects.map((project) => project.id === id ? change(project) : project) }));
  }

  function createProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name")).trim();
    const newClient = String(data.get("newClient") ?? "").trim();
    const deadline = String(data.get("deadline"));
    const existing = String(data.get("client"));
    if (!name || !deadline || (!existing && !newClient)) return;
    const clientId = existing || crypto.randomUUID();
    const id = crypto.randomUUID();
    const titles = data.get("template") === "delivery"
      ? ["Собрать бриф", "Подготовить первый вариант", "Согласовать результат", "Передать материалы"]
      : [];
    const tasks = titles.map((title) => ({ id: crypto.randomUUID(), title, assignee: "", done: false }));
    setStudio((current) => ({
      clients: existing ? current.clients : [...current.clients, { id: clientId, name: newClient }],
      projects: [...current.projects, { id, clientId, name, deadline, stage: "В работе", tasks }],
    }));
    openProject(id);
  }

  const titles = {
    "Обзор": "Рабочий стол",
    "Проекты": selected?.name ?? "Проекты",
    "Клиенты": "Клиенты",
    "Команда": "Загрузка команды",
  };
  const attention = [...new Map([...late, ...review, ...due].map((project) => [project.id, project])).values()];

  const openTasks = active.flatMap((project) => project.tasks.filter((task) => !task.done));
  const unassigned = openTasks.filter((task) => !task.assignee);
  const groups = [...MEMBERS, { id: "", name: "Без исполнителя", role: "Назначить ответственного" }];

  function projectList(projects: Project[], empty: string) {
    return projects.length ? projects.map((project) => {
      const overdue = project.stage !== "Сдан" && project.deadline < date;
      return (
        <button key={project.id} type="button" className={s.projectRow} onClick={() => openProject(project.id)}>
          <span className={s.initial} aria-hidden="true">{clientName(project.clientId).slice(0, 1)}</span>
          <span><strong>{project.name}</strong><small>{clientName(project.clientId)}</small></span>
          <span className={s.progress}>
            <progress aria-label="Готовность задач" value={project.tasks.filter((task) => task.done).length} max={project.tasks.length || 1} />
            {project.tasks.filter((task) => task.done).length}/{project.tasks.length}
          </span>
          <span className={overdue ? s.late : s.status}>{overdue ? "Просрочено" : project.stage}</span>
          <time dateTime={project.deadline}>{dueLabel(project.deadline)}</time>
        </button>
      );
    }) : <p className={s.empty}>{empty}</p>;
  }

  return (
    <main className={s.shell}>
      <aside className={s.rail}>
        <button type="button" className={s.brand} onClick={() => navigate("Обзор")}>
          <span aria-hidden="true" className={s.mark} /><strong>Relic <em>Team</em></strong>
        </button>
        <nav className={s.nav} aria-label="Relic Team">
          {VIEWS.map((item, index) => (
            <button type="button" key={item} aria-current={view === item ? "page" : undefined} onClick={() => navigate(item)}>
              <span aria-hidden="true">{["◉", "▤", "◧", "◎"][index]}</span>{item}
            </button>
          ))}
        </nav>
        <Link className={s.back} href="/">← Личный Relic</Link>
      </aside>

      <div className={s.main}>
        <header className={s.header}>
          <span>Студия «Контур» <small>Демо</small></span>
          <span className={s.account}><Avatar name={profile.display_name} avatar={profile.avatar} accent={profile.accent} size={28} />{profile.display_name}</span>
        </header>
        <div className={s.content}>
          <div className={s.titleBar} data-overview={view === "Обзор"}>
            {view === "Обзор" && <div className={s.waves} aria-hidden="true">
              {Array.from({ length: 28 }, (_, i) => <i key={i} style={{ transform: `rotate(${i * 3.2}deg) translateX(${i * 2}px)` }} />)}
            </div>}
            <div>
              {view === "Проекты" && selected && <button className={s.textButton} type="button" onClick={() => showProjects("Все")}>← Все проекты</button>}
              {view === "Обзор" && <time dateTime={date}>{new Date().toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long" })}</time>}
              <h1>{titles[view]}</h1>
              <p>{view === "Обзор" ? `Открытых задач: ${openTasks.length} · Без исполнителя: ${unassigned.length}` : view === "Проекты" && selected ? clientName(selected.clientId) : ""}</p>
            </div>
            <button type="button" className={s.primary} aria-expanded={creating} onClick={() => setCreating(!creating)}>
              {creating ? "Закрыть форму" : "+ Новый проект"}
            </button>
          </div>
          {creating && <ProjectForm studio={studio} deadline={week} onSubmit={createProject} />}

          {view === "Обзор" && <>
            <section className={s.metrics} aria-label="Показатели студии">
              {([
                ["Активные", "Активные", active.length],
                ["Сдачи за 7 дней", "Сдачи за 7 дней", due.length],
                ["Просрочено", "Просрочено", late.length],
                ["На согласовании", "На согласовании", review.length],
              ] as const).map(([id, label, count]) => (
                <button key={id} type="button" onClick={() => showProjects(id)}><span>{label}</span><strong>{count}</strong></button>
              ))}
            </section>
            <div className={s.overview}>
            <section className={s.panel}>
              <h2>Требуют внимания</h2>
              {projectList(attention, "Ближайших сдач, просрочек и согласований нет.")}
            </section>
            <section className={s.panel}>
              <h2>Загрузка команды</h2>
              {groups.map((member) => {
                const count = openTasks.filter((task) => task.assignee === member.id).length;
                return <button type="button" className={s.load} key={member.id} onClick={() => navigate("Команда")}>
                  <span>{member.name}</span><b>{count}</b>
                  <progress value={count} max={openTasks.length || 1} aria-label={member.name} />
                </button>;
              })}
            </section>
            </div>
          </>}

          {view === "Проекты" && (selected ? (
            <ProjectDetails key={selected.id} project={selected} change={(update) => changeProject(selected.id, update)} />
          ) : (
            <section className={s.panel} aria-label="Список проектов">
              <div className={s.filters}>
                {FILTERS.map((item) => <button key={item} type="button" aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}</button>)}
                {clientFilter && <button type="button" onClick={() => setClientFilter("")}>{clientName(clientFilter)} ×</button>}
              </div>
              {projectList(visible, "Здесь пока нет проектов.")}
            </section>
          ))}

          {view === "Клиенты" && <div className={s.cards}>
            {studio.clients.map((client) => {
              const projects = studio.projects.filter((project) => project.clientId === client.id);
              const inProgress = projects.filter((project) => project.stage !== "Сдан").length;
              return <button type="button" className={s.card} key={client.id} onClick={() => showProjects("Все", client.id)}>
                <strong>{client.name}</strong><small>Проектов в работе: {inProgress}</small>
              </button>;
            })}
          </div>}

          {view === "Команда" && <div className={s.cards}>
            {groups.map((member) => {
              const assigned = active.flatMap((project) => project.tasks
                .filter((task) => task.assignee === member.id && !task.done)
                .map((task) => ({ task, project })));
              return <section className={s.card} key={member.id}>
                <strong>{member.name}</strong><small>{member.role} · Открытых задач: {assigned.length}</small>
                {assigned.map(({ project, task }) => (
                  <button className={s.textButton} type="button" key={`${project.id}:${task.id}`} onClick={() => openProject(project.id)}>{task.title} ↗</button>
                ))}
              </section>;
            })}
          </div>}
          <footer className={s.footer}>{saved ? "Демо-данные. Изменения сохраняются в этом браузере." : "Хранилище недоступно. Изменения сохранятся только до закрытия страницы."}</footer>
        </div>
      </div>
    </main>
  );
}

function ProjectForm({ studio, deadline, onSubmit }: { studio: Studio; deadline: string; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  const [client, setClient] = useState(studio.clients[0]?.id ?? "");
  return (
    <form className={s.form} onSubmit={onSubmit}>
      <label>Название<input name="name" required maxLength={90} /></label>
      <label>Клиент<select name="client" value={client} onChange={(event) => setClient(event.target.value)}>
        {studio.clients.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        <option value="">Добавить клиента</option>
      </select></label>
      {!client && <label>Название клиента<input name="newClient" required maxLength={70} /></label>}
      <label>Срок сдачи<input name="deadline" type="date" required defaultValue={deadline} /></label>
      <label>Шаблон<select name="template"><option value="delivery">Клиентский проект</option><option value="empty">Пустой проект</option></select></label>
      <button className={s.primary} type="submit">Создать проект</button>
    </form>
  );
}

function ProjectDetails({ project, change }: { project: Project; change: (update: (project: Project) => Project) => void }) {
  const complete = project.tasks.filter((task) => task.done).length;

  function updateTask(id: string, patch: Partial<Pick<Task, "done" | "assignee">>) {
    change((current) => ({ ...current, tasks: current.tasks.map((task) => task.id === id ? { ...task, ...patch } : task) }));
  }

  return (
    <section className={s.panel}>
      <div className={s.details}>
        <label>Статус<select value={project.stage} onChange={(event) => {
          const stage = event.target.value as Stage;
          change((current) => ({ ...current, stage }));
        }}>{STAGES.map((stage) => <option key={stage}>{stage}</option>)}</select></label>
        <label>Срок сдачи<input type="date" required value={project.deadline} onChange={(event) => {
          const deadline = event.target.value;
          if (deadline) change((current) => ({ ...current, deadline }));
        }} /></label>
      </div>

      <h2>Задачи <small>{complete} из {project.tasks.length}</small></h2>
      {project.tasks.map((task) => (
        <div className={s.task} key={task.id}>
          <label><input type="checkbox" checked={task.done} onChange={(event) => updateTask(task.id, { done: event.target.checked })} /><span>{task.title}</span></label>
          <select aria-label={`Ответственный за «${task.title}»`} value={task.assignee} onChange={(event) => updateTask(task.id, { assignee: event.target.value })}>
            <option value="">Не назначен</option>
            {MEMBERS.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
          </select>
        </div>
      ))}
      <form className={s.addTask} onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const title = String(new FormData(form).get("task")).trim();
        if (!title) return;
        const task = { id: crypto.randomUUID(), title, assignee: "", done: false };
        change((current) => ({ ...current, tasks: [...current.tasks, task] }));
        form.reset();
      }}>
        <input aria-label="Новая задача" name="task" placeholder="Новая задача" required maxLength={120} />
        <button type="submit" className={s.primary}>Добавить</button>
      </form>
    </section>
  );
}

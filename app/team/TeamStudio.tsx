"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { addDays, dueLabel, iso, today } from "@/lib/plans";
import { rub } from "@/lib/workspace";
import type { Profile } from "@/lib/supabase";
import { Avatar } from "../Avatar";
import { CashChart, Metrics, ProjectBreakdown, projectStats, shortDate, taskGroup, TASK_FILTERS, type Category, type TaskFilter } from "./Analytics";
import { EditorDialog, type Editor } from "./Editors";
import { Roster } from "./People";
import { Today } from "./Today";
import { Icon } from "./Icon";
import { dueOf, periodData, seedStudio, STAGES, upgradeStudio, type Assignment, type Project, type Studio } from "./model";
import s from "./team.module.css";

const VIEWS = ["Обзор", "Проекты", "Задачи", "Команда", "Клиенты", "Аналитика"] as const;
type View = typeof VIEWS[number];
const FILTERS = ["Все", "Активные", "Сдачи за 7 дней", "Просрочено", "На согласовании", "Сдан"] as const;
type Filter = typeof FILTERS[number];
const titles = { Обзор: "Сегодня", Аналитика: "Финансы", Проекты: "Проекты", Задачи: "Задачи", Команда: "Команда", Клиенты: "Клиенты" };
const actions = { Обзор: "Новый проект", Проекты: "Новый проект", Команда: "Добавить сотрудника", Задачи: "Новая задача", Аналитика: "Операция", Клиенты: "Новый проект" };

function loadStudio(key: string, demo: boolean, profile: Profile) {
  try {
    const saved = localStorage.getItem(key);
    if (saved) {
      const studio = upgradeStudio(JSON.parse(saved));
      const owner = studio.members.find((member) => member.id === profile.id);
      if (owner) {
        owner.profile = { id: profile.id, username: profile.username };
        owner.manage ??= true;
      }
      return studio;
    }
    return demo ? seedStudio() : {
      projects: [], payments: [], clients: [],
      members: [{ id: profile.id, name: profile.display_name || profile.username, role: "Руководитель", manage: true, profile: { id: profile.id, username: profile.username }, capacity: 40 }],
    };
  } catch {
    return null;
  }
}

function Bar({ value, max }: { value: number; max: number }) {
  return <span className={s.track} aria-hidden="true"><i style={{ width: Math.min(100, 100 * value / (max || 1)) + "%" }} /></span>;
}

export function TeamStudio({ profile }: { profile: Profile }) {
  const [demo, setDemo] = useState(() => {
    try {
      const mode = localStorage.getItem("relic:team:mode:" + profile.id);
      return mode !== "personal";
    }
    catch { return false; }
  });
  return <Workspace key={String(demo)} profile={profile} demo={demo} switchMode={() => {
    try { localStorage.setItem("relic:team:mode:" + profile.id, demo ? "personal" : "demo"); } catch {}
    setDemo(!demo);
  }} />;
}

function Workspace({ profile, demo, switchMode }: { profile: Profile; demo: boolean; switchMode: () => void }) {
  const storageKey = demo ? `relic:team:studio:v1:${profile.id}` : `relic:team:personal:v1:${profile.id}`;
  const [initial] = useState(() => loadStudio(storageKey, demo, profile));
  const [studio, setStudio] = useState<Studio>(initial ?? { projects: [], members: [], payments: [], clients: [] });
  const [saved, setSaved] = useState(!!initial);
  useEffect(() => {
    if (!initial) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(initial));
    } catch {
      setSaved(false);
    }
  }, [storageKey, initial]);
  const [view, setView] = useState<View>("Обзор");
  const [days, setDays] = useState(30);
  const [date, setDate] = useState(today);
  const [category, setCategory] = useState<Category>("balance");
  const [filter, setFilter] = useState<Filter>("Все");
  const [clientFilter, setClientFilter] = useState("");
  const [taskFilter, setTaskFilter] = useState<TaskFilter>("Все");
  const [who, setWho] = useState("all");
  const [openId, setOpenId] = useState("");
  const [undo, setUndo] = useState<{ studio: Studio; text: string } | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);

  useEffect(() => {
    const tick = setInterval(() => setDate(today()), 60000);
    return () => clearInterval(tick);
  }, []);

  useEffect(() => {
    document.title = `${view} · Relic Team`;
  }, [view]);

  useEffect(() => {
    if (!undo) return;
    const timeout = setTimeout(() => setUndo(null), 6500);
    return () => clearTimeout(timeout);
  }, [undo]);

  function save(next: Studio, projectId?: string, message?: string) {
    setUndo(message ? { studio, text: message } : null);
    setStudio(next);
    if (initial) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
        setSaved(true);
      } catch {
        setSaved(false);
      }
    }
    setEditor(null);
    if (projectId) openProject(projectId);
  }

  function navigate(next: View) {
    setView(next);
    setFilter("Все");
    setClientFilter("");
    setTaskFilter("Все");
    setWho("all");
    setOpenId("");
    setCategory("balance");
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function openProject(id: string) {
    navigate("Проекты");
    setOpenId(id);
  }

  function showTasks(next: TaskFilter, member = "all") {
    navigate("Задачи");
    setTaskFilter(next);
    setWho(member);
  }

  function create() {
    setUndo(null);
    if (!studio.projects.length && (view === "Аналитика" || view === "Задачи")) setEditor({ kind: "Проект" });
    else if (view === "Команда") setEditor({ kind: "Участник" });
    else if (view === "Аналитика") setEditor({ kind: "Операция" });
    else if (view === "Задачи" || openId) setEditor({ kind: "Задача", projectId: openId || active[0]?.id || studio.projects[0]?.id });
    else setEditor({ kind: "Проект" });
  }

  const week = iso(addDays(new Date(date + "T12:00:00"), 6));
  const active = studio.projects.filter((project) => project.stage !== "Сдан");
  const queues = {
    "Все": studio.projects, "Активные": active,
    "Сдачи за 7 дней": active.filter((p) => p.deadline >= date && p.deadline <= week),
    "Просрочено": active.filter((p) => p.deadline < date),
    "На согласовании": active.filter((p) => p.stage === "На согласовании"),
    "Сдан": studio.projects.filter((p) => p.stage === "Сдан"),
  };
  const visible = queues[filter].filter((p) => !clientFilter || p.clientId === clientFilter);
  const clientName = (id: string) => studio.clients.find((client) => client.id === id)?.name ?? "Без клиента";
  const memberName = (id: string) => studio.members.find((member) => member.id === id)?.name ?? "Без исполнителя";
  const stats = projectStats(studio);
  const selected = stats.find((row) => row.project.id === openId);
  const report = periodData(studio.payments, days, date);
  const entries = report.entries.filter((item) => category === "balance" || item.kind === category).sort((a, b) => b.date.localeCompare(a.date));
  const debt = stats.reduce((sum, item) => sum + item.debt, 0);
  const rows = studio.projects.flatMap((project) => project.tasks.map((task) => ({ project, task })))
    .sort((a, b) => Number(a.task.done) - Number(b.task.done) || Number(!!b.task.urgent) - Number(!!a.task.urgent) || dueOf(a).localeCompare(dueOf(b)));
  const filtered = rows.filter((row) => {
    if (who !== "all" && row.task.assignee !== who) return false;
    if (taskFilter === "Без исполнителя") return row.project.stage !== "Сдан" && !row.task.assignee && !row.task.done;
    if (taskFilter === "Срочные") return row.task.urgent && !row.task.done;
    return taskFilter === "Все" || taskGroup(row, date) === taskFilter;
  });

  function toggle({ task, project }: Assignment) {
    const tasks = project.tasks.map((item) => item.id === task.id ? { ...item, done: !item.done } : item);
    save({ ...studio, projects: studio.projects.map((item) => item.id === project.id ? { ...project, tasks } : item) },
      undefined, task.done ? "Задача снова в работе" : "Задача выполнена");
  }

  function taskList(items: Assignment[]) {
    return items.length ? items.map((row) => {
      const { project, task } = row;
      return <div key={project.id + task.id} className={s.task} data-done={task.done}>
        <input aria-label={task.title} type="checkbox" checked={task.done} onChange={() => toggle(row)} />
        <button className={s.taskName} onClick={() => setEditor({ kind: "Задача", projectId: project.id, task })}>
          <b>{task.urgent && <em>Срочно</em>}{task.title}</b><small>{memberName(task.assignee)} · {task.hours} ч</small>
        </button>
        {!selected && <button className={s.projectLink} onClick={() => openProject(project.id)}>{project.name}</button>}
        <time className={taskGroup(row, date) === "Просрочено" ? s.red : ""}>{dueLabel(dueOf(row))}</time>
      </div>;
    }) : <p className={s.empty}>Задач в этом списке пока нет.</p>;
  }

  function projectList(list: Project[]) {
    return list.length ? list.map((project) => {
      const late = project.stage !== "Сдан" && project.deadline < date;
      const done = project.tasks.filter((item) => item.done).length;
      return <button key={project.id} className={s.projectRow} onClick={() => openProject(project.id)}>
        <span className={s.initial}>{clientName(project.clientId)[0]}</span>
        <span><b>{project.name}</b><small>{clientName(project.clientId)}</small></span>
        <span className={s.progress}><Bar value={done} max={project.tasks.length} />{done}/{project.tasks.length}</span>
        <span className={s.status} data-late={late}>{late ? "Просрочено" : project.stage}</span>
        <time>{dueLabel(project.deadline)}</time>
      </button>;
    }) : <p className={s.empty}>Проектов в этом списке пока нет.</p>;
  }

  return <main className={s.shell}>
    <header className={s.header}>
      <div className={s.top}>
        <button className={s.brand} onClick={() => navigate("Обзор")}>
          <span className={s.symbol} aria-hidden="true"><i /><i /><i /></span>
          Relic <span>Team</span>
        </button>
        <button className={s.mode} onClick={switchMode}
          aria-label={demo ? "Демо · Перейти к своим проектам" : "Открыть пример агентства"}>
          <span>{demo ? "Демо" : "Мои проекты"}</span><Icon name="swap" />
        </button>
        <nav className={s.nav} aria-label="Relic Team">{VIEWS.map((item) =>
          <button key={item} aria-current={view === item ? "page" : undefined} onClick={() => navigate(item)}>
            <Icon name={item} />{item === "Обзор" ? "Сегодня" : item === "Аналитика" ? "Финансы" : item}
          </button>)}</nav>
        <Link className={s.back} href="/" aria-label="Личный Relic">
          <Avatar name={profile.display_name} avatar={profile.avatar} accent={profile.accent} size={34} />
          <span>{profile.display_name || profile.username}<small>Личный Relic</small></span><Icon name="expense" />
        </Link>
      </div>
    </header>
    <div key={view + openId} className={s.content}>
      <div className={s.titleBar}>
        <div>
          {selected && <button className={s.link} onClick={() => navigate("Проекты")}>← Проекты · {clientName(selected.project.clientId)}</button>}
          <h1>{selected?.project.name ?? titles[view]}</h1>
          {view === "Обзор" && <time className={s.day} dateTime={date}>{new Date(date+"T12:00:00").toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long" })}</time>}
        </div>
        <div className={s.actions}>
          {view === "Аналитика" && <label className={s.period}>
            <Icon name="calendar" /><select aria-label="Период финансового отчёта" value={days} onChange={(e) => setDays(Number(e.target.value))}>
              {[7, 30, 90].map((n) => <option value={n} key={n}>{n} дней</option>)}
            </select></label>}
          <button className={s.primary} onClick={create}><Icon name="plus" />{selected ? "Новая задача" : !studio.projects.length && view !== "Команда" ? "Новый проект" : actions[view]}</button>
        </div>
      </div>

      {view === "Аналитика" && <>
        <Metrics report={report} days={days} debt={debt} current={category} open={setCategory} />
        <div className={s.split}>
          <CashChart key={days} report={report} days={days} />

            <section className={s.panel}>
              <h2>Поступления по клиентам</h2>
              {studio.clients.map((client) => {
                const ids = studio.projects.filter((p) => p.clientId === client.id).map((p) => p.id);
                const income = report.entries.filter((item) => ids.includes(item.projectId) && item.kind === "income").reduce((sum, item) => sum + item.amount, 0);
                return { client, income };
              }).sort((a, b) => b.income - a.income).map(({ client, income }) =>
                <button key={client.id} className={s.clientIncome} onClick={() => { navigate("Проекты"); setClientFilter(client.id); }}>
                  {client.name}<b>{rub(income)}</b><Bar value={income} max={report.income} />
                </button>)}
            </section>
        </div>
      </>}

      {view === "Обзор" && <Today studio={studio} rows={rows} date={date} openProject={openProject} edit={setEditor} save={save} toggle={toggle} />}

      {view === "Аналитика" && <ProjectBreakdown studio={studio} report={report} open={openProject} />}
      {view === "Аналитика" && <section className={s.panel}>
        <div className={s.panelHead}><h2>{{ income: "Поступления", expense: "Расходы", balance: "Все операции", debt: "Остатки по договорам" }[category]}</h2>
          {category !== "balance" && <button className={s.link} onClick={() => setCategory("balance")}>Все операции</button>}
        </div>
        {category === "debt" ? stats.map(({ project, debt, income }) =>
          <button key={project.id} className={s.entry} onClick={() => openProject(project.id)}>
            <span>{project.name}<small>Получено {rub(income)} из {rub(project.budget ?? 0)}</small></span><b>{rub(debt)}</b>
          </button>) : entries.length ? entries.map((entry) =>
          <button key={entry.id} className={s.entry} onClick={() => setEditor({ kind: "Операция", payment: entry })}>
            <span>{entry.note || (entry.kind === "income" ? "Поступление" : "Расход")}<small>{shortDate(entry.date)} · {studio.projects.find((item) => item.id === entry.projectId)?.name}</small></span>
            <b className={entry.kind === "income" ? s.green : s.red}>{rub(entry.kind === "income" ? entry.amount : -entry.amount, true)}</b>
          </button>) : <p className={s.empty}>За этот период операций нет.</p>}
      </section>}

      {view === "Проекты" && (selected ? <>
        <section className={s.panel}>
          <div className={s.panelHead}><h2>{selected.project.stage} · {shortDate(selected.project.deadline)}</h2>
            <button className={s.link} onClick={() => setEditor({ kind: "Проект", project: selected.project })}>Изменить проект</button>
          </div>
          <p className={s.hint}>Руководитель · {selected.project.lead ? memberName(selected.project.lead) : "Не назначен"}</p>
          <div className={s.summary}>
            <span>Договор<b>{rub(selected.project.budget ?? 0)}</b></span><span>Получено<b>{rub(selected.income)}</b></span>
            <span>Расходы<b>{rub(selected.expense)}</b></span><span>К оплате<b>{rub(selected.debt)}</b></span>
          </div>
          <button className={s.link} onClick={() => setEditor({ kind: "Операция", projectId: openId })}>+ Добавить операцию</button>
        </section>
        <section className={s.panel}><h2>Задачи проекта</h2>{taskList(rows.filter(({ project }) => project.id === openId))}</section>
      </> : <section className={s.panel}>
        <div className={s.filters}>
          {FILTERS.map((item) => <button key={item} aria-pressed={filter === item} onClick={() => setFilter(item)}>{item} · {queues[item].filter((p) => !clientFilter || p.clientId === clientFilter).length}</button>)}
          {clientFilter && <button onClick={() => setClientFilter("")}>{clientName(clientFilter)} ×</button>}
        </div>
        {projectList(visible)}
      </section>)}

      {view === "Задачи" && <section className={s.panel}>
        <div className={s.filters}>
          {TASK_FILTERS.map((item) => <button key={item} aria-pressed={taskFilter === item} onClick={() => setTaskFilter(item)}>{item}</button>)}
          <select aria-label="Исполнитель" value={who} onChange={(e) => setWho(e.target.value)}>
            <option value="all">Все участники</option>
            {studio.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </div>
        {taskList(filtered)}
      </section>}

      {view === "Команда" && <>
        <Roster save={save} studio={studio} rows={rows} date={date} project={openProject}
          tasks={(member) => showTasks("Все", member.id)}
          edit={(member) => setEditor({ kind: "Участник", member })}
          assign={(member) => setEditor({ kind: "Задача", projectId: active[0].id, assignee: member.id })} />
        <button className={s.link} onClick={() => showTasks("Без исполнителя")}>Без исполнителя · {rows.filter(({ task, project }) => !task.done && !task.assignee && project.stage !== "Сдан").length} <Icon name="next" /></button>
      </>}

      {view === "Клиенты" && !studio.clients.length && <p className={s.empty}>Добавьте клиента при создании проекта.</p>}
      {view === "Клиенты" && <div className={s.cards}>
        {studio.clients.map((client) => {
          const list = stats.filter((row) => row.project.clientId === client.id);
          return <button className={s.panel} key={client.id} onClick={() => { navigate("Проекты"); setClientFilter(client.id); }}>
            <strong>{client.name}</strong><small>Проектов в работе · {list.filter((row) => row.project.stage !== STAGES[2]).length}</small>
            <p>Получено <b>{rub(list.reduce((sum, item) => sum + item.income, 0))}</b></p>
            <p>К оплате <b>{rub(list.reduce((sum, item) => sum + item.debt, 0))}</b></p>
          </button>;
        })}
      </div>}
      <footer className={s.footer}>{saved ? "Данные хранятся в этом браузере" : "Хранилище недоступно. Правки сохранятся только до закрытия страницы."}</footer>
    </div>
    {undo && !editor && <div role="status" className={s.toast}>
      {undo.text}<button onClick={() => save(undo.studio)}>Отменить</button>
    </div>}
    {editor && <EditorDialog editor={editor} studio={studio} close={() => setEditor(null)} save={save} />}
  </main>;
}

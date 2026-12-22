import { useEffect, useState } from "react";
import { Icon } from "./Icon";
import { dueLabel } from "@/lib/plans";
import { rub } from "@/lib/workspace";
import { projectStats, shortDate } from "./Analytics";
import type { Editor } from "./Editors";
import { dueOf, weekLoad, type Assignment, type Project, type Studio, type Task } from "./model";
import s from "./today.module.css";

type Item = {
  id: string;
  project: Project;
  task?: Task;
  amount?: number;
  title: string;
  reason: string;
  date: string;
};

function inbox(studio: Studio, rows: Assignment[], date: string) {
  const items: Item[] = [];
  for (const row of rows) {
    const { task, project } = row;
    if (task.done || project.stage === "Сдан") continue;
    const due = dueOf(row);
    if (due > date && task.assignee && !task.urgent) continue;
    const reason = due < date ? "Просрочено" : !task.assignee ? "Нет исполнителя" : task.urgent ? "Срочно" : "На сегодня";
    items.push({ id: project.id + "/" + task.id, project, task, title: task.title, reason, date: due });
  }
  for (const { project, debt } of projectStats(studio)) {
    if (debt && project.paymentDue && project.paymentDue <= date) {
      items.push({ id: "pay/" + project.id, project, title: "Проверить оплату", reason: rub(debt), amount: debt, date: project.paymentDue });
    }
    const late = project.deadline <= date && project.stage !== "Сдан";
    const review = project.stage === "На согласовании";
    if (review || (late && !items.some((item) => item.project.id === project.id && item.task && item.date <= date))) {
      items.push({ id: "project/" + project.id, project, date: project.deadline,
        title: review ? "Уточнить решение клиента" : "Проверить сдачу проекта", reason: project.stage });
    }
  }
  return items.sort((a, b) => a.date.localeCompare(b.date));
}

type Props = {
  studio: Studio; rows: Assignment[]; date: string;
  openProject: (id: string) => void; edit: (editor: Editor) => void;
  save: (studio: Studio, id?: string, message?: string) => void;
  toggle: (row: Assignment) => void;
};

export function Today(props: Props) {
  const { studio, rows, date } = props;
  const [picked, setPicked] = useState("");
  const [compact, setCompact] = useState(() => window.matchMedia("(max-width: 800px)").matches);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 800px)");
    const resize = () => setCompact(media.matches);
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, []);
  const items = inbox(studio, rows, date);
  const current = items.find((item) => item.id === picked) ?? items[0];
  const client = (project: Project) => studio.clients.find((item) => item.id === project.clientId)?.name;
  if (!current) return <div className={s.empty}>
    <h2>{studio.projects.length ? "На сегодня всё" : "Начните с первого проекта"}</h2>
    <p>{studio.projects.length ? "Открытых вопросов по срокам, оплатам и назначениям нет." : "Укажите клиента, стоимость и срок сдачи. Здесь появятся задачи, которым нужно ваше внимание."}</p>
  </div>;

  return <div className={s.layout}>
    <section className={s.list}>
      <h2>Требуют решения <span>{items.length}</span></h2>
      {items.map((item) => <div key={item.id}>
        <button className={s.row} aria-pressed={(compact ? picked : current.id) === item.id} onClick={() => setPicked(compact && picked === item.id ? "" : item.id)}>
          <span className={s.dot} data-kind={item.amount ? "money" : item.task ? "task" : "review"} data-late={item.date < date}>
            <Icon name={item.date < date ? "alert" : item.amount ? "wallet" : item.task ? "Задачи" : "review"} />
          </span>
          <span><b>{item.title}</b><small>{client(item.project)} · {item.project.name}</small></span>
          <span className={s.reason} data-late={item.date < date}><em>{item.reason}</em><small>{dueLabel(item.date)}</small></span>
        </button>
        {compact && picked === item.id && <div className={s.mobile}><Decision item={current} {...props} /></div>}
      </div>)}
    </section>
    {!compact && <aside className={s.desktop}><Decision key={current.id + current.date + current.task?.assignee} item={current} {...props} /></aside>}
  </div>;
}

function Decision({ studio, rows, item, openProject, edit, save, toggle, date }: Props & { item: Item }) {
  const { project, task, amount } = item;
  const [assignee, setAssignee] = useState(task?.assignee ?? "");
  const [deadline, setDeadline] = useState(item.date);
  const client = studio.clients.find((entry) => entry.id === project.clientId)?.name;
  const changed = task && (assignee !== task.assignee || deadline !== item.date);
  function update(next: Project) {
    save({ ...studio, projects: studio.projects.map((p) => p.id === next.id ? next : p) }, undefined, "Изменения сохранены");
  }

  return <div className={s.detail}>
    <button className={s.project} onClick={() => openProject(project.id)}><Icon name="Проекты" />{project.name}<Icon name="expense" /></button>
    <h2>{item.title}</h2>
    {project.lead && <small>Ведёт проект · {studio.members.find((m) => m.id === project.lead)?.name}</small>}
    {task ? <>
      <label>Исполнитель
        <span className={s.field}><Icon name="Команда" /><select value={assignee} onChange={(e) => setAssignee(e.target.value)}>
          <option value="">Не назначен</option>
          {studio.members.filter((m) => m.execute !== false || m.id === task.assignee).map((member) => {
            const hours = weekLoad(rows.filter((row) => row.task !== task), member.id, date);
            const free = member.capacity - hours;
            return <option key={member.id} value={member.id}>{member.name} · {free >= 0 ? "свободно " + free + " ч" : "перегруз " + -free + " ч"}</option>;
          })}
        </select><Icon name="down" /></span>
      </label>
      <small>Оценка задачи — {task.hours} ч. Свободное время указано на неделю.</small>
      <label>Срок задачи<span className={s.field}><input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></span></label>
      {deadline > project.deadline && <small className={s.warning}>Сдача проекта раньше — {shortDate(project.deadline)}</small>}
      {changed ? <button className={s.action} disabled={!deadline} onClick={() => update({ ...project, tasks: project.tasks.map((t) =>
        t.id === task.id ? { ...t, assignee, due: deadline === item.date ? task.due : deadline } : t) })}>Сохранить</button>
        : <button className={s.action} onClick={() => toggle({ project, task })}><Icon name="check" />Отметить выполненной</button>}
      <button className={s.secondary} onClick={() => edit({ kind: "Задача", projectId: project.id, task })}>Все параметры задачи</button>
    </> : amount ? <>
      <p>{client} · Остаток по договору</p><strong>{rub(amount)}</strong>
      <p>Плановая дата оплаты — {shortDate(item.date)}</p>
      <button className={s.action} onClick={() => edit({ kind: "Операция", projectId: project.id, amount })}>Записать поступление</button>
      <button className={s.secondary} onClick={() => edit({ kind: "Проект", project })}>Изменить срок оплаты</button>
    </> : <>
      <p>{client} · Сдача {shortDate(project.deadline)}</p>
      <p>Выполнено задач — {project.tasks.filter((t) => t.done).length} из {project.tasks.length}</p>
      <button className={s.action} onClick={() => openProject(project.id)}>Открыть проект</button>
      {project.stage === "На согласовании" && <button className={s.secondary} onClick={() => update({ ...project, stage: "В работе" })}>Вернуть на доработку</button>}
      <button className={s.secondary} onClick={() => edit({ kind: "Проект", project })}>Изменить срок или статус</button>
    </>}
  </div>;
}

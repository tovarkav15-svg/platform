import Link from "next/link";
import { useEffect, useState } from "react";
import { profileHref } from "@/lib/links";
import { supabase } from "@/lib/supabase";
import { Modal } from "../Modal";
import { Avatar } from "../Avatar";
import { dueOf, weekLoad, type Assignment, type Member, type Studio } from "./model";
import s from "./people.module.css";

type Person = { id: string; username: string; display_name: string; avatar: string | null; accent: string };
export type Identity = Pick<Person, "id" | "username">;

export function ProfilePicker({ studio, member, selected, pick }: {
  studio: Studio; member?: Member; selected?: Identity; pick: (person?: Person) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Person[]>([]);
  const [hint, setHint] = useState("");
  useEffect(() => {
    const term = query.trim().replace(/^@/, "").replace(/[^\p{L}\p{N}_ .-]/gu, "").slice(0, 50);
    if (selected || term.length < 2) return;
    const controller = new AbortController();
    const timeout = setTimeout(async () => {
      const safe = term.replaceAll("_", "\\_");
      const { data, error } = await supabase.from("profiles").select("id, username, display_name, avatar, accent")
        .eq("discoverable", true).or(`username.ilike.%${safe}%,display_name.ilike.%${safe}%`)
        .limit(6).abortSignal(controller.signal);
      if (controller.signal.aborted) return;
      setResults(data ?? []);
      setHint(error ? "Поиск недоступен. Повторите позже." : data?.length ? "" : "Профили не найдены");
    }, 300);
    return () => { clearTimeout(timeout); controller.abort(); };
  }, [query, selected]);

  if (selected) return <div className={s.picked}>@{selected.username}
    {member?.id !== selected.id && <button type="button" onClick={() => pick()}>Отвязать</button>}
  </div>;
  return <div className={s.search}>
    <label>Профиль Relic<input type="search" autoComplete="off" placeholder="@ник или имя" value={query} onChange={(e) => {
      setQuery(e.target.value); setHint(""); setResults([]);
    }} /></label>
    {hint && <small role="status">{hint}</small>}
    {results.map((person) => {
      const exists = studio.members.some((item) => item.id !== member?.id && (item.profile?.id === person.id || item.id === person.id));
      return <button type="button" key={person.id} disabled={exists} onClick={() => {
        pick(person); setQuery(""); setResults([]);
      }}>
        <Avatar name={person.display_name} avatar={person.avatar} accent={person.accent} size={30} />
        <span>{person.display_name}<small>@{person.username}{exists && " · уже в команде"}</small></span>
      </button>;
    })}
  </div>;
}

export function Roster({ studio, rows, date, edit, tasks, assign, project, save }: {
  studio: Studio; rows: Assignment[]; date: string;
  edit: (member: Member) => void; tasks: (member: Member) => void;
  save: (studio: Studio, id?: string, message?: string) => void;
  assign: (member: Member) => void; project: (id: string) => void;
}) {
  const [source, setSource] = useState<Member | null>(null);
  const [target, setTarget] = useState("");
  const [department, setDepartment] = useState("");
  const [filter, setFilter] = useState("Все");
  const groups = Array.from(new Set(studio.members.map((m) => m.department || "Без отдела")));
  useEffect(() => {
    if (department && !groups.includes(department)) setDepartment("");
  }, [department, studio.members]);

  const active = rows.filter((row) => row.project.stage !== "Сдан" && !row.task.done);
  const transfer = active.filter((row) => row.task.assignee === source?.id);
  const recipient = studio.members.find((member) => member.id === target);
  const roster = studio.members.map((member) => {
    const hours = weekLoad(active, member.id, date);
    const assigned = active.filter((row) => row.task.assignee === member.id);
    const late = assigned.filter((row) => dueOf(row) < date).length;
    const leads = studio.projects.filter((item) => item.lead === member.id && item.stage !== "Сдан");
    return { member, hours, assigned, late, leads };
  }).filter(({ member }) => !department || (member.department || "Без отдела") === department);
  const groupsByLoad = {
    "Все": roster,
    "Есть время": roster.filter(({ member, hours }) => member.execute !== false && hours < member.capacity),
    "Перегружены": roster.filter(({ member, hours }) => hours > member.capacity),
    "С просрочкой": roster.filter(({ late }) => late > 0),
  };
  const visible = groupsByLoad[filter as keyof typeof groupsByLoad];
  return <div className={s.roster}>
    <div className={s.controls}>
      {Object.entries(groupsByLoad).map(([label, people]) => <button key={label} aria-pressed={filter === label}
        onClick={() => setFilter(label)}>{label} <span>{people.length}</span></button>)}
      <select aria-label="Отдел" value={department} onChange={(e) => setDepartment(e.target.value)}>
        <option value="">Все отделы</option>
        {groups.map((group) => <option key={group}>{group}</option>)}
      </select>
    </div>
    {!visible.length && <p>В этой группе пока никого нет.</p>}
    {visible.map(({ member, assigned, hours, late, leads }) => <article key={member.id} className={s.person}>
      <div className={s.name}>
        <span>{member.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("")}</span>
        <div><b>{member.name}</b>
          {member.profile && <Link href={profileHref(member.profile.username)}>@{member.profile.username} ↗</Link>}
          <small>{[member.department, member.role].filter(Boolean).join(" · ") || "Без должности"}</small>
        </div>
      </div>
      <button className={s.tasks} onClick={() => tasks(member)}>
        Открыто задач · {assigned.length}<small data-late={late > 0}>{late ? `Просрочено · ${late}` : "Без просрочек"}</small>
      </button>
      <div className={s.hours} data-over={hours > member.capacity}>
        <b>{hours > member.capacity ? "Перегруз" : "Свободно"} {Math.abs(member.capacity - hours)} ч</b>
        <small>{hours} из {member.capacity} ч на 7 дней</small>
        <div><i style={{width: Math.min(100, 100 * hours / member.capacity) + "%"}} /></div>
      </div>
      <div className={s.actions}>
        {member.execute !== false && studio.projects.some((item) => item.stage !== "Сдан") &&
          <button onClick={() => assign(member)}>+ Задача</button>}
        {assigned.length > 0 && studio.members.some((item) => item.id !== member.id && item.execute !== false) && <button onClick={() => { setSource(member); setTarget(""); }}>Передать</button>}
        <button onClick={() => edit(member)}>Изменить</button>
      </div>
      {(member.duties || leads.length > 0) && <div className={s.duties}>
        {member.duties && <p>{member.duties}</p>}
        {leads.map((item) => <button key={item.id} onClick={() => project(item.id)}>Ведёт · {item.name} ↗</button>)}
      </div>}
    </article>)}
    {source && <Modal open onClose={() => setSource(null)} title="Передать задачи">
      <div className={s.transfer}>
        <p>{source.name} · Открытых задач — {transfer.length}</p>
        <ul>{transfer.map(({ task, project }) => <li key={project.id + task.id}>
          {task.title}<small>{project.name} · {task.hours} ч</small>
        </li>)}</ul>
        <label>Новый исполнитель<select value={target} onChange={(e) => setTarget(e.target.value)}>
          <option value="">Выберите сотрудника</option>
          {studio.members.filter((m) => m.id !== source.id && m.execute !== false)
            .map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select></label>
        {recipient && <p>Загрузка после передачи на 7 дней — {weekLoad(active, recipient.id, date) + weekLoad(active, source.id, date)} из {recipient.capacity} ч</p>}
        <button disabled={!recipient} onClick={() => {
          const projects = studio.projects.map((p) => p.stage === "Сдан" ? p : {
            ...p, tasks: p.tasks.map((task) => !task.done && task.assignee === source.id ? { ...task, assignee: target } : task),
          });
          save({ ...studio, projects }, undefined, "Задачи переданы");
          setSource(null);
        }}>Передать задачи</button>
      </div>
    </Modal>}
  </div>;
}

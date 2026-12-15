import { useState, type FormEvent } from "react";
import { addDays, iso, today } from "@/lib/plans";
import { Modal } from "../Modal";
import { ProfilePicker, type Identity } from "./People";
import { STAGES, type Member, type Payment, type Project, type Studio, type Task } from "./model";
import s from "./team.module.css";

export type Editor =
  | { kind: "Проект"; project?: Project }
  | { kind: "Задача"; projectId: string; task?: Task; assignee?: string }
  | { kind: "Участник"; member?: Member }
  | { kind: "Операция"; projectId?: string; amount?: number; payment?: Payment };

export function EditorDialog({ editor, studio, close, save }: {
  editor: Editor; studio: Studio; close: () => void; save: (studio: Studio, openId?: string, message?: string) => void;
}) {
  const project = editor.kind === "Проект" ? editor.project : undefined;
  const task = editor.kind === "Задача" ? editor.task : undefined;
  const member = editor.kind === "Участник" ? editor.member : undefined;
  const [identity, setIdentity] = useState<Identity | undefined>(member?.profile);
  const [fullName, setFullName] = useState(member?.name ?? "");
  const payment = editor.kind === "Операция" ? editor.payment : undefined;
  const [client, setClient] = useState(project?.clientId ?? studio.clients[0]?.id ?? "");
  const [error, setError] = useState("");
  const editing = Boolean(project || task || member || payment);
  const preset = "projectId" in editor ? editor.projectId : undefined;

  function removeItem() {
    if (payment) {
      save({ ...studio, payments: studio.payments.filter((entry) => entry.id !== payment.id) }, undefined, "Операция удалена");
    } else if (task) {
      const projects = studio.projects.map((item) => item.id === preset
        ? { ...item, tasks: item.tasks.filter((row) => row.id !== task.id) } : item);
      save({ ...studio, projects }, undefined, "Задача удалена");
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const field = (key: string) => String(data.get(key) ?? "").trim();
    const name = field("name");
    if (editor.kind !== "Операция" && !name) return setError("Заполните название или имя.");
    const id = crypto.randomUUID();
    switch (editor.kind) {
      case "Участник": {
        const execute = data.has("execute");
        const manage = data.has("manage");
        if (member && !execute && studio.projects.some((p) => p.stage !== "Сдан" && p.tasks.some((t) => t.assignee === member.id && !t.done))) {
          return setError("Сначала передайте открытые задачи другому исполнителю.");
        }
        if (member && !manage && studio.projects.some((p) => p.stage !== "Сдан" && p.lead === member.id)) {
          return setError("Сначала смените руководителя активных проектов.");
        }
        const updated: Member = {
          id: member?.id ?? id, name, role: field("role"), capacity: Number(field("capacity")),
          department: field("department"), duties: field("duties"), execute, manage, profile: identity,
        };
        const members = member ? studio.members.map((item) => item.id === member.id ? updated : item) : [...studio.members, updated];
        save({ ...studio, members });
        break;
      }
      case "Операция": {
        const updated: Payment = { id: payment?.id ?? id, projectId: field("project"), date: field("date"),
          kind: field("kind") === "expense" ? "expense" : "income", amount: Number(field("amount")), note: field("note") };
        const payments = payment ? studio.payments.map((item) => item.id === payment.id ? updated : item) : [...studio.payments, updated];
        save({ ...studio, payments }, undefined, payment ? "Операция изменена" : "Операция добавлена");
        break;
      }
      case "Проект": {
        const clientName = field("newClient");
        if (!client && !clientName) return setError("Введите имя клиента.");
        const existing = studio.clients.find((item) => item.name.toLowerCase() === clientName.toLowerCase());
        const clientId = client || existing?.id || crypto.randomUUID();
        const clients = client || existing ? studio.clients : [...studio.clients, { id: clientId, name: clientName }];
        const template = field("template") === "delivery"
          ? ["Собрать бриф", "Подготовить первый вариант", "Согласовать результат", "Передать материалы"] : [];
        const tasks = project?.tasks ?? template.map((title) => ({ id: crypto.randomUUID(), title, assignee: "", done: false, hours: 2 }));
        const stage = STAGES.find((item) => item === field("stage")) ?? STAGES[0];
        const updated = { id: project?.id ?? id, name, clientId, lead: field("lead"), deadline: field("deadline"), budget: Number(field("budget")), paymentDue: field("paymentDue"), stage, tasks };
        const projects = project ? studio.projects.map((item) => item.id === project.id ? updated : item) : [...studio.projects, updated];
        save({ ...studio, clients, projects }, updated.id);
        break;
      }
      case "Задача": {
        const updated = { id: task?.id ?? id, title: name, due: field("due"), hours: Number(field("hours")),
          urgent: data.has("urgent"), assignee: field("assignee"), done: task?.done ?? false };
        const projects = studio.projects.map((item) => {
          if (item.id !== field("project")) return item;
          const tasks = task ? item.tasks.map((row) => row.id === task.id ? updated : row) : [...item.tasks, updated];
          return { ...item, tasks };
        });
        save({ ...studio, projects });
        break;
      }
    }
  }

  return <Modal open onClose={close} title={editor.kind}>
    <form className={s.form} onSubmit={submit}>
      {editor.kind === "Участник" && <>
        <ProfilePicker studio={studio} member={member} selected={identity} pick={(person) => {
          setIdentity(person ? { id: person.id, username: person.username } : undefined);
          if (person) setFullName(person.display_name || person.username);
        }} />
        <label>Имя и фамилия<input name="name" required maxLength={120} value={fullName} onChange={(e) => setFullName(e.target.value)} /></label>
      </>}
      {(editor.kind === "Задача" || editor.kind === "Проект") && <label>Название
        <input name="name" autoFocus required maxLength={120} defaultValue={project?.name ?? task?.title} /></label>}
      {editor.kind === "Проект" && <>
        <label>Клиент<select name="client" value={client} onChange={(e) => setClient(e.target.value)}>
          {studio.clients.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          <option value="">Добавить клиента</option>
        </select></label>
        {!client && <label>Название клиента<input name="newClient" required maxLength={70} /></label>}
        <div className={s.pair}>
          <label>Срок сдачи<input name="deadline" type="date" required defaultValue={project?.deadline ?? iso(addDays(new Date(), 6))} /></label>
          <label>Договор, ₽<input name="budget" type="number" min="0" max="999999999" defaultValue={project?.budget} placeholder="0" /></label>
        </div>
        <label>Руководитель проекта<select name="lead" defaultValue={project?.lead ?? ""}>
          <option value="">Не назначен</option>
          {studio.members.filter((m) => m.manage || m.id === project?.lead).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select></label>
        <label>Плановая дата оплаты<input name="paymentDue" type="date" defaultValue={project?.paymentDue} /></label>
        {project ? <label>Статус<select name="stage" defaultValue={project.stage}>{STAGES.map((stage) => <option key={stage}>{stage}</option>)}</select></label>
          : <label>Шаблон<select name="template"><option value="delivery">Клиентский проект</option><option value="empty">Пустой проект</option></select></label>}
      </>}
      {(editor.kind === "Операция" || editor.kind === "Задача") && <label>Проект
        <select name="project" required defaultValue={payment?.projectId ?? preset ?? ""} disabled={!!task}>
          {studio.projects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        {task && <input type="hidden" name="project" value={preset} />}
      </label>}
      {editor.kind === "Задача" && <>
        <label>Исполнитель<select name="assignee" defaultValue={task?.assignee ?? editor.assignee ?? ""}>
          <option value="">Без исполнителя</option>
          {studio.members.filter((m) => m.execute !== false || m.id === task?.assignee).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
        <div className={s.pair}>
          <label>Срок задачи<input name="due" type="date" defaultValue={task?.due} /></label>
          <label>Оценка, ч<input name="hours" type="number" min="0" max="999" step=".5" required defaultValue={task?.hours ?? 2} /></label>
        </div>
        <small>Без отдельной даты действует срок проекта.</small>
        <label className={s.check}><input name="urgent" type="checkbox" defaultChecked={task?.urgent} />Срочная задача</label>
      </>}
      {editor.kind === "Участник" && <>
        <div className={s.pair}>
          <label>Отдел<input name="department" list="departments" maxLength={48} defaultValue={member?.department} placeholder="Дизайн" /></label>
          <datalist id="departments">{Array.from(new Set(studio.members.map((m) => m.department))).filter(Boolean).map((d) => <option key={d} value={d} />)}</datalist>
          <label>Должность<input name="role" maxLength={60} defaultValue={member?.role} placeholder="Арт-директор" /></label>
        </div>
        <label>Зона ответственности<input name="duties" maxLength={180} defaultValue={member?.duties} placeholder="Принимает макеты перед сдачей клиенту" /></label>
        <label className={s.check}><input name="execute" type="checkbox" defaultChecked={member?.execute !== false} />Выполняет задачи</label>
        <label className={s.check}><input name="manage" type="checkbox" defaultChecked={member?.manage} />Руководит проектами</label>
        <label>Доступно часов в неделю<input type="number" required name="capacity" min="1" max="168" defaultValue={member?.capacity ?? 40} /></label>
        <small>Связь с профилем действует в этом браузере. Доступ к Team остаётся у модераторов.</small>
      </>}
      {editor.kind === "Операция" && <>
        <label>Тип<select name="kind" defaultValue={payment?.kind}><option value="income">Поступление</option><option value="expense">Расход</option></select></label>
        <div className={s.pair}>
          <label>Сумма, ₽<input name="amount" type="number" min="1" max="999999999" required defaultValue={payment?.amount ?? editor.amount} /></label>
          <label>Дата<input name="date" type="date" max={today()} required defaultValue={payment?.date ?? today()} /></label>
        </div>
        <label>Комментарий<input name="note" maxLength={100} defaultValue={payment?.note} /></label>
      </>}
      {error && <span role="alert" className={s.red}>{error}</span>}
      <button className={s.primary} type="submit">{editing ? "Сохранить" : editor.kind === "Проект" ? "Создать проект" : "Добавить"}</button>
      {(payment || task) && <button className={s.remove} type="button" onClick={removeItem}>
        {payment ? "Удалить операцию" : "Удалить задачу"}
      </button>}
    </form>
  </Modal>;
}

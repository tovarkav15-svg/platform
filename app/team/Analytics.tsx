import { useState } from "react";
import { rub } from "@/lib/workspace";
import { CountUp } from "../CountUp";
import { Icon } from "./Icon";
import { dueOf, periodData, totals, type Assignment, type Studio } from "./model";
import s from "./team.module.css";

export const TASK_FILTERS = ["Все", "В работе", "Просрочено", "Готово", "Без исполнителя", "Срочные"] as const;
export type TaskFilter = typeof TASK_FILTERS[number];
export type Category = "income" | "expense" | "balance" | "debt";
type Report = ReturnType<typeof periodData>;
export const shortDate = (date: string) => new Date(date + "T12:00:00").toLocaleDateString("ru-RU", { day: "numeric", month: "short" }).replace(".", "");

export function taskGroup(row: Assignment, date: string) {
  if (row.task.done) return "Готово";
  return dueOf(row) < date ? "Просрочено" : "В работе";
}

export function projectStats(studio: Studio) {
  return studio.projects.map((project) => {
    const money = totals(studio.payments.filter((entry) => entry.projectId === project.id));
    return { project, ...money, debt: Math.max(0, (project.budget ?? 0) - money.income) };
  });
}

function Delta({ value, previous, days, expense }: { value: number; previous: number; days: number; expense: boolean }) {
  const change = value - previous;
  if (!previous) return <small>За предыдущие {days} дн. — 0 ₽</small>;
  const percent = Math.round(Math.abs(change / previous) * 100);
  return <small title={`За предыдущие ${days} дн. — ${rub(previous)}`}><b className={change === 0 ? "" : (change > 0) !== expense ? s.green : s.red}>
    {change > 0 ? "↑" : change < 0 ? "↓" : ""} {percent}%</b> за {days} дн.</small>;
}

export function Metrics({ report, days, debt, open, current }: {
  report: Report; days: number; debt: number; open: (category: Category) => void; current?: Category;
}) {
  return <div className={s.metrics}>
    {([["income", "Поступления"], ["expense", "Расходы"], ["balance", "Денежный поток"], ["debt", "Остаток к оплате"]] as const)
      .map(([key, title]) => (
        <button key={key} className={s.metric} data-kind={key} aria-pressed={key === current} onClick={() => open(key)}>
          <span><i><Icon name={key} /></i>{title}</span>
          <strong><CountUp value={key === "debt" ? debt : report[key]} format={(n) => rub(n)} /></strong>
          {key === "debt" ? <small>По всем договорам</small> :
            <Delta days={days} value={report[key]} previous={report.prior[key]} expense={key === "expense"} />}
        </button>
      ))}
  </div>;
}

function curve(values: number[], max: number) {
  const step = 600 / (values.length - 1);
  const y = (index: number) => 176 - 166 * values[index] / max;
  let d = "M0 " + y(0);
  for (let i = 1; i < values.length; i++) {
    const middle = (i - 0.5) * step;
    d += ` C${middle} ${y(i - 1)} ${middle} ${y(i)} ${i * step} ${y(i)}`;
  }
  return d;
}

export function CashChart({ report, days }: { report: Report; days: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const rows = report.series;
  const maxValue = Math.max(1, ...rows.flatMap((row) => [row.income, row.expense]));
  const unit = Math.pow(10, Math.floor(Math.log10(maxValue)) - 1);
  const max = Math.ceil(maxValue / (4 * unit)) * 4 * unit;
  const active = hover === null ? null : rows[hover];
  const percent = (index: number) => index / (rows.length - 1) * 100;
  const compact = new Intl.NumberFormat("ru-RU", { notation: "compact", maximumFractionDigits: 1 });
  return <section className={s.panel}>
    <div className={s.panelHead}><h2>Движение денег</h2><small>{days === 7 ? "По дням" : days === 30 ? "По 3 дня" : "По 6 дней"}</small></div>
    <div className={s.legend}><span>Поступления</span><span>Расходы</span></div>
    <div className={s.plot} onPointerLeave={() => setHover(null)}>
      {[0, 1, 2, 3, 4].map((tick) => <div key={tick} className={s.gridLine} style={{ bottom: (4 + 166 * tick / 4) / 180 * 100 + "%" }}>
        <span>{compact.format(max * tick / 4)}</span></div>)}
      <svg key={days} viewBox="0 0 600 180" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="teamFill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#785bff" stopOpacity=".23" /><stop offset="100%" stopColor="#785bff" stopOpacity=".01" />
        </linearGradient></defs>
        {(["income", "expense"] as const).map((key) => {
          const line = curve(rows.map((item) => item[key]), max);
          return <g key={key}>
            {key === "income" && <path className={s.area} d={line + " V176 H0 Z"} fill="url(#teamFill)" />}
            <path className={s.stroke} d={line} fill="none" stroke={key === "income" ? "#7357f6" : "#f59a59"} strokeWidth="2.6" vectorEffect="non-scaling-stroke" />
          </g>;
        })}
      </svg>
      {rows.map((entry, index) => {
        const dateLabel = entry.from === entry.to ? shortDate(entry.from) : shortDate(entry.from) + " – " + shortDate(entry.to);
        return <button key={entry.from} className={s.point}
          style={{ left: percent(index) + "%", width: 100 / (rows.length - 1) + "%" }}
          onPointerEnter={() => setHover(index)} onFocus={() => setHover(index)} onBlur={() => setHover(null)}
          onClick={() => setHover(index)}
          aria-label={`${dateLabel}, поступления ${rub(entry.income)}, расходы ${rub(entry.expense)}`}>
          {(index % (days === 7 ? 2 : days === 90 ? 5 : 3) === 0 || index === rows.length - 1) && <small>{shortDate(index === rows.length - 1 ? entry.to : entry.from)}</small>}
        </button>;
      })}
      {active && hover !== null && <div className={s.guide} style={{ left: percent(hover) + "%" }}>
        <div className={s.tooltip} style={{ transform: hover > rows.length / 2 ? "translateX(-105%)" : "translateX(5%)" }}>
          <b>{shortDate(active.from)}{active.from !== active.to && " – " + shortDate(active.to)}</b>
          <span>Приход {rub(active.income)}</span><span>Расход {rub(active.expense)}</span>
        </div>
      </div>}
    </div>
  </section>;
}

export function TaskRing({ rows, date, open }: { rows: Assignment[]; date: string; open: (filter: TaskFilter) => void }) {
  const slices = (["Готово", "В работе", "Просрочено"] as const).map((label) => ({
    label, count: rows.filter((row) => taskGroup(row, date) === label).length,
  }));
  const total = rows.length || 1;
  return <section className={s.panel}>
    <div className={s.panelHead}><h2>Задачи</h2><button className={s.link} onClick={() => open("Все")}>Все задачи <Icon name="next" /></button></div>
    <div className={s.ring}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="51" fill="none" stroke="#f3f4f8" strokeWidth="12" />
        {slices.map(({ label, count }, index) => {
          const offset = slices.slice(0, index).reduce((sum, item) => sum + item.count, 0) / total * 100;
          const size = count / total * 100;
          return count > 0 && <circle key={label} cx="60" cy="60" r="51" fill="none" strokeWidth="12"
            pathLength={100} stroke={["#27b58b", "#8067fc", "#ff8c70"][index]}
            strokeDasharray={`${size === 100 ? 100 : size * .98} 100`} strokeDashoffset={-offset} />;
        })}
      </svg>
      <strong><CountUp value={slices[0].count / total * 100} />%</strong><small>выполнено</small>
    </div>
    <div className={s.ringList}>{slices.map(({ label, count }) => <button key={label} onClick={() => open(label)}>
      <span>{label}</span><b>{count}</b></button>)}</div>
  </section>;
}

export function ProjectBreakdown({ studio, report, open }: { studio: Studio; report: Report; open: (id: string) => void }) {
  const projects = studio.projects.map((project) => ({
    project, ...totals(report.entries.filter((entry) => entry.projectId === project.id)),
  })).sort((a, b) => a.balance - b.balance);
  return <section className={s.panel}>
    <div className={s.panelHead}><h2>Деньги по проектам</h2>
      <small>{shortDate(report.series[0].from)} – {shortDate(report.series[report.series.length - 1].to)}</small>
    </div>
    <div className={s.moneyLabels}><span>Проект</span><span>Поступления</span><span>Расходы</span><span>Разница</span></div>
    {projects.map(({ project, income, expense, balance }) =>
      <button key={project.id} className={s.moneyRow} onClick={() => open(project.id)}>
        <b>{project.name}</b>
        <span><small>Поступления</small>{rub(income)}</span>
        <span><small>Расходы</small>{rub(expense)}</span>
        <span className={balance < 0 ? s.red : balance > 0 ? s.green : ""}><small>Разница</small>{rub(balance, true)}</span>
      </button>)}
  </section>;
}

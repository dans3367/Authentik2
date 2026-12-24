import { useTranslation } from "react-i18next";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { axisProps, chartGrid, tooltipProps } from "@/components/tasky-charts";
import type { QuestionSummary, ResponseSummary } from "@shared/formResponses";
import type { Period } from "./form-responses";

// Calendar days have no time zone, so all date math here stays in UTC.
const dayMs = 86_400_000;
const parseDay = (date: string) => Date.parse(`${date}T00:00:00Z`);
const formatDay = (time: number) => new Date(time).toISOString().slice(0, 10);

/** Fill the gaps between days, and use wider columns as the range grows. */
function trend(days: ResponseSummary["days"], from: string) {
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const start = from ? new Date(from) : null;
  const first = start
    ? Date.UTC(start.getFullYear(), start.getMonth(), start.getDate())
    : Math.min(parseDay(days[0].date), today - 6 * dayMs);
  const span = (today - first) / dayMs + 1;
  const unit = span <= 31 ? "day" : span <= 183 ? "week" : "month";
  const bucket = (time: number) => {
    const date = new Date(time);
    if (unit === "month") return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1);
    return unit === "week" ? time - ((date.getUTCDay() + 6) % 7) * dayMs : time;
  };
  const counts = new Map<string, number>();
  for (let time = first; time <= today; time += dayMs) counts.set(formatDay(bucket(time)), 0);
  for (const { date, count } of days) {
    const name = formatDay(bucket(parseDay(date)));
    counts.set(name, (counts.get(name) ?? 0) + count);
  }
  return { unit, data: [...counts].map(([date, count]) => ({ date, count })) };
}

export default function FormResponsesSummary({ summary, period, from }: {
  summary: ResponseSummary; period: Period; from: string;
}) {
  const { t, i18n } = useTranslation();
  const text = (key: string, options?: Record<string, unknown>) => t(`formsPage.inbox.${key}`, options);
  const number = (value: number) => value.toLocaleString(i18n.language, { maximumFractionDigits: 1 });
  const { unit, data } = trend(summary.days, from);
  const dayLabel = (date: string) => new Intl.DateTimeFormat(i18n.language, {
    timeZone: "UTC",
    month: "short",
    ...(unit === "month" ? { year: "numeric" } : { day: "numeric" }),
  }).format(parseDay(date));
  const title = text(`trend.${unit}`);

  return (
    <div className="fr-summary">
      {period !== "today" && (
        <section className="fr-card fr-trend">
          <h3>{title}</h3>
          <div aria-hidden>
            <ResponsiveContainer width="100%" height={190}>
              <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                {chartGrid}
                <XAxis dataKey="date" {...axisProps} tickFormatter={dayLabel} minTickGap={24} tickMargin={8} />
                <YAxis {...axisProps} width={34} allowDecimals={false} />
                <Tooltip {...tooltipProps} labelFormatter={dayLabel} formatter={(value) => number(Number(value))} />
                <Bar dataKey="count" name={text("responses")} fill="var(--fr-mark)" radius={[4, 4, 0, 0]}
                  maxBarSize={24} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <table className="sr-only">
            <caption>{title}</caption>
            <tbody>
              {data.map(({ date, count }) => (
                <tr key={date}><th scope="row">{dayLabel(date)}</th><td>{number(count)}</td></tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      {summary.analyzed < summary.matching && (
        <p className="fr-note">{text("sampled", { analyzed: number(summary.analyzed), total: number(summary.matching) })}</p>
      )}
      {summary.questions.map((question) => (
        <section className="fr-card" key={question.id}>
          <h3>{question.label ?? text("untitled")}</h3>
          <p>{text("answered", { answered: number(question.answered), total: number(summary.analyzed) })}</p>
          <Breakdown question={question} number={number} text={text} />
        </section>
      ))}
    </div>
  );
}

function Breakdown({ question, number, text }: {
  question: QuestionSummary;
  number: (value: number) => string;
  text: (key: string, options?: Record<string, unknown>) => string;
}) {
  if (!question.answered) return null;
  const { kind, counts, average, min, max, recent } = question;
  if (kind === "text") {
    return (
      <>
        <h4>{text("recentAnswers")}</h4>
        <ul className="fr-recent">{recent?.map((answer, i) => <li key={i}>{answer}</li>)}</ul>
      </>
    );
  }
  const figures = average !== undefined && (
    <div className="fr-figures">
      <span><strong>{number(average)}</strong>{text("average")}</span>
      {kind === "number" && (
        <>
          <span><strong>{number(min!)}</strong>{text("lowest")}</span>
          <span><strong>{number(max!)}</strong>{text("highest")}</span>
        </>
      )}
    </div>
  );
  return (
    <>
      {figures}
      {counts && (
        <ul className="fr-counts">
          {counts.map(({ value, count }) => {
            const share = Math.round((count / question.answered) * 100);
            const label = kind === "boolean" ? text(value === "true" ? "yes" : "no") : value;
            return (
              <li key={value} title={`${label}: ${number(count)} (${share}%)`}>
                <span>{label}</span>
                <i aria-hidden><b style={{ width: `${(count / question.answered) * 100}%` }} /></i>
                <strong>{number(count)}</strong>
                <small>{share}%</small>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

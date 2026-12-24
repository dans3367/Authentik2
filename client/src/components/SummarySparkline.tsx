import { Curve } from "recharts";

export function SummarySparkline({ values, curved = false }: {
  values: (number | null | undefined)[];
  curved?: boolean;
}) {
  if (values.length < 2 || !values.every((v): v is number => v != null)) return null;
  const max = Math.max(1, ...values);
  const flat = values.every((v) => v === values[0]);
  const y = (v: number) => (flat ? 25 : 45 - (v * 40) / max);
  return (
    <svg aria-hidden viewBox="0 0 110 50">
      <Curve
        type={curved ? "monotoneX" : "linear"}
        points={values.map((v, i) => ({ x: 4 + (i * 102) / (values.length - 1), y: y(v) }))}
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle
        cx="106"
        cy={y(values[values.length - 1])}
        r="3"
        stroke="currentColor"
        strokeWidth="2"
        fill="white"
      />
    </svg>
  );
}

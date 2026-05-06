import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

/**
 * Tokens chart pilotés par CSS variables (light/dark adaptatif).
 * On lit les valeurs au moment du rendu pour matcher le thème courant.
 */
function chartColors() {
  if (typeof window === 'undefined') {
    return { grid: 'rgba(47,43,61,0.08)', axis: '#97959e' };
  }
  const styles = getComputedStyle(document.documentElement);
  return {
    grid: styles.getPropertyValue('--chart-grid').trim() || 'rgba(47,43,61,0.08)',
    axis: styles.getPropertyValue('--chart-axis').trim() || '#97959e',
  };
}

const BRAND = '#7367f0';
const SUCCESS = '#28c76f';
const DANGER = '#ff4c51';
const WARNING = '#ff9f43';
const INFO = '#00bad1';

const PIE_COLORS = [BRAND, INFO, SUCCESS, WARNING, DANGER, '#a78bfa'];

/* ============================================================
 * ActivityAreaChart — sessions terminées par jour (30 derniers j)
 * data : [{ date: 'YYYY-MM-DD', count, avgScore }]
 * ============================================================ */
export function ActivityAreaChart({ data }) {
  const { grid, axis } = chartColors();

  if (!data || data.length === 0) {
    return (
      <p className="text-sm text-ink-500">Aucune session terminée sur 30 j.</p>
    );
  }

  return (
    <div className="h-72 -mx-2">
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 5, right: 12, bottom: 0, left: -10 }}>
          <defs>
            <linearGradient id="gradSessions" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={BRAND} stopOpacity={0.4} />
              <stop offset="95%" stopColor={BRAND} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={grid} strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fill: axis, fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v) => v.slice(5)}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fill: axis, fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            width={40}
          />
          <Tooltip content={<ChartTooltip />} />
          <Area
            type="monotone"
            dataKey="count"
            name="Sessions"
            stroke={BRAND}
            strokeWidth={2}
            fill="url(#gradSessions)"
            activeDot={{ r: 5, strokeWidth: 0, fill: BRAND }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ============================================================
 * CompletionBarChart — taux de complétion par cours (top 8)
 * rows : [{ title, domaine, completionRate, enrolled, completed }]
 * ============================================================ */
export function CompletionBarChart({ rows }) {
  const { grid, axis } = chartColors();

  const data = (rows || [])
    .filter((r) => r.completionRate != null)
    .sort((a, b) => b.completionRate - a.completionRate)
    .slice(0, 8)
    .map((r) => ({
      // Tronquer le label pour l'affichage axe Y
      name:
        r.title?.length > 24 ? `${r.title.slice(0, 22)}…` : r.title || '?',
      rate: r.completionRate,
      enrolled: r.enrolled,
      completed: r.completed,
      domaine: r.domaine,
    }));

  if (data.length === 0) {
    return <p className="text-sm text-ink-500">Aucun taux disponible.</p>;
  }

  return (
    <div style={{ height: Math.max(220, data.length * 36 + 40) }}>
      <ResponsiveContainer>
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 5, right: 16, bottom: 0, left: 8 }}
        >
          <CartesianGrid stroke={grid} strokeDasharray="3 3" horizontal={false} />
          <XAxis
            type="number"
            domain={[0, 100]}
            tick={{ fill: axis, fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            unit="%"
          />
          <YAxis
            type="category"
            dataKey="name"
            width={150}
            tick={{ fill: axis, fontSize: 11 }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip content={<ChartTooltip unit="%" />} />
          <Bar dataKey="rate" name="Complétion" radius={[0, 4, 4, 0]}>
            {data.map((d, i) => (
              <Cell
                key={i}
                fill={
                  d.rate >= 70 ? SUCCESS : d.rate >= 40 ? WARNING : DANGER
                }
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ============================================================
 * DomainePieChart — répartition cours par domaine
 * byDomaine : { hydraulique: 4, electrique: 3, ... }
 * ============================================================ */
export function DomainePieChart({ byDomaine }) {
  const data = Object.entries(byDomaine || {}).map(([k, v]) => ({
    name: k,
    value: v,
  }));

  if (data.length === 0) {
    return <p className="text-sm text-ink-500">Aucun cours publié.</p>;
  }

  return (
    <div className="h-64">
      <ResponsiveContainer>
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={50}
            outerRadius={85}
            paddingAngle={3}
            stroke="none"
          >
            {data.map((_, i) => (
              <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip content={<ChartTooltip />} />
          <Legend
            verticalAlign="bottom"
            iconType="circle"
            wrapperStyle={{ fontSize: 12, color: chartColors().axis }}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ============================================================
 * Sparkline — mini ligne pour stat cards (sans axes ni grid)
 * data : [{ date, value }] ou liste de nombres
 * ============================================================ */
export function Sparkline({
  data,
  color = BRAND,
  height = 36,
  filled = true,
  hint,
}) {
  if (!data || data.length === 0) {
    return (
      <div
        className="w-full text-[10px] text-ink-400 italic flex items-center"
        style={{ height }}
      >
        {hint || 'Pas encore de données'}
      </div>
    );
  }

  const series = data.map((d, i) =>
    typeof d === 'number'
      ? { i, v: d }
      : { i, v: d.value, date: d.date },
  );
  const id = `spark-${Math.random().toString(36).slice(2, 8)}`;

  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer>
        {filled ? (
          <AreaChart data={series} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={color} stopOpacity={0.45} />
                <stop offset="95%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <Area
              type="monotone"
              dataKey="v"
              stroke={color}
              strokeWidth={2}
              fill={`url(#${id})`}
              isAnimationActive={false}
              dot={false}
              activeDot={{ r: 3, strokeWidth: 0, fill: color }}
            />
            <Tooltip
              content={<SparkTooltip />}
              cursor={{ stroke: color, strokeOpacity: 0.3 }}
            />
          </AreaChart>
        ) : (
          <LineChart data={series} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
            <Line
              type="monotone"
              dataKey="v"
              stroke={color}
              strokeWidth={2}
              isAnimationActive={false}
              dot={false}
              activeDot={{ r: 3, strokeWidth: 0, fill: color }}
            />
            <Tooltip
              content={<SparkTooltip />}
              cursor={{ stroke: color, strokeOpacity: 0.3 }}
            />
          </LineChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}

function SparkTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const p = payload[0];
  return (
    <div className="card !shadow-card-hover px-2 py-1 text-[11px]">
      {p.payload?.date && (
        <span className="text-ink-500 mr-2">{p.payload.date.slice(5)}</span>
      )}
      <span className="font-semibold text-ink-800 tabular-nums">{p.value}</span>
    </div>
  );
}

/* ============================================================
 * DomainRadarChart — maîtrise par domaine (6 axes 0-100)
 * data : [{ domaine, correctRate, answered, correct }]
 * ============================================================ */
const DOMAINE_LABEL = {
  hydraulique: 'Hydraulique',
  electrique: 'Électrique',
  pneumatique: 'Pneumatique',
  mecanique: 'Mécanique',
  automatisme: 'Automatisme',
  securite: 'Sécurité',
};

export function DomainRadarChart({ domains }) {
  const { grid, axis } = chartColors();

  if (!domains || domains.length === 0) {
    return (
      <p className="text-sm text-ink-500">
        Pas encore de données par domaine.
      </p>
    );
  }

  const data = domains.map((d) => ({
    domaine: DOMAINE_LABEL[d.domaine] || d.domaine,
    rate: d.correctRate,
    answered: d.answered,
    correct: d.correct,
  }));

  return (
    <div className="h-80">
      <ResponsiveContainer>
        <RadarChart data={data} cx="50%" cy="50%" outerRadius="78%">
          <PolarGrid stroke={grid} />
          <PolarAngleAxis
            dataKey="domaine"
            tick={{ fill: axis, fontSize: 11 }}
          />
          <PolarRadiusAxis
            angle={90}
            domain={[0, 100]}
            tick={{ fill: axis, fontSize: 10 }}
            stroke={grid}
            tickCount={5}
          />
          <Radar
            name="Bonnes réponses"
            dataKey="rate"
            stroke={BRAND}
            strokeWidth={2}
            fill={BRAND}
            fillOpacity={0.25}
          />
          <Tooltip content={<RadarTooltip />} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}

function RadarTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="card !shadow-card-hover px-3 py-2 text-xs">
      <p className="font-semibold text-ink-800 mb-1">{p.domaine}</p>
      <p className="text-ink-600">
        Taux de réussite :{' '}
        <span className="font-semibold text-brand-600 tabular-nums">
          {p.rate}%
        </span>
      </p>
      <p className="text-ink-500 text-[11px]">
        {p.correct}/{p.answered} bonnes réponses
      </p>
    </div>
  );
}

/* ============================================================
 * Tooltip custom pour matcher la palette
 * ============================================================ */
function ChartTooltip({ active, payload, label, unit = '' }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="card !shadow-card-hover px-3 py-2 text-xs">
      {label && (
        <p className="font-semibold text-ink-800 mb-1">{label}</p>
      )}
      {payload.map((p, i) => (
        <div key={i} className="flex items-center gap-2">
          <span
            className="w-2 h-2 rounded-full"
            style={{ background: p.color || p.payload?.fill }}
          />
          <span className="text-ink-600">{p.name}</span>
          <span className="font-semibold text-ink-800 ml-auto tabular-nums">
            {p.value}
            {unit}
          </span>
        </div>
      ))}
    </div>
  );
}

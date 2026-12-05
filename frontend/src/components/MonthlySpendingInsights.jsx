import React, { useEffect, useState } from 'react';
import { getToken } from '../services/auth';
import { getMonthlyInsights, getSpendingForecast } from '../services/insights';
import './MonthlySpendingInsights.css';

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const months = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });

function monthLabel(month) {
  return months.format(new Date(`${month}-01T00:00:00Z`));
}

function Comparison({ stats }) {
  if (stats.previousTotal === undefined) {
    return <p>No previous-month data available for comparison.</p>;
  }
  const direction = stats.change.startsWith('-') ? 'less' : 'more';
  const amount = stats.change.replace(/^-/, '');
  return (
    <p>
      {Number(stats.change) === 0 ? 'Unchanged from the month before'
        : `${dollars.format(amount)} ${direction} than the month before`}
      {stats.changePercent !== undefined && ` (${stats.changePercent}%)`}.
      {' '}Month before: {dollars.format(stats.previousTotal)}.
      {stats.changePercent === undefined && ' Percentage change is unavailable because the previous total is $0.00.'}
    </p>
  );
}

function SpendingReport({ id, title, loadReport, children }) {
  const [state, setState] = useState({ loading: true, data: null, error: null });
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    let busy = false;
    async function load() {
      if (busy) return;
      busy = true;
      const token = getToken();
      setState({ loading: true, data: null, error: null });
      try {
        const data = await loadReport();
        if (!active) return;
        if (getToken() === token) setState({ loading: false, data, error: null });
        else setReload(value => value + 1);
      } catch (error) {
        if (active) setState({ loading: false, data: null, error });
      } finally {
        busy = false;
      }
    }
    // Recheck the report after returning from an expense screen or another tab.
    function refresh() {
      if (!busy) setReload(value => value + 1);
    }
    function sessionChanged(event) {
      if (event.key === 'token' || event.key === null) setReload(value => value + 1);
    }
    load();
    window.addEventListener('focus', refresh);
    window.addEventListener('storage', sessionChanged);
    return () => {
      active = false;
      window.removeEventListener('focus', refresh);
      window.removeEventListener('storage', sessionChanged);
    };
  }, [loadReport, reload]);

  const { loading, data, error } = state;
  const needsLogin = error?.status === 401;
  return (
    <section className="home-insight-card monthly-insights" aria-labelledby={id} aria-busy={loading}>
      <div className="monthly-insights-heading">
        <h2 id={id}>{title}</h2>
        {!needsLogin && <button type="button" disabled={loading} onClick={() => setReload(value => value + 1)}>Refresh</button>}
      </div>
      <div aria-live="polite">
        {loading && <p role="status">Loading…</p>}
        {error && <p role="status">{error.message}</p>}
        {needsLogin && <a href="/login">Log in</a>}
        {data && children(data)}
      </div>
    </section>
  );
}

export default function MonthlySpendingInsights() {
  return (
    <SpendingReport id="monthly-insights-title" title="Monthly Spending Insights" loadReport={getMonthlyInsights}>
      {({ month, stats, available, summary, message }) => <>
        <p className="monthly-insights-period">Last month · {monthLabel(month)} · Your individual shares</p>
        {stats && <>
          <p className="monthly-insights-total">{dollars.format(stats.total)}</p>
          <Comparison stats={stats} />
          <h3>Top categories</h3>
          <ul className="monthly-insights-categories">
            {stats.categories.slice(0, 3).map(category => (
              <li key={category.name}>
                <span>{category.name}</span>
                <span>{dollars.format(category.total)} · {category.percent}%</span>
              </li>
            ))}
          </ul>
        </>}
        {available ? <p className="monthly-insights-summary">{summary}</p> : <p role="status">{message}</p>}
      </>}
    </SpendingReport>
  );
}

export function SpendingForecast() {
  return (
    <SpendingReport id="spending-forecast-title" title="Spending Forecast" loadReport={getSpendingForecast}>
      {({ month, spentToDate, available, estimatedTotal, historicalMonths, remainingDays, message }) => <>
        <p className="monthly-insights-period">This month · {monthLabel(month)} · Your individual shares</p>
        {available && <>
          <p>Estimated month-end spending</p>
          <p className="monthly-insights-total">{dollars.format(estimatedTotal)}</p>
        </>}
        <p>Spent so far: <strong>{dollars.format(spentToDate)}</strong></p>
        {available && remainingDays > 0 && (
          <p className="monthly-insights-period">Based on spending after this date in {historicalMonths} prior months.</p>
        )}
        {available && remainingDays === 0 && <p className="monthly-insights-period">Today is the last day of the month.</p>}
        {!available && <p role="status">{message}</p>}
      </>}
    </SpendingReport>
  );
}

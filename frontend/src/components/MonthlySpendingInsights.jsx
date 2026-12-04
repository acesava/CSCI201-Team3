import React, { useEffect, useState } from 'react';
import { getToken } from '../services/auth';
import { getMonthlyInsights } from '../services/insights';
import './MonthlySpendingInsights.css';

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

function monthLabel(month) {
  return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${month}-01T00:00:00Z`));
}

function Comparison({ stats }) {
  if (stats.previousTotal === undefined) {
    return <p>No previous-month data available for comparison.</p>;
  }
  const direction = stats.change.startsWith('-') ? 'less' : 'more';
  const amount = stats.change.replace(/^-/, '');
  return (
    <p>
      {Number(stats.change) === 0 ? 'Unchanged from last month'
        : `${dollars.format(amount)} ${direction} than last month`}
      {stats.changePercent !== undefined && ` (${stats.changePercent}%)`}.
      {' '}Previous month: {dollars.format(stats.previousTotal)}.
      {stats.changePercent === undefined && ' Percentage change is unavailable because the previous total is $0.00.'}
    </p>
  );
}

export default function MonthlySpendingInsights() {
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
        const data = await getMonthlyInsights();
        if (active && getToken() === token) setState({ loading: false, data, error: null });
      } catch (error) {
        if (active) setState({ loading: false, data: null, error });
      } finally {
        busy = false;
      }
    }
    // Returning from an expense screen or another tab must recheck the stored summary.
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
  }, [reload]);

  const { loading, data, error } = state;
  const stats = data?.stats;
  const needsLogin = error?.status === 401;
  return (
    <section className="home-insight-card monthly-insights" aria-labelledby="monthly-insights-title" aria-busy={loading}>
      <div className="monthly-insights-heading">
        <h2 id="monthly-insights-title">Monthly Spending Insights</h2>
        {!needsLogin && <button type="button" disabled={loading} onClick={() => setReload(value => value + 1)}>Refresh</button>}
      </div>
      <div aria-live="polite">
        {loading && <p role="status">Loading your monthly insights…</p>}
        {error && <p role="status">{needsLogin ? 'Log in to view your monthly spending insights.' : error.message}</p>}
        {needsLogin && <a href="/login">Log in</a>}
        {data && <>
          <p className="monthly-insights-period">{monthLabel(data.month)} · Your individual shares · USD</p>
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
          {data.available ? <p className="monthly-insights-summary">{data.summary}</p>
            : <p role="status">{data.message}</p>}
          <p className="monthly-insights-period">Insights use expenses saved to your account. Demo expenses stored in this browser are excluded.</p>
        </>}
      </div>
    </section>
  );
}

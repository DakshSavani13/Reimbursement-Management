import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import { HiOutlineDocumentText, HiOutlineClock, HiOutlineCheckCircle, HiOutlineXCircle, HiOutlineCurrencyDollar } from 'react-icons/hi';

export default function Dashboard() {
  const { user, company } = useAuth();
  const [stats, setStats] = useState(null);
  const [recentExpenses, setRecentExpenses] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [statsRes, expensesRes] = await Promise.all([
        api.get('/expenses/stats/summary'),
        api.get('/expenses?limit=5')
      ]);
      setStats(statsRes.data);
      setRecentExpenses(expensesRes.data.expenses);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="loading-screen" style={{ minHeight: '50vh' }}><div className="loading-spinner" /></div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Welcome, {user?.name} 👋</h1>
          <p className="page-subtitle">{company?.name} • {company?.currency} ({company?.country})</p>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon purple"><HiOutlineDocumentText /></div>
          <div className="stat-content">
            <div className="stat-value">{stats?.draft || 0}</div>
            <div className="stat-label">Drafts</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon amber"><HiOutlineClock /></div>
          <div className="stat-content">
            <div className="stat-value">{(stats?.submitted || 0) + (stats?.inReview || 0)}</div>
            <div className="stat-label">Pending Approval</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon green"><HiOutlineCheckCircle /></div>
          <div className="stat-content">
            <div className="stat-value">{stats?.approved || 0}</div>
            <div className="stat-label">Approved</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon rose"><HiOutlineXCircle /></div>
          <div className="stat-content">
            <div className="stat-value">{stats?.rejected || 0}</div>
            <div className="stat-label">Rejected</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon cyan"><HiOutlineCurrencyDollar /></div>
          <div className="stat-content">
            <div className="stat-value">{company?.currencySymbol}{stats?.totalApprovedAmount?.toLocaleString() || 0}</div>
            <div className="stat-label">Total Approved</div>
          </div>
        </div>
      </div>

      <div className="card">
        <h2 style={{ fontSize: '18px', fontWeight: '700', marginBottom: '20px' }}>Recent Expenses</h2>
        {recentExpenses.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">📄</div>
            <div className="empty-state-title">No expenses yet</div>
            <div className="empty-state-text">Submit your first expense claim to get started.</div>
          </div>
        ) : (
          <div className="table-container" style={{ border: 'none' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Category</th>
                  <th>Amount</th>
                  <th>Date</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentExpenses.map(exp => (
                  <tr key={exp._id}>
                    <td style={{ fontWeight: 600 }}>{exp.title}</td>
                    <td style={{ textTransform: 'capitalize' }}>{exp.category}</td>
                    <td>
                      <div className="currency-display">
                        <span className="currency-original">{exp.currency} {exp.amount.toLocaleString()}</span>
                        {exp.convertedAmount && exp.currency !== company?.currency && (
                          <span className="currency-converted">≈ {company?.currencySymbol}{exp.convertedAmount.toLocaleString()}</span>
                        )}
                      </div>
                    </td>
                    <td>{new Date(exp.date).toLocaleDateString()}</td>
                    <td><span className={`badge badge-${exp.status}`}>{exp.status.replace('_', ' ')}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

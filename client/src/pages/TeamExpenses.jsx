import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import toast from 'react-hot-toast';

export default function TeamExpenses() {
  const { company } = useAuth();
  const navigate = useNavigate();
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => { loadExpenses(); }, [filter]);

  const loadExpenses = async () => {
    try {
      const params = filter !== 'all' ? `?status=${filter}` : '';
      const { data } = await api.get(`/expenses/all${params}`);
      setExpenses(data.expenses);
    } catch { toast.error('Failed to load team expenses'); }
    finally { setLoading(false); }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Team Expenses</h1>
          <p className="page-subtitle">View all expenses from your team members</p>
        </div>
        <span className="badge badge-admin" style={{ fontSize: '14px', padding: '8px 16px' }}>
          {expenses.length} expenses
        </span>
      </div>

      {/* Filter Tabs */}
      <div className="tabs">
        {['all', 'draft', 'submitted', 'in_review', 'approved', 'rejected'].map(f => (
          <button key={f} className={`tab ${filter === f ? 'active' : ''}`}
            onClick={() => setFilter(f)}>
            {f === 'all' ? 'All' : f === 'in_review' ? 'In Review' : f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="loading-screen" style={{ minHeight: '30vh' }}><div className="loading-spinner" /></div>
      ) : expenses.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-state-icon">👥</div>
            <div className="empty-state-title">No team expenses</div>
            <div className="empty-state-text">Your team members haven't submitted any expenses yet.</div>
          </div>
        </div>
      ) : (
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Title</th>
                <th>Category</th>
                <th>Amount</th>
                <th>Date</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {expenses.map(exp => (
                <tr key={exp._id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/expenses/${exp._id}`)}>
                  <td style={{ fontWeight: 600 }}>{exp.employeeId?.name || 'Unknown'}</td>
                  <td>{exp.title}</td>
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
  );
}

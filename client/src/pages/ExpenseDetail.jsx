import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import toast from 'react-hot-toast';
import { HiOutlineArrowLeft, HiOutlineCheckCircle, HiOutlineXCircle, HiOutlineClock, HiOutlineShieldCheck } from 'react-icons/hi';

export default function ExpenseDetail() {
  const { id } = useParams();
  const { user, company } = useAuth();
  const navigate = useNavigate();
  const [expense, setExpense] = useState(null);
  const [loading, setLoading] = useState(true);
  const [overrideModal, setOverrideModal] = useState(false);
  const [overrideComments, setOverrideComments] = useState('');

  const loadExpense = () => {
    api.get(`/expenses/${id}`).then(({ data }) => setExpense(data)).catch(() => navigate('/expenses')).finally(() => setLoading(false));
  };

  useEffect(() => { loadExpense(); }, [id]);

  const handleOverride = async (action) => {
    try {
      await api.post(`/approvals/${id}/override`, { action, comments: overrideComments });
      toast.success(`Expense ${action} (admin override)`);
      setOverrideModal(false);
      setOverrideComments('');
      loadExpense();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Override failed');
    }
  };

  if (loading) return <div className="loading-screen" style={{ minHeight: '50vh' }}><div className="loading-spinner" /></div>;
  if (!expense) return null;

  const canOverride = user?.role === 'admin' && ['submitted', 'in_review', 'rejected'].includes(expense.status);

  return (
    <div>
      <button className="btn btn-ghost" onClick={() => navigate(-1)} style={{ marginBottom: '20px' }}>
        <HiOutlineArrowLeft /> Back
      </button>

      <div className="page-header">
        <div>
          <h1 className="page-title">{expense.title}</h1>
          <p className="page-subtitle">
            Submitted by {expense.employeeId?.name} • {new Date(expense.date).toLocaleDateString()}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <span className={`badge badge-${expense.status}`} style={{ fontSize: '14px', padding: '8px 16px' }}>
            {expense.status.replace('_', ' ')}
          </span>
          {canOverride && (
            <button className="btn btn-secondary btn-sm" onClick={() => setOverrideModal(true)}>
              <HiOutlineShieldCheck /> Admin Override
            </button>
          )}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
        {/* Expense Details */}
        <div className="card">
          <h3 style={{ fontSize: '16px', fontWeight: '700', marginBottom: '20px' }}>Expense Details</h3>

          <div style={{ display: 'grid', gap: '16px' }}>
            <div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>Amount</div>
              <div className="currency-display">
                <span className="currency-original" style={{ fontSize: '24px' }}>
                  {expense.currency} {expense.amount.toLocaleString()}
                </span>
                {expense.convertedAmount && expense.currency !== company?.currency && (
                  <span className="currency-converted" style={{ fontSize: '14px' }}>
                    ≈ {company?.currencySymbol}{expense.convertedAmount.toLocaleString()} {company?.currency}
                  </span>
                )}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>Category</div>
                <div style={{ textTransform: 'capitalize', fontWeight: 600 }}>{expense.category}</div>
              </div>
              <div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>Date</div>
                <div style={{ fontWeight: 600 }}>{new Date(expense.date).toLocaleDateString()}</div>
              </div>
            </div>

            {expense.merchantName && (
              <div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>Merchant</div>
                <div style={{ fontWeight: 600 }}>{expense.merchantName}</div>
              </div>
            )}

            {expense.description && (
              <div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>Description</div>
                <div style={{ color: 'var(--text-secondary)', lineHeight: 1.6 }}>{expense.description}</div>
              </div>
            )}
          </div>
        </div>

        {/* Approval Timeline */}
        <div className="card">
          <h3 style={{ fontSize: '16px', fontWeight: '700', marginBottom: '20px' }}>Approval History</h3>

          {expense.approvalLog && expense.approvalLog.length > 0 ? (
            <div className="approval-timeline">
              {expense.approvalLog.map((log, i) => (
                <div className="timeline-item" key={i}>
                  <div className={`timeline-dot ${log.action}`}>
                    {log.action === 'approved' ? <HiOutlineCheckCircle /> :
                     log.action === 'rejected' ? <HiOutlineXCircle /> :
                     <HiOutlineClock />}
                  </div>
                  <div className="timeline-content">
                    <div className="timeline-name">{log.approverName || 'Approver'}</div>
                    <div className="timeline-role">Step {log.sequence + 1} • {log.approverRole || 'Approver'}</div>
                    <div className={`badge badge-${log.action}`} style={{ marginTop: '4px' }}>
                      {log.action}
                    </div>
                    {log.comments && <div className="timeline-comment">"{log.comments}"</div>}
                    {log.actionDate && (
                      <div className="timeline-date">{new Date(log.actionDate).toLocaleString()}</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state" style={{ padding: '40px 20px' }}>
              <div className="empty-state-icon">📋</div>
              <div className="empty-state-title">No approval history</div>
              <div className="empty-state-text">
                {expense.status === 'draft' ? 'Submit this expense to start the approval workflow.' : 'No approvals yet.'}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Expense Lines */}
      {expense.expenseLines && expense.expenseLines.length > 0 && (
        <div className="card" style={{ marginTop: '24px' }}>
          <h3 style={{ fontSize: '16px', fontWeight: '700', marginBottom: '20px' }}>Expense Lines</h3>
          <div className="table-container" style={{ border: 'none' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Description</th>
                  <th>Category</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {expense.expenseLines.map((line, i) => (
                  <tr key={i}>
                    <td>{line.description}</td>
                    <td style={{ textTransform: 'capitalize' }}>{line.category}</td>
                    <td>{expense.currency} {line.amount.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Admin Override Modal */}
      {overrideModal && (
        <div className="modal-overlay" onClick={() => setOverrideModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Admin Override: {expense.title}</h2>
              <button className="modal-close" onClick={() => setOverrideModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <div className="alert" style={{ background: 'rgba(245, 158, 11, 0.1)', border: '1px solid rgba(245, 158, 11, 0.3)', color: 'var(--accent-amber)' }}>
                ⚠️ This will override the entire approval workflow and force the expense to approved/rejected state.
              </div>
              <div className="form-group">
                <label className="form-label">Override Reason</label>
                <textarea className="form-textarea" placeholder="Provide a reason for overriding..."
                  value={overrideComments} onChange={e => setOverrideComments(e.target.value)} />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-danger" onClick={() => handleOverride('rejected')}>
                <HiOutlineXCircle /> Force Reject
              </button>
              <button className="btn btn-success" onClick={() => handleOverride('approved')}>
                <HiOutlineCheckCircle /> Force Approve
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

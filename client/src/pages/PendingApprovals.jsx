import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import toast from 'react-hot-toast';
import { HiOutlineCheckCircle, HiOutlineXCircle } from 'react-icons/hi';

export default function PendingApprovals() {
  const { company } = useAuth();
  const navigate = useNavigate();
  const [pending, setPending] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionModal, setActionModal] = useState(null);
  const [comments, setComments] = useState('');

  useEffect(() => { loadPending(); }, []);

  const loadPending = async () => {
    try {
      const { data } = await api.get('/approvals/pending');
      setPending(data);
    } catch { toast.error('Failed to load approvals'); }
    finally { setLoading(false); }
  };

  const handleAction = async (action) => {
    try {
      await api.post(`/approvals/${actionModal._id}`, { action, comments });
      toast.success(`Expense ${action}!`);
      setActionModal(null);
      setComments('');
      loadPending();
    } catch (err) { toast.error(err.response?.data?.message || 'Action failed'); }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Pending Approvals</h1>
          <p className="page-subtitle">Review and act on expense claims waiting for your approval</p>
        </div>
        <span className="badge badge-submitted" style={{ fontSize: '14px', padding: '8px 16px' }}>
          {pending.length} pending
        </span>
      </div>

      {loading ? (
        <div className="loading-screen" style={{ minHeight: '30vh' }}><div className="loading-spinner" /></div>
      ) : pending.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-state-icon">✅</div>
            <div className="empty-state-title">All caught up!</div>
            <div className="empty-state-text">No expenses pending your approval.</div>
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '16px' }}>
          {pending.map(exp => (
            <div className="card" key={exp._id} style={{ cursor: 'pointer' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px', flexWrap: 'wrap' }}>
                <div onClick={() => navigate(`/expenses/${exp._id}`)} style={{ flex: 1 }}>
                  <h3 style={{ fontSize: '16px', fontWeight: '700', marginBottom: '4px' }}>{exp.title}</h3>
                  <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                    By {exp.employeeId?.name} • {new Date(exp.date).toLocaleDateString()} • {exp.category}
                  </p>
                  <div className="currency-display" style={{ marginTop: '8px' }}>
                    <span className="currency-original" style={{ fontSize: '20px' }}>
                      {exp.currency} {exp.amount.toLocaleString()}
                    </span>
                    {exp.convertedAmount && exp.currency !== company?.currency && (
                      <span className="currency-converted">
                        ≈ {company?.currencySymbol}{exp.convertedAmount.toLocaleString()} {company?.currency}
                      </span>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '10px' }}>
                  <button className="btn btn-success btn-sm" onClick={(e) => { e.stopPropagation(); setActionModal(exp); }}>
                    <HiOutlineCheckCircle /> Approve
                  </button>
                  <button className="btn btn-danger btn-sm" onClick={(e) => { e.stopPropagation(); setActionModal(exp); }}>
                    <HiOutlineXCircle /> Reject
                  </button>
                </div>
              </div>

              {exp.description && (
                <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '12px', borderTop: '1px solid var(--border-color)', paddingTop: '12px' }}>
                  {exp.description}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Action Modal */}
      {actionModal && (
        <div className="modal-overlay" onClick={() => setActionModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Approve / Reject: {actionModal.title}</h2>
              <button className="modal-close" onClick={() => setActionModal(null)}>×</button>
            </div>
            <div className="modal-body">
              <div style={{ marginBottom: '16px' }}>
                <div className="currency-display">
                  <span className="currency-original" style={{ fontSize: '22px' }}>
                    {actionModal.currency} {actionModal.amount.toLocaleString()}
                  </span>
                  {actionModal.convertedAmount && actionModal.currency !== company?.currency && (
                    <span className="currency-converted">
                      ≈ {company?.currencySymbol}{actionModal.convertedAmount.toLocaleString()} {company?.currency}
                    </span>
                  )}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Comments (optional)</label>
                <textarea className="form-textarea" placeholder="Add your review comments..."
                  value={comments} onChange={e => setComments(e.target.value)} />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-danger" onClick={() => handleAction('rejected')}>
                <HiOutlineXCircle /> Reject
              </button>
              <button className="btn btn-success" onClick={() => handleAction('approved')}>
                <HiOutlineCheckCircle /> Approve
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

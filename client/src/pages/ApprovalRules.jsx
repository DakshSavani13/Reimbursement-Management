import { useState, useEffect } from 'react';
import api from '../utils/api';
import toast from 'react-hot-toast';
import { HiOutlinePlus, HiOutlineX } from 'react-icons/hi';

export default function ApprovalRules() {
  const [rules, setRules] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  const [form, setForm] = useState({
    name: '', isManagerApprover: true, ruleType: 'sequential',
    minApprovalPercent: 100, steps: [], autoApproverIds: [],
    minAmount: '', maxAmount: ''
  });
  const [newStep, setNewStep] = useState({ approverId: '', role: '' });

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    try {
      const [rulesRes, usersRes] = await Promise.all([
        api.get('/approvals/rules'),
        api.get('/users')
      ]);
      setRules(rulesRes.data);
      setUsers(usersRes.data.filter(u => u.role !== 'employee'));
    } catch { toast.error('Failed to load data'); }
    finally { setLoading(false); }
  };

  const addStep = () => {
    if (!newStep.approverId) return toast.error('Select an approver');
    const user = users.find(u => u._id === newStep.approverId);
    setForm(prev => ({
      ...prev,
      steps: [...prev.steps, {
        approverId: newStep.approverId,
        approverName: user?.name || '',
        role: newStep.role || user?.role || '',
        sequence: prev.steps.length,
        isRequired: false
      }]
    }));
    setNewStep({ approverId: '', role: '' });
  };

  const removeStep = (index) => {
    setForm(prev => ({
      ...prev,
      steps: prev.steps.filter((_, i) => i !== index).map((s, i) => ({ ...s, sequence: i }))
    }));
  };

  const toggleAutoApprover = (userId) => {
    setForm(prev => ({
      ...prev,
      autoApproverIds: prev.autoApproverIds.includes(userId)
        ? prev.autoApproverIds.filter(id => id !== userId)
        : [...prev.autoApproverIds, userId]
    }));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/approvals/rules', form);
      toast.success('Approval rule created & activated');
      setShowModal(false);
      setForm({ name: '', isManagerApprover: true, ruleType: 'sequential', minApprovalPercent: 100, steps: [], autoApproverIds: [], minAmount: '', maxAmount: '' });
      loadData();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed to create rule'); }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Approval Rules</h1>
          <p className="page-subtitle">Configure multi-level approval workflows</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          <HiOutlinePlus /> New Rule
        </button>
      </div>

      {loading ? (
        <div className="loading-screen" style={{ minHeight: '30vh' }}><div className="loading-spinner" /></div>
      ) : rules.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-state-icon">⚙️</div>
            <div className="empty-state-title">No approval rules</div>
            <div className="empty-state-text">Create an approval rule to define how expenses are reviewed.</div>
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '20px' }}>
          {rules.map(rule => (
            <div className="card" key={rule._id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
                <div>
                  <h3 style={{ fontSize: '18px', fontWeight: '700' }}>{rule.name}</h3>
                  <div style={{ display: 'flex', gap: '8px', marginTop: '8px', flexWrap: 'wrap' }}>
                    <span className="badge badge-admin">{rule.ruleType}</span>
                    {rule.isActive && <span className="badge badge-approved">Active</span>}
                    {rule.isManagerApprover && <span className="badge badge-submitted">Manager First</span>}
                  </div>
                </div>
                {rule.ruleType !== 'sequential' && (
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Min Approval</div>
                    <div style={{ fontSize: '24px', fontWeight: '800', color: 'var(--accent-primary)' }}>
                      {rule.minApprovalPercent}%
                    </div>
                  </div>
                )}
              </div>

              {rule.steps && rule.steps.length > 0 && (
                <div className="rule-steps-list">
                  {rule.steps.map((step, i) => (
                    <div className="rule-step-item" key={i}>
                      <div className="rule-step-number">{i + 1}</div>
                      <div className="rule-step-info">
                        <div className="rule-step-name">{step.approverId?.name || step.approverName || 'Unknown'}</div>
                        <div className="rule-step-role">{step.role || step.approverId?.role || ''}</div>
                      </div>
                      {step.isRequired && <span className="badge badge-submitted">Required</span>}
                    </div>
                  ))}
                </div>
              )}

              {rule.autoApproverIds && rule.autoApproverIds.length > 0 && (
                <div style={{ marginTop: '12px' }}>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '6px' }}>Auto-Approvers (instant approval if they approve):</div>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {rule.autoApproverIds.map(a => (
                      <span className="badge badge-manager" key={a._id}>{a.name}</span>
                    ))}
                  </div>
                </div>
              )}

              {/* Threshold Display */}
              {(rule.minAmount > 0 || (rule.maxAmount && rule.maxAmount < 999999999)) && (
                <div style={{ marginTop: '12px', padding: '10px 14px', background: 'rgba(6, 182, 212, 0.08)', borderRadius: 'var(--radius-sm)', border: '1px solid rgba(6, 182, 212, 0.2)' }}>
                  <span style={{ fontSize: '12px', color: 'var(--accent-cyan)', fontWeight: 600 }}>💰 Amount Threshold: </span>
                  <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                    {rule.minAmount > 0 ? `Min ${Number(rule.minAmount).toLocaleString()}` : 'No min'}
                    {' — '}
                    {rule.maxAmount < 999999999 ? `Max ${Number(rule.maxAmount).toLocaleString()}` : 'No max'}
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Create Rule Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" style={{ maxWidth: '640px' }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Create Approval Rule</h2>
              <button className="modal-close" onClick={() => setShowModal(false)}><HiOutlineX /></button>
            </div>
            <form onSubmit={handleCreate}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Rule Name</label>
                  <input className="form-input" required placeholder="e.g., Standard Approval Flow"
                    value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
                </div>

                <div className="form-group">
                  <label className="checkbox-wrapper">
                    <input type="checkbox" className="checkbox" checked={form.isManagerApprover}
                      onChange={e => setForm({ ...form, isManagerApprover: e.target.checked })} />
                    <span className="checkbox-label">Manager must approve first (IS MANAGER APPROVER)</span>
                  </label>
                </div>

                <div className="form-group">
                  <label className="form-label">Rule Type</label>
                  <select className="form-select" value={form.ruleType}
                    onChange={e => setForm({ ...form, ruleType: e.target.value })}>
                    <option value="sequential">Sequential — Each step in order</option>
                    <option value="percentage">Percentage — Min % of approvers</option>
                    <option value="hybrid">Hybrid — Sequential + Percentage + Auto</option>
                  </select>
                </div>

                {form.ruleType !== 'sequential' && (
                  <div className="form-group">
                    <label className="form-label">Minimum Approval Percentage (%)</label>
                    <input className="form-input" type="number" min="1" max="100"
                      value={form.minApprovalPercent}
                      onChange={e => setForm({ ...form, minApprovalPercent: parseInt(e.target.value) })} />
                  </div>
                )}

                {/* Amount Threshold */}
                <div className="form-group">
                  <label className="form-label">Amount Threshold (defines when this rule applies)</label>
                  <div className="form-row">
                    <div>
                      <input className="form-input" type="number" step="0.01" placeholder="Min amount (0 = any)"
                        value={form.minAmount} onChange={e => setForm({ ...form, minAmount: e.target.value })} />
                    </div>
                    <div>
                      <input className="form-input" type="number" step="0.01" placeholder="Max amount (empty = unlimited)"
                        value={form.maxAmount} onChange={e => setForm({ ...form, maxAmount: e.target.value })} />
                    </div>
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '6px' }}>
                    e.g., Min 0 &amp; Max 10000 = applies for expenses up to 10,000. Create multiple rules for different thresholds.
                  </div>
                </div>

                {/* Approval Steps */}
                <div className="form-group">
                  <label className="form-label">Approval Steps</label>
                  {form.steps.length > 0 && (
                    <div className="rule-steps-list">
                      {form.steps.map((step, i) => (
                        <div className="rule-step-item" key={i}>
                          <div className="rule-step-number">{i + 1}</div>
                          <div className="rule-step-info">
                            <div className="rule-step-name">{step.approverName}</div>
                            <div className="rule-step-role">{step.role}</div>
                          </div>
                          <button type="button" className="btn btn-ghost btn-icon"
                            style={{ color: 'var(--accent-rose)' }}
                            onClick={() => removeStep(i)}><HiOutlineX /></button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                    <select className="form-select" value={newStep.approverId}
                      onChange={e => setNewStep({ ...newStep, approverId: e.target.value })}>
                      <option value="">Select approver...</option>
                      {users.map(u => <option key={u._id} value={u._id}>{u.name} ({u.role})</option>)}
                    </select>
                    <input className="form-input" placeholder="Role label (e.g., Finance)"
                      style={{ maxWidth: '180px' }}
                      value={newStep.role} onChange={e => setNewStep({ ...newStep, role: e.target.value })} />
                    <button type="button" className="btn btn-secondary" onClick={addStep}>
                      <HiOutlinePlus />
                    </button>
                  </div>
                </div>

                {/* Auto-Approvers (for percentage/hybrid) */}
                {form.ruleType !== 'sequential' && (
                  <div className="form-group">
                    <label className="form-label">Auto-Approvers (if this person approves → instant approval)</label>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '8px' }}>
                      {users.map(u => (
                        <label className="checkbox-wrapper" key={u._id}>
                          <input type="checkbox" className="checkbox"
                            checked={form.autoApproverIds.includes(u._id)}
                            onChange={() => toggleAutoApprover(u._id)} />
                          <span className="checkbox-label">{u.name} ({u.role})</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Create & Activate</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

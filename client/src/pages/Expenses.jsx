import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import toast from 'react-hot-toast';
import { HiOutlinePlus, HiOutlineCamera, HiOutlineX } from 'react-icons/hi';

const CATEGORIES = ['travel', 'meals', 'supplies', 'accommodation', 'transportation', 'entertainment', 'utilities', 'other'];

export default function Expenses() {
  const { company } = useAuth();
  const navigate = useNavigate();
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showOCR, setShowOCR] = useState(false);
  const [ocrProcessing, setOcrProcessing] = useState(false);
  const [filter, setFilter] = useState('all');
  const fileRef = useRef(null);

  const [form, setForm] = useState({
    title: '', amount: '', currency: company?.currency || 'USD',
    category: 'other', description: '', date: new Date().toISOString().split('T')[0], merchantName: ''
  });

  useEffect(() => { loadExpenses(); }, [filter]);

  const loadExpenses = async () => {
    try {
      const params = filter !== 'all' ? `?status=${filter}` : '';
      const { data } = await api.get(`/expenses${params}`);
      setExpenses(data.expenses);
    } catch { toast.error('Failed to load expenses'); }
    finally { setLoading(false); }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/expenses', { ...form, amount: parseFloat(form.amount) });
      toast.success('Expense created as draft');
      setShowModal(false);
      setForm({ title: '', amount: '', currency: company?.currency || 'USD', category: 'other', description: '', date: new Date().toISOString().split('T')[0], merchantName: '' });
      loadExpenses();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed to create'); }
  };

  const handleSubmit = async (id) => {
    try {
      await api.put(`/expenses/${id}/submit`);
      toast.success('Expense submitted for approval');
      loadExpenses();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed to submit'); }
  };

  const handleOCRUpload = async (file) => {
    setOcrProcessing(true);
    try {
      const formData = new FormData();
      formData.append('receipt', file);
      const { data } = await api.post('/expenses/ocr', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const ocrData = data.data;
      setForm(prev => ({
        ...prev,
        title: ocrData.description || prev.title,
        amount: ocrData.totalAmount?.toString() || prev.amount,
        currency: ocrData.currency || prev.currency,
        merchantName: ocrData.merchantName || prev.merchantName,
        description: ocrData.rawText?.substring(0, 200) || prev.description,
        date: ocrData.date || prev.date
      }));
      setShowOCR(false);
      setShowModal(true);
      toast.success('Receipt data extracted!');
    } catch { toast.error('OCR processing failed'); }
    finally { setOcrProcessing(false); }
  };

  const handleFileDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer?.files?.[0] || e.target?.files?.[0];
    if (file) handleOCRUpload(file);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Expenses</h1>
          <p className="page-subtitle">Create, track, and submit your expense claims</p>
        </div>
        <div style={{ display: 'flex', gap: '12px' }}>
          <button className="btn btn-secondary" onClick={() => setShowOCR(true)}>
            <HiOutlineCamera /> Scan Receipt
          </button>
          <button className="btn btn-primary" onClick={() => setShowModal(true)}>
            <HiOutlinePlus /> New Expense
          </button>
        </div>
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

      {/* Expenses List */}
      {loading ? (
        <div className="loading-screen" style={{ minHeight: '30vh' }}><div className="loading-spinner" /></div>
      ) : expenses.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-state-icon">💸</div>
            <div className="empty-state-title">No expenses found</div>
            <div className="empty-state-text">Create a new expense or scan a receipt to get started.</div>
          </div>
        </div>
      ) : (
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Category</th>
                <th>Amount</th>
                <th>Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {expenses.map(exp => (
                <tr key={exp._id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/expenses/${exp._id}`)}>
                  <td style={{ fontWeight: 600 }}>{exp.title}</td>
                  <td><span style={{ textTransform: 'capitalize' }}>{exp.category}</span></td>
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
                  <td onClick={e => e.stopPropagation()}>
                    {exp.status === 'draft' && (
                      <button className="btn btn-success btn-sm" onClick={() => handleSubmit(exp._id)}>Submit</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* New Expense Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">New Expense</h2>
              <button className="modal-close" onClick={() => setShowModal(false)}><HiOutlineX /></button>
            </div>
            <form onSubmit={handleCreate}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Title</label>
                  <input className="form-input" required placeholder="e.g., Client dinner, Taxi fare"
                    value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Amount</label>
                    <input className="form-input" type="number" step="0.01" required placeholder="0.00"
                      value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Currency</label>
                    <input className="form-input" required placeholder="USD, EUR, INR..."
                      value={form.currency} onChange={e => setForm({ ...form, currency: e.target.value.toUpperCase() })} />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Category</label>
                    <select className="form-select" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>
                      {CATEGORIES.map(c => <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Date</label>
                    <input className="form-input" type="date" required
                      value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Merchant / Vendor</label>
                  <input className="form-input" placeholder="Restaurant, airline, etc."
                    value={form.merchantName} onChange={e => setForm({ ...form, merchantName: e.target.value })} />
                </div>

                <div className="form-group">
                  <label className="form-label">Description</label>
                  <textarea className="form-textarea" placeholder="Brief description of the expense"
                    value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Create Draft</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* OCR Modal */}
      {showOCR && (
        <div className="modal-overlay" onClick={() => !ocrProcessing && setShowOCR(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Scan Receipt (OCR)</h2>
              <button className="modal-close" onClick={() => !ocrProcessing && setShowOCR(false)}><HiOutlineX /></button>
            </div>
            <div className="modal-body">
              {ocrProcessing ? (
                <div className="ocr-processing">
                  <div className="ocr-spinner" />
                  <p style={{ color: 'var(--text-secondary)' }}>Processing receipt... This may take a moment.</p>
                </div>
              ) : (
                <div className="ocr-dropzone"
                  onDragOver={e => e.preventDefault()}
                  onDrop={handleFileDrop}
                  onClick={() => fileRef.current?.click()}>
                  <div className="ocr-dropzone-icon">📷</div>
                  <div className="ocr-dropzone-text">Drop receipt image here or click to upload</div>
                  <div className="ocr-dropzone-hint">Supports JPG, PNG, WebP — max 10MB</div>
                  <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }}
                    onChange={e => e.target.files[0] && handleOCRUpload(e.target.files[0])} />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

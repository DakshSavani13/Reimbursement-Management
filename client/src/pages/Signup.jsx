import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import toast from 'react-hot-toast';

export default function Signup() {
  const [form, setForm] = useState({ name: '', email: '', password: '', companyName: '', country: '', currency: '', currencySymbol: '' });
  const [countries, setCountries] = useState([]);
  const [loading, setLoading] = useState(false);
  const { signup } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/currency/countries').then(({ data }) => setCountries(data)).catch(() => {});
  }, []);

  const handleCountryChange = (e) => {
    const country = countries.find(c => c.name === e.target.value);
    setForm(prev => ({
      ...prev,
      country: e.target.value,
      currency: country?.currencyCode || '',
      currencySymbol: country?.currencySymbol || ''
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await signup(form);
      toast.success('Company & admin account created!');
      navigate('/');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Signup failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-bg-gradient" />
      <div className="auth-card">
        <h1 className="auth-title">Create Account</h1>
        <p className="auth-subtitle">Setup your company & admin account</p>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Admin Name</label>
            <input className="form-input" type="text" placeholder="Your full name" required
              value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
          </div>

          <div className="form-group">
            <label className="form-label">Email</label>
            <input className="form-input" type="email" placeholder="admin@company.com" required
              value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
          </div>

          <div className="form-group">
            <label className="form-label">Password</label>
            <input className="form-input" type="password" placeholder="Min 6 characters" required minLength={6}
              value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
          </div>

          <div className="form-group">
            <label className="form-label">Company Name</label>
            <input className="form-input" type="text" placeholder="Your company name" required
              value={form.companyName} onChange={e => setForm({ ...form, companyName: e.target.value })} />
          </div>

          <div className="form-group">
            <label className="form-label">Country</label>
            <select className="form-select" required value={form.country} onChange={handleCountryChange}>
              <option value="">Select country...</option>
              {countries.map(c => (
                <option key={c.name} value={c.name}>
                  {c.name} ({c.currencyCode} {c.currencySymbol})
                </option>
              ))}
            </select>
          </div>

          {form.currency && (
            <div className="alert alert-success" style={{ marginBottom: '20px' }}>
              ✅ Company currency set to: <strong>{form.currency} ({form.currencySymbol})</strong>
            </div>
          )}

          <button className="btn btn-primary btn-full" type="submit" disabled={loading}>
            {loading ? 'Creating...' : 'Create Company & Admin'}
          </button>
        </form>

        <p style={{ textAlign: 'center', marginTop: '24px', fontSize: '14px', color: 'var(--text-secondary)' }}>
          Already have an account? <Link to="/login" className="link">Login</Link>
        </p>
      </div>
    </div>
  );
}

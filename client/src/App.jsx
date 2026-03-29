import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Dashboard from './pages/Dashboard';
import UserManagement from './pages/UserManagement';
import Expenses from './pages/Expenses';
import ApprovalRules from './pages/ApprovalRules';
import PendingApprovals from './pages/PendingApprovals';
import TeamExpenses from './pages/TeamExpenses';
import ExpenseDetail from './pages/ExpenseDetail';
import Sidebar from './components/Sidebar';

function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="loading-spinner" />
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="*" element={<Navigate to="/login" />} />
      </Routes>
    );
  }

  return (
    <div className="app-layout">
      <div className="animated-bg">
        <div className="animated-bg-orb" />
        <div className="animated-bg-orb" />
        <div className="animated-bg-orb" />
      </div>
      <Sidebar />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/expenses" element={<Expenses />} />
          <Route path="/expenses/:id" element={<ExpenseDetail />} />
          {(user.role === 'admin' || user.role === 'manager') && (
            <>
              <Route path="/approvals" element={<PendingApprovals />} />
              <Route path="/team-expenses" element={<TeamExpenses />} />
            </>
          )}
          {user.role === 'admin' && (
            <>
              <Route path="/users" element={<UserManagement />} />
              <Route path="/approval-rules" element={<ApprovalRules />} />
            </>
          )}
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
    </div>
  );
}

export default App;

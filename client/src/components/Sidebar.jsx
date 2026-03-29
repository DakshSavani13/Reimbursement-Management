import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  HiOutlineHome, HiOutlineDocumentText, HiOutlineUsers, 
  HiOutlineClipboardCheck, HiOutlineCog, HiOutlineLogout, HiOutlineUserGroup 
} from 'react-icons/hi';

export default function Sidebar() {
  const { user, company, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const initials = user?.name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || '?';

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="sidebar-logo">
          <div className="sidebar-logo-icon">💰</div>
          <span className="sidebar-logo-text">ReimburseFlow</span>
        </div>
      </div>

      <nav className="sidebar-nav">
        <span className="sidebar-section-title">Main</span>
        <NavLink to="/" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} end>
          <HiOutlineHome className="nav-link-icon" />
          Dashboard
        </NavLink>

        <NavLink to="/expenses" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <HiOutlineDocumentText className="nav-link-icon" />
          My Expenses
        </NavLink>

        {(user?.role === 'admin' || user?.role === 'manager') && (
          <>
            <span className="sidebar-section-title">Approvals</span>
            <NavLink to="/approvals" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <HiOutlineClipboardCheck className="nav-link-icon" />
              Pending Approvals
            </NavLink>
            <NavLink to="/team-expenses" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <HiOutlineUserGroup className="nav-link-icon" />
              Team Expenses
            </NavLink>
          </>
        )}

        {user?.role === 'admin' && (
          <>
            <span className="sidebar-section-title">Administration</span>
            <NavLink to="/users" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <HiOutlineUsers className="nav-link-icon" />
              User Management
            </NavLink>
            <NavLink to="/approval-rules" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <HiOutlineCog className="nav-link-icon" />
              Approval Rules
            </NavLink>
          </>
        )}
      </nav>

      <div className="sidebar-footer">
        <div className="user-info">
          <div className="user-avatar">{initials}</div>
          <div className="user-details">
            <div className="user-name">{user?.name}</div>
            <div className="user-role">{user?.role} • {company?.currency}</div>
          </div>
        </div>
        <button className="nav-link" onClick={handleLogout} style={{ marginTop: '8px' }}>
          <HiOutlineLogout className="nav-link-icon" />
          Logout
        </button>
      </div>
    </aside>
  );
}

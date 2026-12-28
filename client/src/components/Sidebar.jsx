import { Code2, FolderKanban, History, KeyRound, LogOut, Sparkles, X, Zap } from 'lucide-react';

export function Sidebar({ page, setPage, user, mobileNav, setMobileNav, onSignOut }) {
  const go = (next) => { setPage(next); setMobileNav(false); };
  return <aside className={`sidebar ${mobileNav ? 'show' : ''}`}>
    <div className="brand"><div className="brand-mark"><Code2 size={20} /></div><span>codepilot<span className="brand-ai">.ai</span></span><button className="mobile-close icon-btn" aria-label="Close navigation" onClick={() => setMobileNav(false)}><X size={18} /></button></div>
    <div className="workspace-label">WORKSPACE</div>
    <button className={`nav-item ${page === 'review' ? 'active' : ''}`} aria-current={page === 'review' ? 'page' : undefined} onClick={() => go('review')}><Sparkles size={17} /> Code review <span className="nav-dot" /></button>
    <button className={`nav-item ${page === 'projects' ? 'active' : ''}`} aria-current={page === 'projects' ? 'page' : undefined} onClick={() => go('projects')}><FolderKanban size={17} /> Projects</button>
    <button className={`nav-item ${page === 'history' ? 'active' : ''}`} aria-current={page === 'history' ? 'page' : undefined} onClick={() => go('history')}><History size={17} /> Review history</button>
    <button className={`nav-item ${page === 'profile' ? 'active' : ''}`} aria-current={page === 'profile' ? 'page' : undefined} onClick={() => go('profile')}><KeyRound size={17} /> Profile settings</button>
    <div className="sidebar-bottom"><div className="plan-card"><div className="plan-icon"><Zap size={16} /></div><div><b>AI Code Review</b><small>Powered by Gemini</small></div></div>
      <div className="user-card"><div className="avatar">{(user.email || 'U')[0].toUpperCase()}</div><div className="user-info"><b>{user.user_metadata?.full_name || 'Developer'}</b><small>{user.email}</small></div><button className="icon-btn" title="Sign out" onClick={onSignOut}><LogOut size={16} /></button></div></div>
  </aside>;
}

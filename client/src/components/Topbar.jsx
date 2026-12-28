import { Menu } from 'lucide-react';

const TITLES = { review: 'Code review', projects: 'Projects', history: 'Review history', profile: 'Profile settings' };

export function Topbar({ page, onOpenMobileNav, user }) {
  return <header className="topbar">
    <div className="top-left"><button className="icon-btn mobile-menu" aria-label="Open navigation" onClick={onOpenMobileNav}><Menu size={19} /></button>
      <span className="breadcrumb">Workspace <span>/</span> {TITLES[page] || 'Code review'}</span></div>
    <div className="top-right"><span className="status-pill"><span /> All systems operational</span>
      <div className="top-avatar">{(user.email || 'U')[0].toUpperCase()}</div></div>
  </header>;
}

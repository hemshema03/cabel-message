import type { ReactNode } from 'react';

type IconName = 'messages' | 'message' | 'bell' | 'receipt' | 'users' | 'refresh' | 'trash' | 'check' | 'cancel' | 'alert' | 'arrowLeft' | 'calendar' | 'send' | 'download' | 'search' | 'reset' | 'chevronDown' | 'chevronLeft' | 'chevronRight' | 'info';
const paths: Record<IconName, ReactNode> = {
  messages: <><path d="M21 15a3 3 0 0 1-3 3h-2l-4 3v-3"/><path d="M3 4h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H8l-5 4V6a2 2 0 0 1 2-2Z"/></>,
  message: <path d="M4 4h16v13H8l-4 3V4Z"/>, bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></>,
  receipt: <><path d="M5 3v18l3-1.5 4 1.5 4-1.5 3 1.5V3l-3 1.5L12 3 8 4.5 5 3Z"/><path d="M9 9h6M9 13h6M9 17h4"/></>,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M16 3.2a4 4 0 0 1 0 7.6M20 21v-2a4 4 0 0 0-3-3.87"/><circle cx="10" cy="7" r="4"/></>,
  refresh: <><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.5 9A7 7 0 0 1 17.3 7L20 12M4 12l2.7 5A7 7 0 0 0 18.5 15"/></>,
  trash: <><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></>,
  check: <><circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/></>, cancel: <><circle cx="12" cy="12" r="9"/><path d="m9 9 6 6m0-6-6 6"/></>,
  alert: <><circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 4h.01"/></>, arrowLeft: <path d="m15 5-7 7 7 7M8 12h13"/>,
  calendar: <><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4m8-4v4M4 10h16M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01"/></>,
  send: <><path d="m22 2-8 20-4-8-8-4Z"/><path d="M22 2 10 14"/></>, download: <><path d="M12 3v12m-4-4 4 4 4-4M4 17v3h16v-3"/></>,
  search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></>, reset: <><path d="M3 5v5h5"/><path d="M4 10a8 8 0 1 1 2 7"/></>,
  chevronDown: <path d="m6 9 6 6 6-6"/>, chevronLeft: <path d="m15 18-6-6 6-6"/>, chevronRight: <path d="m9 18 6-6-6-6"/>,
  info: <><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></>,
};
export function HistoryIcon({name, className = ''}: {name: IconName; className?: string}) {
 return <svg aria-hidden="true" className={`history-icon ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}
export function StatusBadge({status}: {status: string}) {
 const normalized = status.toUpperCase();
 const cancelled = ['CANCELLED', 'CANCELED'].includes(normalized);
 const warning = ['NEEDS_REVIEW', 'FAILED', 'UNKNOWN', 'ERROR'].includes(normalized);
 const sent = ['SENT', 'DELIVERED', 'READ', 'ACCEPTED'].includes(normalized);
 const color = normalized==='PENDING'?'history-badge-pending':normalized==='SENT'||normalized==='ACCEPTED'?'history-badge-sent':normalized==='DELIVERED'?'history-badge-delivered':normalized==='READ'?'history-badge-read':warning?'history-badge-failed':cancelled?'history-badge-outline':'';
 const label = normalized === 'NEEDS_REVIEW' ? 'Needs review' : status.replaceAll('_', ' ').toLowerCase();
 return <span className={`history-badge ${color}`}><HistoryIcon name={cancelled ? 'cancel' : warning ? 'alert' : sent || normalized === 'COMPLETED' ? 'check' : 'refresh'}/><span>{label}</span></span>;
}
export function CampaignIcon({title}: {title: string}) {
 const value = title.toLowerCase();
 const kind = value.includes('receipt') ? 'receipt' : value.includes('reminder') || value.includes('balance') ? 'bell' : 'message';
 return <span className={`history-campaign-icon ${kind !== 'message' ? 'history-campaign-icon-pink' : ''}`}><HistoryIcon name={kind}/></span>;
}


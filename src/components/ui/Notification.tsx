import React, { useEffect, useState } from 'react';
import { useGameStore } from '../../store/gameStore';

const ACCENT = '#ff6b35';
const TEXT_PRIMARY = '#f1f5f9';
const GLASS_BG = 'rgba(15, 18, 30, 0.95)';

export const Notification: React.FC = () => {
  const notification = useGameStore(s => s.notification);
  const setNotification = useGameStore(s => s.setNotification);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (notification) {
      setVisible(true);
      const timer = setTimeout(() => {
        setVisible(false);
        setTimeout(() => setNotification(null), 350);
      }, 2500);
      return () => clearTimeout(timer);
    }
  }, [notification, setNotification]);

  if (!notification) return null;

  return (
    <div
      className="notification"
      style={{
        position: 'fixed',
        top: 20,
        right: 20,
        maxWidth: 380,
        padding: '14px 20px',
        background: GLASS_BG,
        border: `1px solid ${ACCENT}`,
        borderRadius: 12,
        color: TEXT_PRIMARY,
        fontSize: 14,
        fontWeight: 600,
        lineHeight: 1.5,
        zIndex: 200,
        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(255, 107, 53, 0.2)',
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateX(0)' : 'translateX(20px)',
        transition: 'opacity 0.3s ease, transform 0.3s ease',
        fontFamily: "'Noto Sans SC', sans-serif",
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        wordBreak: 'break-word',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
        <span style={{ fontSize: 18, flexShrink: 0, marginTop: 1 }}>📢</span>
        <span style={{ flex: 1 }}>{notification}</span>
      </div>
    </div>
  );
};
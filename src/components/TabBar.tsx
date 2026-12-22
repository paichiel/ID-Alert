import { Home, Wallet, Bell, User } from 'lucide-react';
import { triggerHaptic } from '../lib/haptics';

export type TabKey = 'home' | 'my-ids' | 'notifications' | 'profile';

interface TabBarProps {
  activeTab: TabKey;
  onSelect: (tab: TabKey) => void;
  unreadCount?: number;
}

const TABS: { key: TabKey; label: string; icon: typeof Home }[] = [
  { key: 'home', label: 'Home', icon: Home },
  { key: 'my-ids', label: 'My IDs', icon: Wallet },
  { key: 'notifications', label: 'Notifications', icon: Bell },
  { key: 'profile', label: 'Profile', icon: User },
];

/**
 * 4-tab iOS bottom tab bar: Home, My IDs, Notifications, Profile.
 * Solid background + thin hairline top divider (no blur or glass effects).
 */
export function TabBar({ activeTab, onSelect, unreadCount = 0 }: TabBarProps) {
  return (
    <nav
      className="bottom-tabbar"
      aria-label="Main navigation"
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 30,
        height: 'calc(var(--tabbar-height) + env(safe-area-inset-bottom, 0px))',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        backgroundColor: 'var(--color-bg)',
        borderTop: '1px solid var(--color-divider)',
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
      }}
    >
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const isActive = tab.key === activeTab;
        const color = isActive ? 'var(--color-blue)' : 'var(--color-text-secondary)';
        const showBadge = tab.key === 'notifications' && unreadCount > 0;
        const badgeText = unreadCount > 9 ? '9+' : String(unreadCount);

        return (
          <button
            key={tab.key}
            type="button"
            aria-current={isActive ? 'page' : undefined}
            aria-label={
              showBadge
                ? `${tab.label}, ${unreadCount} unread`
                : tab.label
            }
            onClick={() => {
              if (!isActive) triggerHaptic(6);
              onSelect(tab.key);
            }}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 4,
              color,
              height: 'var(--tabbar-height)',
              padding: '0 4px',
            }}
          >
            <div style={{ position: 'relative', display: 'flex' }}>
              <Icon size={22} strokeWidth={1.5} color={color} />
              {showBadge && (
                <span
                  aria-hidden="true"
                  className="tabular-nums"
                  style={{
                    position: 'absolute',
                    top: -5,
                    right: -9,
                    minWidth: 16,
                    height: 16,
                    padding: '0 4px',
                    borderRadius: 'var(--radius-pill)',
                    backgroundColor: 'var(--color-status-expired)',
                    color: '#FFFFFF',
                    fontSize: '10px',
                    fontWeight: 'var(--weight-strong)',
                    lineHeight: '16px',
                    textAlign: 'center',
                    border: '1.5px solid var(--color-bg)',
                  }}
                >
                  {badgeText}
                </span>
              )}
            </div>
            <span
              style={{
                fontSize: '11px',
                fontWeight: isActive ? 'var(--weight-strong)' : 'var(--weight-regular)',
                lineHeight: 1.1,
                color,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                maxWidth: '100%',
              }}
            >
              {tab.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}

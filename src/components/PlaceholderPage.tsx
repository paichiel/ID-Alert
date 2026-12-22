import { ChevronLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { triggerHaptic } from '../lib/haptics';
import { CollapsingHeader } from './CollapsingHeader';

interface PlaceholderPageProps {
  title: string;
  showBack?: boolean;
  backTo?: string;
}

/**
 * Minimal route placeholder for pages that have not been requested yet.
 */
export function PlaceholderPage({
  title,
  showBack = false,
  backTo,
}: PlaceholderPageProps) {
  const navigate = useNavigate();

  const handleBack = () => {
    triggerHaptic(6);
    if (backTo) {
      navigate(backTo);
    } else {
      navigate(-1);
    }
  };

  return (
    <div className="screen-scroll">
      <CollapsingHeader
        title={title}
        scrollTop={0}
        leftAction={
          showBack ? (
            <button
              type="button"
              onClick={handleBack}
              aria-label="Go back"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 2,
                color: 'var(--color-blue)',
                fontSize: 'var(--text-body)',
                fontWeight: 'var(--weight-regular)',
                marginLeft: -6,
              }}
            >
              <ChevronLeft size={22} strokeWidth={1.5} />
              <span>Back</span>
            </button>
          ) : undefined
        }
      />
      <div
        className="screen-body"
        style={{
          paddingTop: 'var(--space-32)',
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-8)',
        }}
      >
        <p className="text-body">{title} isn’t built yet.</p>
        <p className="text-caption">
          Send the prompt for this page when you are ready.
        </p>
      </div>
    </div>
  );
}

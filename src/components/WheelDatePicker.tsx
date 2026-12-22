import { useEffect, useMemo, useRef } from 'react';
import { parseIsoDate, toIsoDate } from '../lib/dates';
import { triggerHaptic } from '../lib/haptics';

interface WheelDatePickerProps {
  value: string; // ISO YYYY-MM-DD
  onChange: (iso: string) => void;
  minYear?: number;
  maxYear?: number;
}

const ITEM_HEIGHT = 40;
const VISIBLE_ROWS = 5;
const WHEEL_HEIGHT = ITEM_HEIGHT * VISIBLE_ROWS;
const PADDING = ITEM_HEIGHT * 2;

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function daysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

interface WheelColumnProps<T extends string | number> {
  items: T[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  label: string;
  align?: 'left' | 'center' | 'right';
}

function WheelColumn<T extends string | number>({
  items,
  selectedIndex,
  onSelect,
  label,
  align = 'center',
}: WheelColumnProps<T>) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const timeoutRef = useRef<number | null>(null);
  const lastIndexRef = useRef(selectedIndex);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const targetTop = selectedIndex * ITEM_HEIGHT;
    if (Math.abs(el.scrollTop - targetTop) > 2) {
      el.scrollTop = targetTop;
    }
    lastIndexRef.current = selectedIndex;
  }, [selectedIndex, items.length]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current);

    timeoutRef.current = window.setTimeout(() => {
      const idx = Math.round(el.scrollTop / ITEM_HEIGHT);
      const clamped = Math.max(0, Math.min(items.length - 1, idx));
      if (clamped !== lastIndexRef.current) {
        lastIndexRef.current = clamped;
        triggerHaptic(4);
        onSelect(clamped);
      }
    }, 60);
  };

  return (
    <div
      ref={scrollRef}
      onScroll={handleScroll}
      role="listbox"
      aria-label={label}
      className="wheel-column"
      style={{
        height: WHEEL_HEIGHT,
        overflowY: 'scroll',
        scrollSnapType: 'y mandatory',
        paddingTop: PADDING,
        paddingBottom: PADDING,
        position: 'relative',
        zIndex: 2,
      }}
    >
      {items.map((item, idx) => {
        const distance = Math.abs(idx - selectedIndex);
        const isSelected = distance === 0;
        const opacity = isSelected ? 1 : distance === 1 ? 0.5 : 0.24;

        return (
          <button
            key={String(item)}
            type="button"
            role="option"
            aria-selected={isSelected}
            onClick={() => {
              const el = scrollRef.current;
              if (el) {
                el.scrollTo({ top: idx * ITEM_HEIGHT, behavior: 'smooth' });
              }
              lastIndexRef.current = idx;
              triggerHaptic(4);
              onSelect(idx);
            }}
            className="tabular-nums"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent:
                align === 'left'
                  ? 'flex-start'
                  : align === 'right'
                  ? 'flex-end'
                  : 'center',
              width: '100%',
              height: ITEM_HEIGHT,
              scrollSnapAlign: 'center',
              padding: '0 8px',
              fontSize: 'var(--text-body)',
              fontWeight: isSelected ? 'var(--weight-strong)' : 'var(--weight-regular)',
              color: 'var(--color-text)',
              opacity,
              transition: 'opacity 140ms ease',
            }}
          >
            {item}
          </button>
        );
      })}
    </div>
  );
}

/**
 * iPhone-style scroll-snap drum wheel date picker (Day / Month / Year).
 */
export function WheelDatePicker({
  value,
  onChange,
  minYear = 2024,
  maxYear = 2036,
}: WheelDatePickerProps) {
  const parsed = useMemo(() => parseIsoDate(value), [value]);
  const currentYear = parsed.getFullYear();
  const currentMonth = parsed.getMonth();
  const currentDay = parsed.getDate();

  const years = useMemo(() => {
    const list: number[] = [];
    for (let y = minYear; y <= maxYear; y++) list.push(y);
    return list;
  }, [minYear, maxYear]);

  const days = useMemo(() => {
    const max = daysInMonth(currentYear, currentMonth);
    return Array.from({ length: max }, (_, i) => i + 1);
  }, [currentYear, currentMonth]);

  const updateDate = (year: number, month: number, day: number) => {
    const maxDay = daysInMonth(year, month);
    const safeDay = Math.min(day, maxDay);
    onChange(toIsoDate(new Date(year, month, safeDay)));
  };

  return (
    <div
      style={{
        position: 'relative',
        display: 'grid',
        gridTemplateColumns: '64px 1fr 84px',
        alignItems: 'center',
        height: WHEEL_HEIGHT,
        backgroundColor: 'var(--color-bg)',
        userSelect: 'none',
      }}
    >
      {/* Center selection highlight band */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: '50%',
          height: ITEM_HEIGHT,
          transform: 'translateY(-50%)',
          borderRadius: 10,
          backgroundColor: 'var(--color-bg-secondary)',
          zIndex: 1,
          pointerEvents: 'none',
        }}
      />

      <WheelColumn
        label="Day"
        items={days}
        selectedIndex={Math.max(0, days.indexOf(currentDay))}
        onSelect={(idx) => updateDate(currentYear, currentMonth, days[idx])}
        align="center"
      />

      <WheelColumn
        label="Month"
        items={MONTHS}
        selectedIndex={currentMonth}
        onSelect={(idx) => updateDate(currentYear, idx, currentDay)}
        align="center"
      />

      <WheelColumn
        label="Year"
        items={years}
        selectedIndex={Math.max(0, years.indexOf(currentYear))}
        onSelect={(idx) => updateDate(years[idx], currentMonth, currentDay)}
        align="center"
      />
    </div>
  );
}

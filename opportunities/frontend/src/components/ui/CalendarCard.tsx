import { useState } from 'react';
import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react';

const DAY_LABELS  = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTH_NAMES = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];

function toDateKey(y: number, m: number, d: number) {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export default function CalendarCard() {
  const today = new Date();
  const [viewYear,  setViewYear]  = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedKey, setSelectedKey] = useState<string | null>(
    toDateKey(today.getFullYear(), today.getMonth(), today.getDate())
  );

  const firstDay    = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const todayKey = toDateKey(today.getFullYear(), today.getMonth(), today.getDate());

  const prevMonth = () => viewMonth === 0 ? (setViewYear(y => y - 1), setViewMonth(11)) : setViewMonth(m => m - 1);
  const nextMonth = () => viewMonth === 11 ? (setViewYear(y => y + 1), setViewMonth(0)) : setViewMonth(m => m + 1);

  const selectedDate = selectedKey ? new Date(selectedKey + 'T00:00:00') : null;

  return (
    <div className="bg-white border border-[#e0e0e0] rounded-lg overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <CalendarDays size={15} className="text-gray-500" />
          <p className="text-[14px] font-bold text-gray-900">Calendar</p>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={prevMonth} className="p-1.5 rounded hover:bg-gray-100 text-gray-500 transition-colors"><ChevronLeft size={15} /></button>
          <span className="text-[13px] font-semibold text-gray-700 w-32 text-center">{MONTH_NAMES[viewMonth]} {viewYear}</span>
          <button onClick={nextMonth} className="p-1.5 rounded hover:bg-gray-100 text-gray-500 transition-colors"><ChevronRight size={15} /></button>
        </div>
      </div>

      <div className="p-4">
        {/* Day labels */}
        <div className="grid grid-cols-7 mb-2">
          {DAY_LABELS.map(d => (
            <div key={d} className="text-center text-[11.5px] font-semibold text-gray-400 py-1.5">{d}</div>
          ))}
        </div>

        {/* Day cells */}
        <div className="grid grid-cols-7 gap-y-1">
          {cells.map((day, idx) => {
            if (!day) return <div key={idx} />;
            const key        = toDateKey(viewYear, viewMonth, day);
            const isToday    = key === todayKey;
            const isSelected = key === selectedKey;

            return (
              <button
                key={key}
                onClick={() => setSelectedKey(isSelected ? null : key)}
                className={[
                  'flex flex-col items-center justify-center rounded-lg py-2 text-[13px] font-medium transition-colors',
                  isSelected ? 'bg-primary-600 text-white'
                    : isToday ? 'bg-primary-50 text-primary-700 font-bold'
                    : 'text-gray-700 hover:bg-gray-100',
                ].join(' ')}
              >
                {day}
              </button>
            );
          })}
        </div>
      </div>

      {selectedKey && selectedDate && (
        <div className="border-t border-gray-100 px-4 py-2.5 bg-gray-50">
          <p className="text-[11px] font-bold text-gray-500 uppercase tracking-widest">
            {selectedDate.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
          </p>
        </div>
      )}
    </div>
  );
}

import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { SearchInput } from '@/components/data/search-input';
import { todayLocal } from '@/lib/utils';

export interface DeliveryFiltersValue {
  date: string;
  slot: string;
  status: string;
  search: string;
  area?: string;
}

export interface AreaOption {
  id: string;
  name: string;
}

export function DeliveryFilters({
  filters,
  onChange,
  areas,
}: {
  filters: DeliveryFiltersValue;
  onChange: (next: DeliveryFiltersValue) => void;
  areas?: AreaOption[];
}) {
  const { date, slot, status, search, area } = filters;

  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
      <div className="flex gap-2 flex-1 sm:max-w-xl">
        <SearchInput
          value={search}
          onChange={(v) => onChange({ ...filters, search: v })}
          placeholder="Customer, phone, address…"
          className="flex-1"
        />
        {areas && areas.length > 0 && (
          <select
            value={area || ''}
            onChange={(e) => onChange({ ...filters, area: e.target.value })}
            className="h-9 rounded-md border border-input bg-background px-2.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring shrink-0 max-w-[140px]"
            aria-label="Filter by Area"
          >
            <option value="">All Areas</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        )}
        <Button
          variant="outline"
          size="sm"
          onClick={() => onChange({ ...filters, slot: slot === 'all' ? 'morning' : slot === 'morning' ? 'evening' : 'all' })}
          className="h-9 px-2.5 text-xs whitespace-nowrap shrink-0"
        >
          {slot === 'all' ? 'All sessions' : slot === 'morning' ? 'Morning' : 'Evening'}
        </Button>
      </div>

      <div className="flex gap-1 overflow-x-auto pb-1 sm:pb-0 scrollbar-hide sm:flex-wrap sm:justify-end">
        <Button
          variant={status === '' ? 'default' : 'outline'}
          size="sm"
          onClick={() => onChange({ ...filters, status: '' })}
          className="h-7 sm:h-8 px-2 sm:px-2.5 text-[10px] sm:text-xs whitespace-nowrap"
        >
          All status
        </Button>
        {['pending', 'delivered', 'partial', 'failed', 'skipped'].map((s) => (
          <Button
            key={s}
            variant={status === s ? 'default' : 'outline'}
            size="sm"
            onClick={() => onChange({ ...filters, status: s })}
            className="h-7 sm:h-8 px-2 sm:px-2.5 text-[10px] sm:text-xs whitespace-nowrap"
          >
            {s.charAt(0).toUpperCase() + s.slice(1)}
          </Button>
        ))}
      </div>
    </div>
  );
}

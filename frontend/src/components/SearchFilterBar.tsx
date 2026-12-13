import { FormEvent, useState } from 'react';
import { EventSearchParams } from '../types/api';

interface SearchFilterBarProps {
  onSearch: (params: EventSearchParams) => void;
  onReset: () => void;
  loading?: boolean;
}

const INITIAL_FILTERS: EventSearchParams = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

const CATEGORIES = ['Concert', 'Conference', 'Sports', 'Theatre', 'Workshop', 'Comedy'];

export default function SearchFilterBar({
  onSearch,
  onReset,
  loading = false,
}: SearchFilterBarProps) {
  const [filters, setFilters] = useState<EventSearchParams>(INITIAL_FILTERS);
  const [rangeError, setRangeError] = useState<string | null>(null);

  const updateField = (key: keyof EventSearchParams, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setRangeError(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();

    if (filters.startDate && filters.endDate && filters.startDate > filters.endDate) {
      setRangeError('Start date must be on or before end date.');
      return;
    }

    if (
      filters.minPrice !== '' &&
      filters.maxPrice !== '' &&
      Number(filters.minPrice) > Number(filters.maxPrice)
    ) {
      setRangeError('Minimum price must be less than or equal to maximum price.');
      return;
    }

    setRangeError(null);
    onSearch(filters);
  };

  const handleClear = () => {
    setFilters(INITIAL_FILTERS);
    setRangeError(null);
    onReset();
  };

  const inputClass =
    'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20';

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="search-name" className="block text-xs font-medium text-slate-700">
            Event name
          </label>
          <input
            id="search-name"
            type="text"
            placeholder="e.g. Rock, Tech Summit"
            value={filters.name}
            onChange={(e) => updateField('name', e.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="search-venue" className="block text-xs font-medium text-slate-700">
            Venue
          </label>
          <input
            id="search-venue"
            type="text"
            placeholder="e.g. Mumbai Arena"
            value={filters.venue}
            onChange={(e) => updateField('venue', e.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="search-category" className="block text-xs font-medium text-slate-700">
            Category
          </label>
          <select
            id="search-category"
            value={filters.category}
            onChange={(e) => updateField('category', e.target.value)}
            className={inputClass}
          >
            <option value="">All categories</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="search-min-price" className="block text-xs font-medium text-slate-700">
              Min price
            </label>
            <input
              id="search-min-price"
              type="number"
              min="0"
              step="0.01"
              placeholder="0"
              value={filters.minPrice}
              onChange={(e) => updateField('minPrice', e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="search-max-price" className="block text-xs font-medium text-slate-700">
              Max price
            </label>
            <input
              id="search-max-price"
              type="number"
              min="0"
              step="0.01"
              placeholder="5000"
              value={filters.maxPrice}
              onChange={(e) => updateField('maxPrice', e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label htmlFor="search-start-date" className="block text-xs font-medium text-slate-700">
            From date
          </label>
          <input
            id="search-start-date"
            type="date"
            value={filters.startDate}
            onChange={(e) => updateField('startDate', e.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="search-end-date" className="block text-xs font-medium text-slate-700">
            To date
          </label>
          <input
            id="search-end-date"
            type="date"
            value={filters.endDate}
            onChange={(e) => updateField('endDate', e.target.value)}
            className={inputClass}
          />
        </div>

        <div className="sm:col-span-2 flex items-end justify-end gap-2">
          <button
            type="button"
            onClick={handleClear}
            disabled={loading}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            Clear
          </button>
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
          >
            {loading ? 'Searching...' : 'Search'}
          </button>
        </div>
      </div>

      {rangeError && (
        <p role="alert" className="mt-3 text-sm font-medium text-rose-600">
          {rangeError}
        </p>
      )}
    </form>
  );
}

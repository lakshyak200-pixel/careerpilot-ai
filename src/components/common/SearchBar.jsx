import { Search, X } from 'lucide-react'

export default function SearchBar({
  value,
  onChange,
  placeholder = 'Search careers, skills, or topics...',
  onClear = null,
  className = '',
}) {
  return (
    <div className={`relative flex items-center ${className}`}>
      <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 pointer-events-none" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="earth-input w-full rounded-xl pl-10 pr-10 py-2.5 text-[15px] sm:text-base"
      />
      {value && (
        <button
          type="button"
          onClick={onClear || (() => onChange(''))}
          aria-label="Clear search"
          className="absolute right-3 p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  )
}

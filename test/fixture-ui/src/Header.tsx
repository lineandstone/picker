import { Search, X as Close } from 'lucide-react';
import { Bars3Icon } from '@heroicons/react/24/outline';

export function Header() {
  return (
    <header>
      <Bars3Icon className="h-5 w-5" />
      <Search size={16} />
      <button aria-label="close"><Close /></button>
    </header>
  );
}

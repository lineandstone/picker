import { Search } from 'lucide-react';
class X { #fade = 1; }
export default function App() {
  return (
    <div className="rounded-lg p-[10px] bg-[#e5e7eb] text-[#111827]" style={{ borderRadius: 6, padding: '10px 12px', color: '#6b7280' }}>
      <a href="#add">Add</a>
      <svg><path fill="#000" /></svg>
      <button className="rounded-xl px-2.5 bg-[#ef4444]">Go</button>
      <p>Our rounded corners</p>
    </div>
  );
}

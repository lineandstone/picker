// What an AI assistant wrote for a new screen, without looking at theme.css.
export default function NewOrder({ error, saved }) {
  return (
    <div style={{ background: '#fafaf9', color: '#1c1917' }}>
      <button className="btn-primary" style={{ background: '#0d9488' }}>Place order</button>
      <span className="badge-secondary" style={{ color: '#ea580c' }}>Limited</span>
      {error && <p className="text-error" style={{ color: '#ef4444' }}>Payment failed</p>}
      {saved && <p className="msg-success" style={{ color: '#16a34a' }}>Saved</p>}
      <p style={{ color: '#7c3aed' }}>Free delivery over $50</p>
      <small style={{ color: '#78716d' }}>Prices include tax</small>
    </div>
  );
}

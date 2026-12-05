// AI-written screen
export default function Queue() {
  return (
    <div style={{ background: '#0b0b0b', color: '#fafafa' }}>
      <button className="btn-play" style={{ background: '#84cc16' }}>Play all</button>
      <span className="chip-genre" style={{ color: '#22d3ee' }}>Indie</span>
      <p className="track-meta" style={{ color: '#a3a3a3' }}>12 songs</p>
      <p className="text-error" style={{ color: '#ef4444' }}>Offline</p>
    </div>
  );
}

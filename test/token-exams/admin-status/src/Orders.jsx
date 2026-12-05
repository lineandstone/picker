// AI-written screen: status badges reuse the palette correctly except two slips
export default function Orders() {
  return (
    <table>
      <tr><td className="badge-success" style={{ color: '#16a34a' }}>Paid</td></tr>
      <tr><td className="badge-warning" style={{ color: '#eab308' }}>Pending</td></tr>
      <tr><td className="badge-danger" style={{ color: '#dc2626' }}>Failed</td></tr>
      <tr><td className="badge-info" style={{ color: '#0891b2' }}>Shipped</td></tr>
      <tr><td className="link-primary" style={{ color: '#2564eb' }}>View order</td></tr>
    </table>
  );
}

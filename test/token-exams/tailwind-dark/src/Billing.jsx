// AI-written screen
export default function Billing() {
  return (
    <section className="bg-[#ffffff] dark:bg-[#0b1020] text-[#0f172a] dark:text-[#e2e8f0]">
      <button className="btn-primary bg-[#7c3aed] hover:bg-[#6d28d9]">Upgrade</button>
      <span className="tag-secondary text-[#db2777]">New</span>
      <p className="text-danger text-[#ef4444]">Card declined</p>
      <p className="text-success text-[#059669]">Paid</p>
      <div className="dark:bg-[#0c1121]">Summary</div>
    </section>
  );
}

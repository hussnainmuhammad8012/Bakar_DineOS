interface Item { name: string; qty: number; revenue: number; }

export default function TopItemsTable({ data }: { data: { items: Item[] } | null }) {
  const items = data?.items ?? [];
  return (
    <div className="card">
      <div className="card-header">
        <span className="font-semibold text-slate-100">Top 10 Items Today</span>
      </div>
      <div className="overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Item</th>
              <th className="text-right">Qty</th>
              <th className="text-right">Revenue (PKR)</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr><td colSpan={4} className="py-8 text-center text-slate-500">No data yet</td></tr>
            ) : (
              items.map((item, i) => (
                <tr key={item.name}>
                  <td className="text-slate-500">{i + 1}</td>
                  <td className="font-medium text-slate-200">{item.name}</td>
                  <td className="text-right tabular-nums">{item.qty}</td>
                  <td className="text-right tabular-nums">{item.revenue.toLocaleString()}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

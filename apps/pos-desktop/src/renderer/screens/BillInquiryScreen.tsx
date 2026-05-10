import React, { useState } from "react";
import { useUIStore } from "../stores/index.ts";
import { Button } from "@pos/ui-pos";
import { useToast } from "../hooks/useToast.ts";

export default function BillInquiryScreen() {
  const { setOverlay } = useUIStore();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<any[]>([]);

  const handleSearch = async () => {
    const billNum = Number(search);
    const res = await window.pos.invoke("pos:bills:search", {
      ...(billNum ? { bill_number: billNum } : {}),
    });
    setResults(res.orders);
  };

  const handleReprint = async (id: string) => {
    try {
      await window.pos.invoke("pos:bills:reprint", { order_id: id });
      toast("Receipt sent to printer", "success");
    } catch (err: any) {
      toast(`Reprint failed: ${err.message}`, "error");
    }
  };

  return (
    <div
      style={{
        padding: "32px",
        height: "100vh",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginBottom: "24px",
        }}
      >
        <h2>Bill Inquiry</h2>
        <Button variant="ghost" onClick={() => setOverlay("main_order")}>
          Back
        </Button>
      </div>

      <div style={{ display: "flex", gap: "16px", marginBottom: "24px" }}>
        <input
          type="text"
          className="modal-input"
          placeholder="Search by Bill #, Phone, etc."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ width: "400px", marginBottom: 0 }}
        />
        <Button variant="primary" onClick={handleSearch}>
          Search
        </Button>
      </div>

      <div
        style={{
          flex: 1,
          background: "var(--color-surface)",
          borderRadius: "var(--radius)",
          overflow: "hidden",
        }}
      >
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            textAlign: "left",
          }}
        >
          <thead>
            <tr
              style={{
                borderBottom: "1px solid var(--color-border)",
                background: "var(--color-surface-2)",
              }}
            >
              <th style={{ padding: "16px" }}>Bill #</th>
              <th style={{ padding: "16px" }}>Date</th>
              <th style={{ padding: "16px" }}>Type</th>
              <th style={{ padding: "16px" }}>Total</th>
              <th style={{ padding: "16px" }}>Status</th>
              <th style={{ padding: "16px" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {results.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  style={{
                    padding: "32px",
                    textAlign: "center",
                    color: "var(--color-text-muted)",
                  }}
                >
                  No results found.
                </td>
              </tr>
            )}
            {results.map((order) => (
              <tr
                key={order.id}
                style={{ borderBottom: "1px solid var(--color-border)" }}
              >
                <td style={{ padding: "16px" }}>{order.bill_number}</td>
                <td style={{ padding: "16px" }}>
                  {new Date(order.created_at).toLocaleString()}
                </td>
                <td style={{ padding: "16px" }}>{order.order_type}</td>
                <td style={{ padding: "16px" }}>PKR {order.total_pkr}</td>
                <td style={{ padding: "16px" }}>
                  <span
                    style={{
                      padding: "4px 8px",
                      borderRadius: "4px",
                      fontSize: "12px",
                      background:
                        order.status === "paid"
                          ? "rgba(34,197,94,0.1)"
                          : "rgba(239,68,68,0.1)",
                      color:
                        order.status === "paid"
                          ? "var(--color-success)"
                          : "var(--color-danger)",
                    }}
                  >
                    {order.status}
                  </span>
                </td>
                <td style={{ padding: "16px" }}>
                  <Button
                    variant="secondary"
                    onClick={() => handleReprint(order.id)}
                    style={{ height: "36px", fontSize: "12px" }}
                  >
                    REPRINT
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

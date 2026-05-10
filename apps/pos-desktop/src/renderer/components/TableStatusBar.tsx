/**
 * TableStatusBar — DESIGN_GUIDE §6.2
 * Compact stat cards: Available (green), Occupied (amber), Unpaid (red), Reserved (blue)
 */
import React from "react";

interface TableStatusBarProps {
  available?: number;
  occupied?: number;
  unpaid?: number;
  reserved?: number;
}

export default function TableStatusBar({
  available = 12,
  occupied = 5,
  unpaid = 2,
  reserved = 1,
}: TableStatusBarProps) {
  return (
    <div className="table-status-bar">
      <div className="status-card available">
        <span>Available</span>
        <span className="count">{available}</span>
      </div>
      <div className="status-card occupied">
        <span>Occupied</span>
        <span className="count">{occupied}</span>
      </div>
      <div className="status-card unpaid">
        <span>Unpaid</span>
        <span className="count">{unpaid}</span>
      </div>
      <div className="status-card reserved">
        <span>Reserved</span>
        <span className="count">{reserved}</span>
      </div>
    </div>
  );
}

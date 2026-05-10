export type TicketStatus = 'new' | 'in_kitchen' | 'ready' | 'served';

export interface TicketItem {
  id: string;
  name: string;
  qty: number;
  modifiers: string[];
  special_instructions: string | null;
  done?: boolean;
}

export interface KdsTicket {
  id: string;
  bill_number: number | null;
  order_type: 'dine_in' | 'takeaway' | 'delivery' | 'advance' | 'catering';
  table_name: string | null;
  waiter_name: string | null;
  status: TicketStatus;
  items: TicketItem[];
  created_at: string; // ISO
  remarks: string | null;
}

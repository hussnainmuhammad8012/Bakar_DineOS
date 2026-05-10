"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GenericESCPOSAdapter = void 0;
const BaseAdapter_ts_1 = require("./BaseAdapter.ts");
class GenericESCPOSAdapter extends BaseAdapter_ts_1.BaseAdapter {
    constructor(config) {
        // "node-thermal-printer" exports PrinterTypes.EPSON as standard ESC/POS
        super({ ...config, type: 'EPSON' });
    }
    async printReceipt(data) {
        const p = this.printer;
        p.alignCenter();
        p.bold(true);
        p.setTextSize(1, 1);
        p.println(data.restaurantName ?? 'Dine-OS');
        p.bold(false);
        p.setTextSize(0, 0);
        p.println(data.outletAddress ?? '');
        p.println(`Phone: ${data.outletPhone ?? ''}`);
        p.newLine();
        p.alignLeft();
        p.println(`Bill No : ${data.billNumber}`);
        p.println(`Date    : ${new Date(data.date).toLocaleString()}`);
        p.println(`Type    : ${data.orderType}`);
        p.println(`Table   : ${data.tableName ?? 'N/A'}`);
        p.println(`Cashier : ${data.cashierName ?? 'N/A'}`);
        p.drawLine();
        // Items
        p.tableCustom([
            { text: 'Item', align: 'LEFT', width: 0.5 },
            { text: 'Qty', align: 'CENTER', width: 0.15 },
            { text: 'Total', align: 'RIGHT', width: 0.35 }
        ]);
        p.drawLine();
        for (const item of data.items) {
            p.tableCustom([
                { text: item.name, align: 'LEFT', width: 0.5 },
                { text: item.qty.toString(), align: 'CENTER', width: 0.15 },
                { text: item.total.toFixed(2), align: 'RIGHT', width: 0.35 }
            ]);
            if (item.modifiers && item.modifiers.length > 0) {
                for (const mod of item.modifiers) {
                    p.println(`  + ${mod.name}`);
                }
            }
        }
        p.drawLine();
        p.alignRight();
        p.println(`Subtotal: ${data.subtotal.toFixed(2)}`);
        if (data.discount > 0)
            p.println(`Discount: -${data.discount.toFixed(2)}`);
        p.println(`GST: ${data.gst.toFixed(2)}`);
        p.bold(true);
        p.setTextSize(1, 1);
        p.println(`Total: ${data.total.toFixed(2)}`);
        p.bold(false);
        p.setTextSize(0, 0);
        p.newLine();
        p.alignCenter();
        p.println('Thank you for your visit!');
        if (data.fbrInvoiceNo) {
            p.newLine();
            p.println(`FBR Invoice: ${data.fbrInvoiceNo}`);
            // Assuming QR code path is passed if available
            if (data.qrCodePath) {
                await p.printImage(data.qrCodePath);
            }
        }
        p.cut();
        await this.execute();
    }
    async printKitchenTicket(data) {
        const p = this.printer;
        p.alignCenter();
        p.bold(true);
        p.setTextSize(1, 1);
        p.println(`KITCHEN TICKET`);
        p.setTextSize(0, 0);
        p.bold(false);
        p.newLine();
        p.alignLeft();
        p.println(`Order   : ${data.orderId}`);
        p.println(`Type    : ${data.orderType}`);
        p.println(`Table   : ${data.tableName ?? 'N/A'}`);
        p.println(`Time    : ${new Date(data.date).toLocaleTimeString()}`);
        p.drawLine();
        p.bold(true);
        for (const item of data.items) {
            p.println(`${item.qty}x ${item.name}`);
            if (item.modifiers && item.modifiers.length > 0) {
                p.bold(false);
                for (const mod of item.modifiers) {
                    p.println(`  - ${mod.name}`);
                }
                p.bold(true);
            }
            if (item.instructions) {
                p.bold(false);
                p.println(`  Note: ${item.instructions}`);
                p.bold(true);
            }
            p.newLine();
        }
        p.bold(false);
        p.cut();
        await this.execute();
    }
}
exports.GenericESCPOSAdapter = GenericESCPOSAdapter;

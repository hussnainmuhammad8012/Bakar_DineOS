"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createPrinter = createPrinter;
__exportStar(require("./adapters/BaseAdapter.ts"), exports);
__exportStar(require("./adapters/GenericESCPOSAdapter.ts"), exports);
const GenericESCPOSAdapter_ts_1 = require("./adapters/GenericESCPOSAdapter.ts");
// Factory method
function createPrinter(driver, connectionString) {
    // connectionString format: "tcp://192.168.1.100:9100" or "printer:PrinterName"
    if (driver === 'generic_escpos') {
        return new GenericESCPOSAdapter_ts_1.GenericESCPOSAdapter({ interface: connectionString });
    }
    // Default to generic ESC/POS
    return new GenericESCPOSAdapter_ts_1.GenericESCPOSAdapter({ interface: connectionString });
}

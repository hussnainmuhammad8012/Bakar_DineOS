export * from './adapters/BaseAdapter.ts';
export * from './adapters/GenericESCPOSAdapter.ts';

import { GenericESCPOSAdapter } from './adapters/GenericESCPOSAdapter.ts';

// Factory method
export function createPrinter(driver: string, connectionString: string) {
  // connectionString format: "tcp://192.168.1.100:9100" or "printer:PrinterName"
  if (driver === 'generic_escpos') {
    return new GenericESCPOSAdapter({ interface: connectionString });
  }
  
  // Default to generic ESC/POS
  return new GenericESCPOSAdapter({ interface: connectionString });
}

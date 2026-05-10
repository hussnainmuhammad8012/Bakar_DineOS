import ThermalPrinter, { PrinterTypes } from 'node-thermal-printer';

export interface PrinterConfig {
  type: PrinterTypes;
  interface: string;
  characterSet?: any;
  width?: number;
}

export abstract class BaseAdapter {
  protected printer: any; // using any since type of instance is not directly exported

  constructor(config: PrinterConfig) {
    this.printer = new ThermalPrinter.printer({
      type: config.type,
      interface: config.interface,
      characterSet: config.characterSet ?? 'PC858_EURO',
      width: config.width ?? 48,
    });
  }

  async isConnected(): Promise<boolean> {
    return await this.printer.isPrinterConnected();
  }

  async execute(): Promise<void> {
    try {
      await this.printer.execute();
      this.printer.clear();
    } catch (error) {
      this.printer.clear();
      throw error;
    }
  }

  getPrinter() {
    return this.printer;
  }

  abstract printReceipt(data: any): Promise<void>;
  abstract printKitchenTicket(data: any): Promise<void>;
}

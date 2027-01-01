declare module 'qrcode' {
  export function toDataURL(text: string, options?: any): Promise<string>;
  interface QRCodeStatic {
    toCanvas(text: string, options?: { width?: number; margin?: number; errorCorrectionLevel?: string }): Promise<HTMLCanvasElement>;
    toDataURL(text: string, options?: any): Promise<string>;
  }
  const QRCode: QRCodeStatic;
  export default QRCode;
}

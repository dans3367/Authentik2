declare module 'qrcode' {
  export function toDataURL(text: string, options?: any): Promise<string>;
  interface QRCodeStatic {
    toDataURL(text: string, options?: any): Promise<string>;
  }
  const QRCode: QRCodeStatic;
  export default QRCode;
}

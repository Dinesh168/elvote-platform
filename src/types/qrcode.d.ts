/** Minimal types for the `qrcode` package (bundled with react-native-qrcode-svg). */
declare module 'qrcode' {
  const QR: { toString(text: string, opts?: { type?: 'svg' | 'utf8'; margin?: number; errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H' }): Promise<string> };
  export default QR;
}

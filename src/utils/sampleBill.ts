import { toISODate } from './format';

/**
 * Draw a realistic sample supermarket bill on a canvas and return it as a PNG Blob.
 * Lets anyone try real OCR without having a bill handy.
 */
export async function makeSampleBill(): Promise<Blob> {
  const [y, m, d] = toISODate(new Date()).split('-');
  const lines: [string, string?][] = [
    ['FRESH BASKET SUPERMART'], ['MG Road, Bengaluru'], [`Date: ${d}/${m}/${y}   Bill No: 4821`], [''],
    ['Item              Qty      Amount'],
    ['Fresh Vegetables    1      240.00'], ['Bananas 1kg         2       98.00'], ['Milk 1L             3      162.00'],
    ['Basmati Rice 5kg    1      645.00'], ['Shampoo 340ml       1      299.00'], ['Chocolate Cookies   2      120.00'],
    [''], ['Sub Total                 1564.00'], ['GST 5%                      78.20'], ['Grand Total               1642.20'],
    ['Paid by Card'], ['Thank you! Visit again'],
  ];
  const W = 760, LH = 46, H = 80 + lines.length * LH;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#111';
  lines.forEach(([t], i) => {
    const title = i === 0;
    g.font = `${title ? 'bold 36px' : '28px'} "Courier New", Courier, monospace`;
    const x = i < 3 ? (W - g.measureText(t).width) / 2 : 40;
    g.fillText(t, x, 60 + i * LH);
  });
  return new Promise((res) => c.toBlob((b) => res(b!), 'image/png'));
}

import { jsPDF } from "jspdf";

// Builds and downloads a one-page prediction report. jsPDF's built-in fonts have no ₹ glyph, so "Rs." is used.
export function downloadReport(result, at = new Date()) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const m = 48;
  const c = result.car;
  const rs = (v) => `Rs. ${Number(v).toFixed(2)} lakh`;

  doc.setFillColor(10, 16, 34); doc.rect(0, 0, W, 120, "F");
  doc.setTextColor(255); doc.setFont("helvetica", "bold"); doc.setFontSize(22);
  doc.text("Car Price Prediction Report", m, 60);
  doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(160, 180, 210);
  doc.text(`Generated ${at.toLocaleString()}`, m, 82);

  doc.setTextColor(20); doc.setFontSize(11); doc.text("Estimated selling price", m, 160);
  doc.setFont("helvetica", "bold"); doc.setFontSize(34); doc.setTextColor(47, 123, 255);
  doc.text(rs(result.predicted_price), m, 200);
  doc.setFont("helvetica", "normal"); doc.setFontSize(11); doc.setTextColor(80);
  doc.text(`Typical range: ${rs(result.price_range.low)} to ${rs(result.price_range.high)}`, m, 222);
  doc.text(`(about Rs. ${Math.round(result.predicted_price * 100000).toLocaleString("en-IN")})`, m, 238);

  const rows = [
    ["Car", c.name.replace(/\b\w/g, (x) => x.toUpperCase())], ["Manufacturing year", `${c.year} (${c.age} years old)`],
    ["Showroom price", rs(c.present_price)], ["Kilometres driven", c.driven_kms.toLocaleString("en-IN")],
    ["Fuel type", c.fuel_type], ["Selling type", c.selling_type], ["Transmission", c.transmission],
    ["Previous owners", String(c.owner)],
  ];
  let y = 280;
  doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.setTextColor(20); doc.text("Car details", m, y); y += 14;
  doc.setFontSize(11);
  rows.forEach(([k, v], i) => {
    y += 24;
    if (i % 2 === 0) { doc.setFillColor(243, 246, 252); doc.rect(m - 8, y - 16, W - 2 * m + 16, 24, "F"); }
    doc.setFont("helvetica", "normal"); doc.setTextColor(90); doc.text(k, m, y);
    doc.setFont("helvetica", "bold"); doc.setTextColor(20); doc.text(v, m + 180, y);
  });

  y += 44;
  doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.text("Model", m, y);
  doc.setFont("helvetica", "normal"); doc.setFontSize(11); doc.setTextColor(60);
  const mm = result.model_metrics;
  doc.text(`${result.model} (trained on the supplied dataset). Held-out test results: R2 ${mm.r2.toFixed(3)}, MAE ${mm.mae.toFixed(2)}, RMSE ${mm.rmse.toFixed(2)} (lakh).`, m, y + 20, { maxWidth: W - 2 * m });

  y += 70;
  doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.setTextColor(20); doc.text("Why this estimate", m, y);
  doc.setFont("helvetica", "normal"); doc.setFontSize(11); doc.setTextColor(60);
  const text = result.explanation.replace(/₹/g, "Rs. ");
  const lines = doc.splitTextToSize(text, W - 2 * m);
  doc.text(lines, m, y + 20);
  y += 20 + lines.length * 15 + 24;

  doc.setFillColor(255, 247, 230); doc.rect(m - 8, y - 14, W - 2 * m + 16, 50, "F");
  doc.setFontSize(10); doc.setTextColor(120, 80, 0);
  doc.text(doc.splitTextToSize(result.disclaimer, W - 2 * m - 16), m, y + 4);

  doc.save(`car-price-report-${c.name.replace(/\s+/g, "-")}-${c.year}.pdf`);
}

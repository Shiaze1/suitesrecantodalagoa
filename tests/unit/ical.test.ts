import assert from "node:assert/strict";
import { test } from "node:test";
import { agruparNoites, gerarIcal, lerIcal, urlIcalPermitida } from "../../src/lib/motor/ical.ts";

test("agrupa noites consecutivas em períodos com fim exclusivo", () => {
  assert.deepEqual(agruparNoites(["2027-01-03", "2027-01-01", "2027-01-02", "2027-01-10"]), [
    { inicio: "2027-01-01", fim: "2027-01-04" },
    { inicio: "2027-01-10", fim: "2027-01-11" },
  ]);
});

test("exporta e relê o próprio calendário sem dados pessoais", () => {
  const txt = gerarIcal("Suíte 1", [{ uid: "r1@pepe", inicio: "2027-02-01", fim: "2027-02-03" }], "2027-01-01T10:00:00.000Z");
  assert.ok(!txt.includes("@gmail"));
  assert.match(txt, /DTSTART;VALUE=DATE:20270201/);
  assert.deepEqual(lerIcal(txt), [{ uid: "r1@pepe", inicio: "2027-02-01", fim: "2027-02-03", resumo: "Indisponível" }]);
});

test("lê eventos externos com linhas dobradas, sem DTEND e cancelados", () => {
  const txt = [
    "BEGIN:VCALENDAR",
    "BEGIN:VEVENT", "UID:a", "DTSTART;VALUE=DATE:20270305", "DTEND;VALUE=DATE:20270308", "SUMMARY:Reser", " vado", "END:VEVENT",
    "BEGIN:VEVENT", "UID:b", "DTSTART:20270310T150000Z", "END:VEVENT",
    "BEGIN:VEVENT", "UID:c", "DTSTART;VALUE=DATE:20270320", "DTEND;VALUE=DATE:20270321", "STATUS:CANCELLED", "END:VEVENT",
    "BEGIN:VEVENT", "UID:d", "DTSTART;VALUE=DATE:20271340", "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  assert.deepEqual(lerIcal(txt), [
    { uid: "a", inicio: "2027-03-05", fim: "2027-03-08", resumo: "Reservado" },
    { uid: "b", inicio: "2027-03-10", fim: "2027-03-11", resumo: "" },
  ]);
});

test("bloqueia URLs perigosas (SSRF)", () => {
  assert.ok(urlIcalPermitida("https://www.exemplo.com.br/cal.ics"));
  for (const u of ["http://exemplo.com/a.ics", "https://127.0.0.1/a", "https://localhost/a", "https://[::1]/a", "https://user:x@exemplo.com/a", "https://exemplo.com:8443/a", "https://intranet/a", "https://x.internal/a", "file:///etc/passwd"]) {
    assert.equal(urlIcalPermitida(u), null, u);
  }
});

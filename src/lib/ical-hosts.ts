// Hanya layanan kalender yang dikenal (sama dengan private.ical_url_ok di database), supaya server tidak bisa disuruh membuka alamat lain.
const HOSTS = /(^|\.)(airbnb\.(com|co|[a-z]{2}|com?\.[a-z]{2})|booking\.com|agoda\.com|vrbo\.com|trip\.com|tiket\.com|traveloka\.com|calendar\.google\.com)$/;

export function validIcalUrl(v: string) {
  try {
    const u = new URL(v);
    return u.protocol === "https:" && !u.port && HOSTS.test(u.hostname.toLowerCase());
  } catch {
    return false;
  }
}

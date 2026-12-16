/** Data e-KTP Indonesia yang dibaca dari foto (OCR) lalu dicek owner. */
export type KtpData = {
  nik: string;
  nama: string;
  tempat_lahir: string;
  tanggal_lahir: string;
  jenis_kelamin: string;
  gol_darah: string;
  alamat: string;
  rt_rw: string;
  kel_desa: string;
  kecamatan: string;
  kota: string;
  provinsi: string;
  agama: string;
  status_perkawinan: string;
  pekerjaan: string;
  kewarganegaraan: string;
};

export const EMPTY_KTP: KtpData = {
  nik: "", nama: "", tempat_lahir: "", tanggal_lahir: "", jenis_kelamin: "", gol_darah: "", alamat: "", rt_rw: "",
  kel_desa: "", kecamatan: "", kota: "", provinsi: "", agama: "", status_perkawinan: "", pekerjaan: "", kewarganegaraan: "",
};

export const KTP_FIELDS: { key: keyof KtpData; label: string; wide?: boolean; numeric?: boolean; placeholder?: string }[] = [
  { key: "nik", label: "NIK", numeric: true, placeholder: "16 angka" },
  { key: "nama", label: "Nama" },
  { key: "tempat_lahir", label: "Tempat lahir" },
  { key: "tanggal_lahir", label: "Tanggal lahir", placeholder: "dd-mm-yyyy" },
  { key: "jenis_kelamin", label: "Jenis kelamin" },
  { key: "gol_darah", label: "Gol. darah" },
  { key: "alamat", label: "Alamat", wide: true },
  { key: "rt_rw", label: "RT/RW", placeholder: "001/002" },
  { key: "kel_desa", label: "Kel/Desa" },
  { key: "kecamatan", label: "Kecamatan" },
  { key: "kota", label: "Kota/Kabupaten" },
  { key: "provinsi", label: "Provinsi" },
  { key: "agama", label: "Agama" },
  { key: "status_perkawinan", label: "Status perkawinan" },
  { key: "pekerjaan", label: "Pekerjaan" },
  { key: "kewarganegaraan", label: "Kewarganegaraan" },
];

/** Huruf yang sering tertukar dengan angka oleh OCR. */
const toDigits = (s: string) =>
  s
    .replace(/[OoDQ]/g, "0")
    .replace(/[Il|!iLJ\]\[]/g, "1")
    .replace(/[Zz]/g, "2")
    .replace(/[Ss$]/g, "5")
    .replace(/[B]/g, "8")
    .replace(/[Gb]/g, "6")
    .replace(/[T?]/g, "7")
    .replace(/[A]/g, "4")
    .replace(/\D/g, "");

const clean = (s: string) =>
  s
    .replace(/[^A-Za-z0-9 .,'\/-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[-.,\s]+|[-.,\s]+$/g, "")
    .toUpperCase();

// Label kolom KTP, toleran terhadap salah baca OCR.
const LABELS: [keyof KtpData | "ttl" | "jk" | "berlaku", RegExp][] = [
  ["nik", /^N[I1l|!]K\b/i],
  ["nama", /^N[a@]m[a@]\b/i],
  ["ttl", /^(Tempat|Tgl|Tmpt|Tempat\s*\/?\s*Tgl)/i],
  ["jk", /^(Jenis|Jen1s|Kelamin)/i],
  ["alamat", /^A[l1I]amat/i],
  ["rt_rw", /^R[T7]\s*[\/|l1I]?\s*R[WVv]/i],
  ["kel_desa", /^(Ke[l1I]\s*[\/|l1I]?\s*Desa|Kel\b|Desa\b)/i],
  ["kecamatan", /^Kec[a@]?mat[a@]n|^Kec\b/i],
  ["agama", /^Ag[a@]m[a@]/i],
  ["status_perkawinan", /^(Status|Perkawinan)/i],
  ["pekerjaan", /^Peker[jy]a[a@]n/i],
  ["kewarganegaraan", /^Kewarga/i],
  ["berlaku", /^Ber[l1I]aku/i],
];

/** Ambil isi kolom: teks setelah titik dua, atau setelah kata label. */
function valueOf(line: string, re: RegExp) {
  const colon = line.search(/[:;=]/);
  if (colon >= 0 && colon < 30) return line.slice(colon + 1);
  return line.replace(re, "").replace(/^[^A-Za-z0-9]*(Lahir|Kelamin|Desa|RW|Perkawinan)?/i, "");
}

const pick = (v: string, list: string[]) => list.find((x) => v.replace(/\s/g, "").includes(x.replace(/\s/g, ""))) ?? "";

/** Ubah teks hasil OCR menjadi kolom KTP. Kolom yang tidak terbaca dibiarkan kosong. */
export function parseKtp(text: string): KtpData {
  const out: KtpData = { ...EMPTY_KTP };
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 1);
  let last: string | null = null;

  for (const line of lines) {
    const up = line.toUpperCase();
    if (/^PROV[I1]NS[I1]/.test(up)) {
      out.provinsi = clean(up.replace(/^PROV[I1]NS[I1]\s*/, ""));
      last = null;
      continue;
    }
    if (/^(KOTA|KABUPATEN|KAB\.)\s/.test(up) && !out.kota) {
      out.kota = clean(up);
      last = null;
      continue;
    }
    const hit = LABELS.find(([, re]) => re.test(line));
    if (!hit) {
      // Alamat panjang biasanya turun ke baris berikutnya.
      if (last === "alamat" && !/\d{3}\s*\/\s*\d{3}/.test(line)) out.alamat = clean(`${out.alamat} ${line}`);
      continue;
    }
    const [key, re] = hit;
    const raw = valueOf(line, re);
    last = key;
    switch (key) {
      case "nik": {
        const d = toDigits(raw);
        if (d.length >= 16) out.nik = d.slice(0, 16);
        else if (d.length > out.nik.length) out.nik = d;
        break;
      }
      case "ttl": {
        const [place, ...rest] = raw.split(",");
        const date = toDigits(rest.join(",") || raw);
        out.tempat_lahir = clean(rest.length ? place : place.replace(/[\d\s-]+$/, ""));
        if (date.length >= 8) {
          const s = date.slice(-8);
          out.tanggal_lahir = `${s.slice(0, 2)}-${s.slice(2, 4)}-${s.slice(4)}`;
        }
        break;
      }
      case "jk": {
        const v = raw.toUpperCase();
        out.jenis_kelamin = /LAK|LAKI/.test(v) ? "LAKI-LAKI" : /PEREM|EREMPUAN/.test(v) ? "PEREMPUAN" : "";
        const g = v.match(/DARAH\s*[:;]?\s*(AB|A|B|O)\b/);
        if (g) out.gol_darah = g[1];
        break;
      }
      case "rt_rw": {
        const d = toDigits(raw);
        if (d.length >= 6) out.rt_rw = `${d.slice(0, 3)}/${d.slice(3, 6)}`;
        else if (d.length) out.rt_rw = d;
        break;
      }
      case "agama":
        out.agama = pick(raw.toUpperCase(), ["ISLAM", "KRISTEN", "KATOLIK", "HINDU", "BUDDHA", "BUDHA", "KONGHUCU"]) || clean(raw);
        break;
      case "status_perkawinan": {
        const v = raw.toUpperCase();
        out.status_perkawinan = /BELUM/.test(v) ? "BELUM KAWIN" : /CERAI\s*H/.test(v) ? "CERAI HIDUP" : /CERAI\s*M/.test(v) ? "CERAI MATI" : /KAWIN/.test(v) ? "KAWIN" : clean(raw);
        break;
      }
      case "kewarganegaraan":
        out.kewarganegaraan = /WN[I1l]/i.test(raw) ? "WNI" : clean(raw);
        break;
      case "berlaku":
        break;
      default:
        out[key] = clean(raw);
    }
  }

  // Cadangan: NIK adalah satu-satunya deret 16 angka di KTP.
  if (out.nik.length !== 16) {
    const m = text.replace(/[ \t]/g, "").match(/\d{16}/);
    if (m) out.nik = m[0];
  }
  return out;
}

/** Rapikan isian sebelum dikirim ke server (panjang dibatasi). */
export function sanitizeKtp(k: Partial<KtpData> | null | undefined): KtpData {
  const out: KtpData = { ...EMPTY_KTP };
  for (const f of KTP_FIELDS) out[f.key] = String(k?.[f.key] ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
  out.nik = out.nik.replace(/\D/g, "").slice(0, 16);
  return out;
}

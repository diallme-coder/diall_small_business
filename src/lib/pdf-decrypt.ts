// Unlocks PDFs that use the standard PDF security handler (RC4 40/128-bit, AES-128, AES-256), so their form
// fields can be read and filled. Most government forms are "locked" this way with only an owner password:
// they open for anyone, and decrypting them with the empty user password is exactly what every PDF viewer
// does. A PDF that needs a password to open is only unlocked when the caller supplies that password.
//
// Works on the raw bytes: every top-level object's strings and stream data are decrypted in place and the
// /Encrypt entry is removed from the trailer. pdf-lib reads objects in file order rather than by the xref
// offsets, so the shifted offsets do not matter when the result is loaded with pdf-lib.
import { createCipheriv, createDecipheriv, createHash } from "node:crypto";

export class PdfPasswordError extends Error {}
export class PdfDecryptError extends Error {}

const PAD = Uint8Array.from([
  0x28, 0xbf, 0x4e, 0x5e, 0x4e, 0x75, 0x8a, 0x41, 0x64, 0x00, 0x4e, 0x56, 0xff, 0xfa, 0x01, 0x08, 0x2e, 0x2e, 0x00, 0xb6, 0xd0, 0x68, 0x3e, 0x80,
  0x2f, 0x0c, 0xa9, 0xfe, 0x64, 0x53, 0x69, 0x7a,
]);

// ---------- byte helpers ----------

const concat = (...parts: Uint8Array[]): Uint8Array => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};
const latin1 = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0) & 0xff);
const md5 = (...parts: Uint8Array[]) => new Uint8Array(createHash("md5").update(concat(...parts)).digest());
const sha = (alg: "sha256" | "sha384" | "sha512", data: Uint8Array) => new Uint8Array(createHash(alg).update(data).digest());
const equal = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((x, i) => x === b[i]);
const int32le = (n: number) => Uint8Array.of(n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff, (n >>> 24) & 0xff);

function rc4(key: Uint8Array, data: Uint8Array): Uint8Array {
  const s = new Uint8Array(256);
  for (let i = 0; i < 256; i++) s[i] = i;
  for (let i = 0, j = 0; i < 256; i++) {
    j = (j + s[i]! + key[i % key.length]!) & 0xff;
    [s[i], s[j]] = [s[j]!, s[i]!];
  }
  const out = new Uint8Array(data.length);
  for (let k = 0, i = 0, j = 0; k < data.length; k++) {
    i = (i + 1) & 0xff;
    j = (j + s[i]!) & 0xff;
    [s[i], s[j]] = [s[j]!, s[i]!];
    out[k] = data[k]! ^ s[(s[i]! + s[j]!) & 0xff]!;
  }
  return out;
}

function aesCbc(mode: "encrypt" | "decrypt", bits: 128 | 256, key: Uint8Array, iv: Uint8Array, data: Uint8Array, padding: boolean): Uint8Array {
  const make = mode === "encrypt" ? createCipheriv : createDecipheriv;
  const c = make(`aes-${bits}-cbc`, key, iv);
  c.setAutoPadding(padding);
  return new Uint8Array(Buffer.concat([c.update(data), c.final()]));
}

// ---------- a small tokenizer, just enough to find strings, streams and dictionary entries ----------

const isWhite = (b: number) => b === 0 || b === 9 || b === 10 || b === 12 || b === 13 || b === 32;
const isDelim = (b: number) => b === 0x28 || b === 0x29 || b === 0x3c || b === 0x3e || b === 0x5b || b === 0x5d || b === 0x7b || b === 0x7d || b === 0x2f || b === 0x25;

type Value =
  | { t: "num"; v: number; start: number; end: number }
  | { t: "ref"; num: number; start: number; end: number }
  | { t: "name"; v: string; start: number; end: number }
  | { t: "str"; bytes: Uint8Array; start: number; end: number }
  | { t: "dict"; entries: Map<string, Value>; keyStarts: Map<string, number>; start: number; end: number }
  | { t: "arr"; start: number; end: number }
  | { t: "word"; v: string; start: number; end: number };

class Scanner {
  strings: { start: number; end: number; bytes: Uint8Array }[] = [];
  readonly b: Uint8Array;
  constructor(bytes: Uint8Array) {
    this.b = bytes;
  }

  skip(p: number): number {
    const b = this.b;
    while (p < b.length) {
      if (isWhite(b[p]!)) p++;
      else if (b[p] === 0x25) {
        while (p < b.length && b[p] !== 10 && b[p] !== 13) p++;
      } else break;
    }
    return p;
  }

  word(p: number): { v: string; end: number } {
    let e = p;
    while (e < this.b.length && !isWhite(this.b[e]!) && !isDelim(this.b[e]!)) e++;
    let v = "";
    for (let i = p; i < e; i++) v += String.fromCharCode(this.b[i]!);
    return { v, end: e };
  }

  value(p0: number, depth = 0): Value {
    if (depth > 100) throw new PdfDecryptError("The PDF is nested too deeply.");
    const b = this.b;
    const p = this.skip(p0);
    if (p >= b.length) throw new PdfDecryptError("Unexpected end of the PDF.");
    const c = b[p]!;
    if (c === 0x3c && b[p + 1] === 0x3c) return this.dict(p, depth);
    if (c === 0x3c) return this.hex(p);
    if (c === 0x28) return this.literal(p);
    if (c === 0x5b) {
      let q = this.skip(p + 1);
      while (q < b.length && b[q] !== 0x5d) q = this.skip(this.value(q, depth + 1).end);
      return { t: "arr", start: p, end: q + 1 };
    }
    if (c === 0x2f) {
      const w = this.word(p + 1);
      return { t: "name", v: w.v, start: p, end: w.end };
    }
    if (c === 0x7b || c === 0x7d || c === 0x5d || c === 0x3e || c === 0x29) return { t: "word", v: String.fromCharCode(c), start: p, end: p + 1 };
    const w = this.word(p);
    if (w.end === p) return { t: "word", v: String.fromCharCode(c), start: p, end: p + 1 };
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(w.v)) {
      // "12 0 R" is a reference.
      if (/^\d+$/.test(w.v)) {
        const q = this.skip(w.end);
        const g = this.word(q);
        if (/^\d+$/.test(g.v)) {
          const r = this.skip(g.end);
          if (b[r] === 0x52 && (r + 1 >= b.length || isWhite(b[r + 1]!) || isDelim(b[r + 1]!))) return { t: "ref", num: Number(w.v), start: p, end: r + 1 };
        }
      }
      return { t: "num", v: Number(w.v), start: p, end: w.end };
    }
    return { t: "word", v: w.v, start: p, end: w.end };
  }

  dict(p: number, depth: number): Value {
    const b = this.b;
    const entries = new Map<string, Value>();
    const keyStarts = new Map<string, number>();
    let q = this.skip(p + 2);
    while (q < b.length && !(b[q] === 0x3e && b[q + 1] === 0x3e)) {
      const key = this.value(q, depth + 1);
      if (key.t !== "name") {
        q = this.skip(key.end);
        continue;
      }
      const val = this.value(key.end, depth + 1);
      entries.set(key.v, val);
      keyStarts.set(key.v, key.start);
      q = this.skip(val.end);
    }
    return { t: "dict", entries, keyStarts, start: p, end: Math.min(q + 2, b.length) };
  }

  hex(p: number): Value {
    const b = this.b;
    let q = p + 1;
    const digits: number[] = [];
    while (q < b.length && b[q] !== 0x3e) {
      const c = b[q]!;
      const d = c >= 48 && c <= 57 ? c - 48 : c >= 65 && c <= 70 ? c - 55 : c >= 97 && c <= 102 ? c - 87 : -1;
      if (d >= 0) digits.push(d);
      q++;
    }
    if (digits.length % 2) digits.push(0);
    const bytes = new Uint8Array(digits.length / 2);
    for (let i = 0; i < bytes.length; i++) bytes[i] = digits[2 * i]! * 16 + digits[2 * i + 1]!;
    const v: Value = { t: "str", bytes, start: p, end: q + 1 };
    this.strings.push(v);
    return v;
  }

  literal(p: number): Value {
    const b = this.b;
    const out: number[] = [];
    let q = p + 1;
    let nest = 1;
    while (q < b.length) {
      const c = b[q]!;
      if (c === 0x5c) {
        const n = b[q + 1]!;
        q += 2;
        if (n === 0x6e) out.push(10);
        else if (n === 0x72) out.push(13);
        else if (n === 0x74) out.push(9);
        else if (n === 0x62) out.push(8);
        else if (n === 0x66) out.push(12);
        else if (n === 13) {
          if (b[q] === 10) q++; // backslash + line break: continues the line
        } else if (n === 10) {
          // continues the line
        } else if (n >= 0x30 && n <= 0x37) {
          let v = n - 0x30;
          for (let k = 0; k < 2 && b[q]! >= 0x30 && b[q]! <= 0x37; k++, q++) v = v * 8 + (b[q]! - 0x30);
          out.push(v & 0xff);
        } else out.push(n);
        continue;
      }
      if (c === 0x28) nest++;
      if (c === 0x29 && --nest === 0) break;
      out.push(c);
      q++;
    }
    const v: Value = { t: "str", bytes: Uint8Array.from(out), start: p, end: q + 1 };
    this.strings.push(v);
    return v;
  }
}

const nameOf = (v: Value | undefined) => (v?.t === "name" ? v.v : undefined);
const numOf = (v: Value | undefined) => (v?.t === "num" ? v.v : undefined);
const strOf = (v: Value | undefined) => (v?.t === "str" ? v.bytes : undefined);

// ---------- reading the file's objects ----------

type PdfObject = { num: number; gen: number; start: number; end: number; value: Value; strings: Scanner["strings"]; stream?: { start: number; end: number } };

function scanObjects(bytes: Uint8Array) {
  const text = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString("latin1");
  const objects: PdfObject[] = [];
  const trailers: Extract<Value, { t: "dict" }>[] = [];
  const header = /(\d+)\s+(\d+)\s+obj\b|trailer\b/g;
  let m: RegExpExecArray | null;
  while ((m = header.exec(text))) {
    const scanner = new Scanner(bytes);
    try {
      if (!m[1]) {
        const value = scanner.value(m.index + 7);
        if (value.t === "dict") trailers.push(value);
        header.lastIndex = Math.max(header.lastIndex, value.end);
        continue;
      }
      const value = scanner.value(m.index + m[0].length);
      let end = scanner.skip(value.end);
      let stream: PdfObject["stream"];
      if (value.t === "dict" && text.startsWith("stream", end)) {
        let start = end + 6;
        if (bytes[start] === 13) start++;
        if (bytes[start] === 10) start++;
        const length = numOf(value.entries.get("Length"));
        let dataEnd = length !== undefined && length >= 0 ? start + length : -1;
        const after = dataEnd >= 0 ? text.slice(dataEnd, dataEnd + 12) : "";
        if (dataEnd < 0 || dataEnd > bytes.length || !/^\s*endstream/.test(after)) {
          // Length missing, indirect or wrong: find the keyword and drop the line break before it.
          const found = text.indexOf("endstream", start);
          if (found < 0) throw new PdfDecryptError("A stream in the PDF has no end.");
          dataEnd = found;
          if (bytes[dataEnd - 1] === 10) dataEnd--;
          if (bytes[dataEnd - 1] === 13) dataEnd--;
        }
        stream = { start, end: dataEnd };
        end = text.indexOf("endstream", dataEnd) + 9;
      }
      const close = text.indexOf("endobj", end);
      const objEnd = close >= 0 && close - end < 64 ? close + 6 : end;
      objects.push({ num: Number(m[1]), gen: Number(m[2]), start: m.index, end: objEnd, value, strings: scanner.strings, stream });
      header.lastIndex = objEnd;
    } catch (error) {
      if (error instanceof PdfDecryptError) throw error;
      header.lastIndex = m.index + m[0].length; // unreadable: leave it as it is
    }
  }
  return { objects, trailers };
}

// ---------- the standard security handler ----------

type Handler = {
  decryptString: (num: number, gen: number, data: Uint8Array) => Uint8Array;
  decryptStream: (num: number, gen: number, data: Uint8Array) => Uint8Array;
  encryptMetadata: boolean;
};

function padPassword(password: string): Uint8Array {
  const p = latin1(password).slice(0, 32);
  return concat(p, PAD.slice(0, 32 - p.length));
}

/** Algorithm 2.B (revision 6): the iterated hash that guards AES-256 PDFs. */
function hashR6(password: Uint8Array, salt: Uint8Array, udata: Uint8Array): Uint8Array {
  let k = sha("sha256", concat(password, salt, udata));
  for (let i = 0; ; i++) {
    const one = concat(password, k, udata);
    const k1 = new Uint8Array(one.length * 64);
    for (let j = 0; j < 64; j++) k1.set(one, j * one.length);
    const e = aesCbc("encrypt", 128, k.slice(0, 16), k.slice(16, 32), k1, false);
    let sum = 0;
    for (let j = 0; j < 16; j++) sum += e[j]!;
    k = sha(sum % 3 === 0 ? "sha256" : sum % 3 === 1 ? "sha384" : "sha512", e);
    if (i >= 63 && e[e.length - 1]! <= i + 1 - 32) break;
  }
  return k.slice(0, 32);
}

function makeHandler(encrypt: Extract<Value, { t: "dict" }>, firstId: Uint8Array, password: string): Handler {
  const e = encrypt.entries;
  if (nameOf(e.get("Filter")) !== "Standard") throw new PdfDecryptError("This PDF uses a security system other than the standard one (for example a certificate), so it cannot be unlocked here.");
  const v = numOf(e.get("V")) ?? 0;
  const r = numOf(e.get("R")) ?? 2;
  const o = strOf(e.get("O")) ?? new Uint8Array();
  const u = strOf(e.get("U")) ?? new Uint8Array();
  const p = numOf(e.get("P")) ?? 0;
  const em = e.get("EncryptMetadata");
  const encryptMetadata = !(em?.t === "word" && em.v === "false");

  // Which cipher strings and streams use (V4/V5 name them through crypt filters).
  type Method = "rc4" | "aes128" | "aes256" | "none";
  let method: Method = v === 5 ? "aes256" : "rc4";
  let streamMethod: Method = method;
  if (v >= 4) {
    const cf = e.get("CF");
    const cfm = (filterName: string | undefined): Method => {
      if (!filterName || filterName === "Identity") return "none";
      const f = cf?.t === "dict" ? cf.entries.get(filterName) : undefined;
      const m = f?.t === "dict" ? nameOf(f.entries.get("CFM")) : undefined;
      return m === "AESV2" ? "aes128" : m === "AESV3" ? "aes256" : m === "None" ? "none" : "rc4";
    };
    method = cfm(nameOf(e.get("StrF")));
    streamMethod = cfm(nameOf(e.get("StmF")));
  }

  let fileKey: Uint8Array | null = null;
  if (r >= 5) {
    const pw = new TextEncoder().encode(password.normalize("NFKC")).slice(0, 127);
    const hash = (salt: Uint8Array, udata: Uint8Array) => (r === 5 ? sha("sha256", concat(pw, salt, udata)) : hashR6(pw, salt, udata));
    const u48 = u.slice(0, 48);
    const zero = new Uint8Array(16);
    if (equal(hash(u.slice(32, 40), new Uint8Array()), u.slice(0, 32))) {
      fileKey = aesCbc("decrypt", 256, hash(u.slice(40, 48), new Uint8Array()), zero, strOf(e.get("UE")) ?? new Uint8Array(32), false);
    } else if (equal(hash(o.slice(32, 40), u48), o.slice(0, 32))) {
      fileKey = aesCbc("decrypt", 256, hash(o.slice(40, 48), u48), zero, strOf(e.get("OE")) ?? new Uint8Array(32), false);
    }
  } else {
    const n = r === 2 ? 5 : Math.min(16, Math.max(5, (numOf(e.get("Length")) ?? (v >= 4 ? 128 : 40)) / 8));
    const keyFor = (userPassword: Uint8Array): Uint8Array => {
      let k = md5(userPassword, o.slice(0, 32), int32le(p), firstId, r >= 4 && !encryptMetadata ? Uint8Array.of(255, 255, 255, 255) : new Uint8Array());
      if (r >= 3) for (let i = 0; i < 50; i++) k = md5(k.slice(0, n));
      return k.slice(0, n);
    };
    const checks = (key: Uint8Array) => {
      if (r === 2) return equal(rc4(key, PAD), u.slice(0, 32));
      let x = rc4(key, md5(PAD, firstId));
      for (let i = 1; i <= 19; i++) x = rc4(key.map((b) => b ^ i), x);
      return equal(x, u.slice(0, 16));
    };
    // As the user password (empty for most locked forms)…
    let key = keyFor(padPassword(password));
    if (checks(key)) fileKey = key;
    else {
      // …or as the owner password, which unlocks the user password.
      let ok = md5(padPassword(password));
      if (r >= 3) for (let i = 0; i < 50; i++) ok = md5(ok);
      const ownerKey = ok.slice(0, n);
      let userPassword: Uint8Array = o.slice(0, 32);
      if (r === 2) userPassword = rc4(ownerKey, userPassword);
      else for (let i = 19; i >= 0; i--) userPassword = rc4(ownerKey.map((b) => b ^ i), userPassword);
      key = keyFor(userPassword);
      if (checks(key)) fileKey = key;
    }
  }
  if (!fileKey) {
    throw new PdfPasswordError(password ? "That password does not open this PDF." : "This PDF needs a password to open.");
  }
  const key = fileKey;

  const objectKey = (num: number, gen: number, aes: boolean) => {
    const k = md5(key, Uint8Array.of(num & 0xff, (num >> 8) & 0xff, (num >> 16) & 0xff, gen & 0xff, (gen >> 8) & 0xff), aes ? latin1("sAlT") : new Uint8Array());
    return k.slice(0, Math.min(key.length + 5, 16));
  };
  const run = (how: Method) => (num: number, gen: number, data: Uint8Array): Uint8Array => {
    if (how === "none" || data.length === 0) return data;
    if (how === "rc4") return rc4(objectKey(num, gen, false), data);
    if (data.length < 32 || data.length % 16) return data.length === 16 ? new Uint8Array() : data; // only an IV, or not AES data
    const k = how === "aes256" ? key : objectKey(num, gen, true);
    const bits = how === "aes256" ? 256 : 128;
    try {
      return aesCbc("decrypt", bits, k, data.slice(0, 16), data.slice(16), true);
    } catch {
      return aesCbc("decrypt", bits, k, data.slice(0, 16), data.slice(16), false);
    }
  };
  return { decryptString: run(method), decryptStream: run(streamMethod), encryptMetadata };
}

// ---------- putting it together ----------

const toHex = (bytes: Uint8Array) => `<${Buffer.from(bytes).toString("hex")}>`;

/**
 * The same PDF with its encryption removed. Throws PdfPasswordError when it needs a password to open and
 * `password` is missing or wrong, and PdfDecryptError when it uses a security system this cannot unlock.
 * A PDF that is not encrypted comes back unchanged.
 */
export function decryptPdf(bytes: Uint8Array, password = ""): Uint8Array {
  const { objects, trailers } = scanObjects(bytes);
  const xrefs = objects.filter((o) => o.value.t === "dict" && nameOf(o.value.entries.get("Type")) === "XRef");
  const holders = [...trailers, ...xrefs.map((x) => x.value as Extract<Value, { t: "dict" }>)];
  const holder = [...holders].reverse().find((d) => d.entries.has("Encrypt"));
  if (!holder) return bytes;

  const encryptRef = holder.entries.get("Encrypt")!;
  const encryptObject = encryptRef.t === "ref" ? [...objects].reverse().find((o) => o.num === encryptRef.num) : undefined;
  const encrypt = encryptRef.t === "dict" ? encryptRef : encryptObject?.value;
  if (!encrypt || encrypt.t !== "dict") throw new PdfDecryptError("The PDF's lock settings could not be read.");
  const idValue = [...holders].reverse().find((d) => d.entries.has("ID"))?.entries.get("ID");
  let firstId: Uint8Array = new Uint8Array();
  if (idValue?.t === "arr") {
    const s = new Scanner(bytes);
    const first = s.value(idValue.start + 1);
    if (first.t === "str") firstId = first.bytes;
  }
  const handler = makeHandler(encrypt, firstId, password);

  // Replacements, as [start, end, new bytes], applied back to front.
  const edits: [number, number, Uint8Array][] = [];
  for (const obj of objects) {
    if (obj === encryptObject || xrefs.includes(obj)) continue;
    const dict = obj.value.t === "dict" ? obj.value : undefined;
    for (const s of obj.strings) {
      edits.push([s.start, s.end, latin1(toHex(handler.decryptString(obj.num, obj.gen, s.bytes)))]);
    }
    if (obj.stream && dict) {
      const type = nameOf(dict.entries.get("Type"));
      const skip = type === "XRef" || (type === "Metadata" && !handler.encryptMetadata);
      if (!skip) {
        const plain = handler.decryptStream(obj.num, obj.gen, bytes.slice(obj.stream.start, obj.stream.end));
        edits.push([obj.stream.start, obj.stream.end, plain]);
        const length = dict.entries.get("Length");
        if (length) edits.push([length.start, length.end, latin1(String(plain.length))]);
      }
    }
  }
  // Remove "/Encrypt …" from every trailer and cross-reference stream.
  for (const d of holders) {
    const value = d.entries.get("Encrypt");
    const keyStart = d.keyStarts.get("Encrypt");
    if (value && keyStart !== undefined) edits.push([keyStart, value.end, latin1(" ")]);
  }

  edits.sort((a, b) => a[0] - b[0]);
  const parts: Uint8Array[] = [];
  let at = 0;
  for (const [start, end, replacement] of edits) {
    if (start < at) continue; // overlaps an earlier edit (a string inside an already-replaced span)
    parts.push(bytes.subarray(at, start), replacement);
    at = end;
  }
  parts.push(bytes.subarray(at));
  return concat(...parts);
}

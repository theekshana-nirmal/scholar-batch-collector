// zip.js
// Builds a ZIP file in memory (no compression, because PDFs are already compressed).
// Works the same on Windows, macOS, Linux and ChromeOS: file names are stored as UTF-8.
// Limits (no ZIP64): under 4 GB and under 65,535 files per archive. The caller splits long lists.

const ZipWriter = (function () {
  const TABLE = (function () {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function dosDateTime(d) {
    const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const date = ((Math.max(d.getFullYear(), 1980) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    return { time: time, date: date };
  }

  function create() {
    const parts = [];      // Blob parts: local headers and file data
    const central = [];    // central directory records
    let offset = 0;
    const stamp = dosDateTime(new Date());

    return {
      get size() { return offset; },
      get count() { return central.length; },

      // data: ArrayBuffer or Uint8Array
      add: function (name, data) {
        const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
        const nameBytes = new TextEncoder().encode(name);
        const crc = crc32(bytes);

        const local = new DataView(new ArrayBuffer(30));
        local.setUint32(0, 0x04034b50, true);
        local.setUint16(4, 20, true);
        local.setUint16(6, 0x0800, true);           // bit 11: UTF-8 file name
        local.setUint16(8, 0, true);                // stored
        local.setUint16(10, stamp.time, true);
        local.setUint16(12, stamp.date, true);
        local.setUint32(14, crc, true);
        local.setUint32(18, bytes.length, true);
        local.setUint32(22, bytes.length, true);
        local.setUint16(26, nameBytes.length, true);
        local.setUint16(28, 0, true);

        const rec = new DataView(new ArrayBuffer(46));
        rec.setUint32(0, 0x02014b50, true);
        rec.setUint16(4, 20, true);
        rec.setUint16(6, 20, true);
        rec.setUint16(8, 0x0800, true);
        rec.setUint16(10, 0, true);
        rec.setUint16(12, stamp.time, true);
        rec.setUint16(14, stamp.date, true);
        rec.setUint32(16, crc, true);
        rec.setUint32(20, bytes.length, true);
        rec.setUint32(24, bytes.length, true);
        rec.setUint16(28, nameBytes.length, true);
        rec.setUint32(42, offset, true);
        central.push(new Blob([rec.buffer, nameBytes]));

        parts.push(local.buffer, nameBytes, bytes);
        offset += 30 + nameBytes.length + bytes.length;
      },

      finish: function () {
        let cdSize = 0;
        central.forEach(function (b) { cdSize += b.size; });
        const end = new DataView(new ArrayBuffer(22));
        end.setUint32(0, 0x06054b50, true);
        end.setUint16(8, central.length, true);
        end.setUint16(10, central.length, true);
        end.setUint32(12, cdSize, true);
        end.setUint32(16, offset, true);
        return new Blob(parts.concat(central, [end.buffer]), { type: 'application/zip' });
      }
    };
  }

  return { create: create };
})();

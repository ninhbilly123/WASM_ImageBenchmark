const HEADER_SEPARATOR = Buffer.from('\r\n\r\n');

function extractBoundary(contentType) {
  if (typeof contentType !== 'string' || !/^multipart\/form-data\b/i.test(contentType)) {
    throw new Error('Content-Type must be multipart/form-data');
  }
  const match = /;\s*boundary=(?:"([^"]+)"|([^;\s]+))/i.exec(contentType);
  const boundary = match?.[1] || match?.[2];
  if (!boundary) {
    throw new Error('Missing multipart boundary in Content-Type header');
  }
  return boundary;
}

function parsePartHeaders(headerBlock) {
  const lines = headerBlock.split('\r\n');
  let disposition = '';
  let partContentType = 'application/octet-stream';

  for (const line of lines) {
    const colon = line.indexOf(':');
    if (colon === -1) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (key === 'content-disposition') {
      disposition = value;
    } else if (key === 'content-type') {
      partContentType = value;
    }
  }

  const nameMatch = /;\s*name="([^"]+)"/i.exec(disposition);
  const extFilenameMatch = /;\s*filename\*=UTF-8''([^;\s]+)/i.exec(disposition);
  const filenameMatch = /;\s*filename="([^"]*)"/i.exec(disposition);

  let filename = null;
  if (extFilenameMatch) {
    try {
      filename = decodeURIComponent(extFilenameMatch[1]);
    } catch {
      filename = extFilenameMatch[1];
    }
  } else if (filenameMatch) {
    filename = filenameMatch[1];
  }

  return {
    name: nameMatch?.[1] ?? null,
    filename,
    contentType: partContentType,
  };
}

/**
 * Zero-copy parser for multipart/form-data request bodies.
 * Preserves exact field and file order while returning Buffer views into `body`.
 *
 * @param {Buffer} body
 * @param {string | undefined} contentType
 * @returns {{
 *   fields: Record<string, string>,
 *   files: Array<{ field: string, name: string, contentType: string, bytes: Buffer }>
 * }}
 */
export function parseMultipartFormData(body, contentType) {
  if (!Buffer.isBuffer(body)) {
    throw new TypeError('Request body must be a Buffer');
  }

  const boundary = extractBoundary(contentType);
  const startDelim = Buffer.from(`--${boundary}`);
  const nextDelim = Buffer.from(`\r\n--${boundary}`);

  const fields = {};
  const files = [];

  let pos = body.indexOf(startDelim);
  if (pos === -1) {
    throw new Error('Multipart opening boundary not found');
  }

  while (pos !== -1) {
    pos += startDelim.length;

    // Closing boundary: "--<boundary>--"
    if (body[pos] === 0x2d && body[pos + 1] === 0x2d) {
      break;
    }

    if (body[pos] !== 0x0d || body[pos + 1] !== 0x0a) {
      throw new Error('Malformed multipart boundary line ending');
    }
    pos += 2;

    const headerEnd = body.indexOf(HEADER_SEPARATOR, pos);
    if (headerEnd === -1) {
      throw new Error('Malformed multipart part headers');
    }

    const headerText = body.subarray(pos, headerEnd).toString('utf8');
    const dataStart = headerEnd + HEADER_SEPARATOR.length;

    let searchPos = dataStart;
    let boundaryPos = -1;
    while (searchPos < body.length) {
      const idx = body.indexOf(nextDelim, searchPos);
      if (idx === -1) break;
      const after = idx + nextDelim.length;
      const isNextPart = body[after] === 0x0d && body[after + 1] === 0x0a;
      const isClosing = body[after] === 0x2d && body[after + 1] === 0x2d;
      if (isNextPart || isClosing) {
        boundaryPos = idx;
        break;
      }
      searchPos = idx + 1;
    }

    if (boundaryPos === -1) {
      throw new Error('Multipart closing boundary not found');
    }

    const { name, filename, contentType: partContentType } = parsePartHeaders(headerText);
    const dataSlice = body.subarray(dataStart, boundaryPos);

    if (name !== null) {
      if (filename !== null) {
        files.push({
          field: name,
          name: filename,
          contentType: partContentType,
          bytes: dataSlice,
        });
      } else {
        fields[name] = dataSlice.toString('utf8');
      }
    }

    // Advance past CRLF so `pos` points directly to "--<boundary>"
    pos = boundaryPos + 2;
  }

  return { fields, files };
}

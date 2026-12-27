// The rules of Fastly, which gives out the packages straight from the bucket. They do what
// `../serve.js` does, and are made from the same headers and types. `setup.js` puts them in Fastly.

const { COMPRESSES, FILE_TYPES, NOT_AVAILABLE, policyHeaders } = require('../policy');

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';

const COMPRESSES_VCL = COMPRESSES.source.replaceAll('\\/', '/');

/** A VCL string. The long form, because in the short one a `%` and a `"` mean something. */
function quote(text) {
  if (text.includes('"}')) throw new Error(`VCL can't hold this text: ${text}`);
  return `{"${text}"}`;
}

/** The headers of a file, with the id of its package filled in by Fastly. */
function policyLines(address) {
  return Object.entries(policyHeaders(`${address}/ID/`)).map(([name, value]) => {
    const parts = value.split('/ID/').map((part, index, all) => {
      const text = `${index > 0 ? '/' : ''}${part}${index < all.length - 1 ? '/' : ''}`;
      return quote(text);
    });
    return `  set resp.http.${name} = ${parts.join(' var.id ')};`;
  });
}

/**
 * The whole program. `address` is where browsers find it, without a slash at the end. Fastly itself
 * holds the backend `F_storage` and the private dictionary `storage_key`.
 */
function makeVcl({ bucket, address }) {
  const types = Object.entries(FILE_TYPES).map(([extension, type]) => `  "${extension}": ${quote(type)},`);
  return `# Made by backend/html-packages/cdn/vcl.js. Don't edit it in Fastly: the next setup replaces it.

table content_types {
${types.join('\n')}
}

# Signs a request to the private bucket. The key can read \`live/\` and nothing else.
#@scope: miss,pass
sub sign_storage_request {
  declare local var.date STRING;
  declare local var.path STRING;
  declare local var.signature STRING;
  set var.date = now;
  set var.path = "/${bucket}/live" req.url;
  set bereq.url = var.path;
  # Also for a HEAD: Fastly fetches the whole file, and answers from that
  set bereq.http.Host = "storage.googleapis.com";
  set bereq.http.Date = var.date;
  # Otherwise the storage may send another form of a file than the one that was checked
  unset bereq.http.Accept-Encoding;
  set var.signature = digest.hmac_sha1_base64(
    table.lookup(storage_key, "secret", ""),
    "GET" LF LF LF var.date LF var.path
  );
  set bereq.http.Authorization = "AWS " table.lookup(storage_key, "id", "") ":" var.signature;
}

sub vcl_recv {
  # Only who has a token of Fastly may clear files
  set req.http.Fastly-Purge-Requires-Auth = "1";
#FASTLY RECV
  set req.backend = F_storage;
  if (req.method == "FASTLYPURGE") {
    return(lookup);
  }
  # One copy of each file, whatever is added to its address
  set req.url = querystring.remove(req.url);
  if (req.method != "GET" && req.method != "HEAD") {
    error 405 "Method Not Allowed";
  }
  if (!req.http.Fastly-SSL) {
    error 403 "Forbidden";
  }
  if (req.url !~ "^/${UUID}/." || !table.contains(content_types, std.tolower(req.url.ext))) {
    error 404 "Not Found";
  }
  if (req.url ~ {"(?i)(?:/|%2f)(?:[.]|%2e){1,2}(?:/|%2f|$)"}) {
    error 404 "Not Found";
  }
  # Only inside a JIG: never as a page of its own, and never a worker that outlives it.
  if (req.http.Sec-Fetch-Dest == "document" || req.http.Service-Worker) {
    error 403 "Forbidden";
  }

  # None of these are for the storage. The last two would be part of the signature.
  unset req.http.Cookie;
  unset req.http.Authorization;
  unset req.http.Content-Type;
  unset req.http.Content-MD5;

  # Over 20 MB, Fastly may take a file only in parts, and parts can't be compressed. WebAssembly and
  # 3D models gain a lot from that, so they come in parts only on the second try (see vcl_fetch).
  if (table.lookup(content_types, std.tolower(req.url.ext), "") !~ "${COMPRESSES_VCL}"
      || (req.restarts > 0 && std.tolower(req.url.ext) ~ "^(?:wasm|glb)$")) {
    set req.enable_segmented_caching = true;
  }
  return(lookup);
}

sub vcl_hash {
  set req.hash += req.url;
  set req.hash += req.http.host;
#FASTLY HASH
  return(hash);
}

sub vcl_hit {
#FASTLY HIT
  return(deliver);
}

sub vcl_miss {
#FASTLY MISS
  call sign_storage_request;
  return(fetch);
}

sub vcl_pass {
#FASTLY PASS
  call sign_storage_request;
}

sub vcl_fetch {
  declare local var.type STRING;
#FASTLY FETCH
  # Without the right to list files, the storage answers 403 for one that isn't there. The check
  # copies files without an encoding: the storage would send something else than was checked.
  if (beresp.status == 403 || beresp.status == 404 || beresp.http.Content-Encoding
      || beresp.http.x-goog-stored-content-encoding !~ "^(?:identity)?$") {
    error 404 "Not Found";
  }
  if (beresp.status == 416) {
    set beresp.ttl = 0s;
    return(deliver);
  }
  if (beresp.status != 200 && beresp.status != 206) {
    error 503 "Storage";
  }

  # Too big to come in one piece. Compressing it hides that from Fastly, which would break off halfway.
  if (req.restarts == 0 && beresp.status == 200 && std.tolower(req.url.ext) ~ "^(?:wasm|glb)$"
      && std.atoi(beresp.http.Content-Length) > 20000000) {
    restart;
  }

  set var.type = table.lookup(content_types, std.tolower(req.url.ext), "");
  set beresp.http.Content-Type = var.type;
  # To clear a whole package at once
  set beresp.http.Surrogate-Key = regsub(req.url, "^/([^/]+)/.*$", "\\1");
  unset beresp.http.Cache-Control;
  unset beresp.http.Expires;
  unset beresp.http.Vary;
  unset beresp.http.Set-Cookie;
  # A package never changes. A page is short, so that one that is switched off stops soon.
  if (var.type ~ "^text/html") {
    set beresp.ttl = 60s;
  } else {
    set beresp.ttl = 30d;
  }
  set beresp.stale_while_revalidate = 0s;
  set beresp.stale_if_error = 0s;
  if (var.type ~ "${COMPRESSES_VCL}") {
    set beresp.http.Vary = "Accept-Encoding";
    if (beresp.status == 200 && req.http.Accept-Encoding ~ "gzip") {
      set beresp.gzip = true;
    }
  }
  return(deliver);
}

sub vcl_error {
#FASTLY ERROR
  # Once more, in case it was a hiccup
  if (obj.status >= 500 && req.restarts == 0) {
    restart;
  }
  unset obj.http.Content-Type;
  if (obj.status == 404 && table.lookup(content_types, std.tolower(req.url.ext), "") ~ "^text/html"
      && req.url ~ "^/${UUID}/") {
    set obj.http.Content-Type = "text/html; charset=utf-8";
    synthetic ${quote(NOT_AVAILABLE)};
  } else {
    synthetic {""};
  }
  return(deliver);
}

sub vcl_deliver {
  declare local var.id STRING;
#FASTLY DELIVER
  if (req.url ~ "^/(${UUID})/") {
    set var.id = re.group.1;
  } else {
    set var.id = "none";
  }
${policyLines(address).join('\n')}
  if (resp.status != 200 && resp.status != 206 && resp.status != 304) {
    set resp.http.Cache-Control = "no-store";
  } else if (std.tolower(req.url.ext) ~ "^html?$") {
    set resp.http.Cache-Control = "no-store";
  } else {
    set resp.http.Cache-Control = "public, max-age=86400";
  }
  # Browsers would count the time in Fastly as their own
  unset resp.http.Age;
  unset resp.http.Expires;
  unset resp.http.x-goog-generation;
  unset resp.http.x-goog-metageneration;
  unset resp.http.x-goog-hash;
  unset resp.http.x-goog-storage-class;
  unset resp.http.x-goog-stored-content-encoding;
  unset resp.http.x-goog-stored-content-length;
  unset resp.http.x-guploader-uploadid;
  unset resp.http.Server;
  return(deliver);
}

sub vcl_log {
#FASTLY LOG
}
`;
}

module.exports = { makeVcl };

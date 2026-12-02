# Private upload design — 2026-12-02

The selected design keeps the existing encrypted file format, private Drive folder, server-side Google credentials, SHA-256 verification, sequential resumable upload, and explicit private-session expiry. This change addresses measured client work and broken retry identity; it does not claim to improve every network route.

## Findings and decision

1. The old client generated a new encrypted source whenever a user retried a partial upload. New random IVs changed the ciphertext digest, so the old Drive session could not match. The new preparation cache preserves the original source and SHA-256 for the same selected File, file ID, vault, and non-exportable key while the page remains open. A changed File or key cannot reuse that preparation.
2. Hash preparation previously read/encrypted the whole source, then transmission re-read/encrypted it. Where supported and quota permits, hash preparation now also writes the same ciphertext into temporary OPFS storage. Transmission reads those encrypted bytes, retaining the original format and server verification. No plaintext, password, recovery secret, key, or resumable-session URI is written to this cache.
3. Cache eligibility: encrypted size 8–256 MiB, at most 256 MiB per page, free browser quota at least twice the encrypted size plus 64 MiB. Up to four preparations are retained. Larger files, older browsers, low quota, and disk failures use the original bounded-memory encrypted source. Disk staging is a compatibility-dependent optimization, not a requirement for upload.
4. Success, queue replacement, eviction, and page exit release temporary ciphertext. Paused/retriable tasks may retain it while that page is open. A browser crash can leave ciphertext; the next eligible preparation removes entries older than 24 hours in this dedicated cache directory. Cache entries are not backups and cannot resume after closing the page because neither the key nor selected plaintext File is persisted.
5. Resuming a matching server upload now avoids an unnecessary Drive file-list query and returns `needsProbe`. The client probes the actual server acknowledgement before sending, rather than trusting a possibly stale local offset.
6. Existing 1–4 MiB adaptive transfers remain. Non-final transfers obey Drive's 256 KiB granularity. A single resumable session has one writer. Failed or uncertain requests probe before resend. Authentication failures pause the queue. No parallel chunks or cross-tab writers are introduced.

## Alternatives considered

- **Split one file into distributed objects:** would add a different manifest/storage format, increase Drive object and quota usage, and require coordinated changes to preview/download/delete/recovery. Drive's existing resumable protocol advances from acknowledged offsets. This redesign has no demonstrated benefit for this phone/network and is not selected.
- **Parallel independent files:** potentially useful on some desktop connections, but shares the same phone bandwidth and increases encryption, memory, and save-conflict pressure. The current global cancellation/progress model is single-upload. No actual phone benchmark justifies changing that model now.
- **Browser-to-Drive direct upload:** could remove a proxy hop. However session URI handling, cross-origin requests, network reachability, and expiry/revocation behavior must be validated before production use. This release does not expose Google bearer tokens or resumable session URLs to the browser.
- **Persistent background uploads:** browser background-fetch support is not universal and cannot guarantee uploads continue when a mobile browser is suspended. No such promise is made.
- **Defer checksum until after streaming:** could remove initial hash preparation but changes the server publication protocol and final integrity handshake. The current approach preserves existing verification and can be rolled back without migrating files.

## Evidence and limits

Synthetic data only; no user files were opened or modified.

- Baseline: a generated 16 MiB Blob required 16 plaintext chunk reads during hash preparation and another 16 during transmission. Reconstructing the encrypted source for manual retry produced a different SHA-256.
- Real Chromium browser OPFS test: generated 16 MiB; 16 plaintext reads total through preparation/transmission; one hash pass; identical ciphertext/hash on retry; zero temporary files after cleanup. Preparation took 333 ms on the test computer. This timing is not a phone or network speed measurement.
- Unit coverage: full decryption equality; retry source/hash identity; same-ID changed File/key separation; success/cancel cleanup; storage quota, unsupported writer, write and close failures; hash reuse; authoritative resume offset; existing upload stop, bounded retry, private auth/visitor denial, conflict protection, playback ranges, and download-question gate.
- Real iPhone/Safari throughput and end-to-end upload/playback speed remain unmeasured. The previously deployed server encrypted-file metadata cache and bounded video range batching remain in place, but no universal speedup factor is claimed.

## Primary references

- Google Drive resumable upload, acknowledged offsets, recovery and chunk granularity: https://developers.google.com/workspace/drive/api/guides/manage-uploads
- Google Drive file checksum: https://developers.google.com/workspace/drive/api/reference/rest/v3/files
- Google Drive API errors and backoff: https://developers.google.com/workspace/drive/api/guides/handle-errors
- Cloudflare Worker request, memory and CPU limits: https://developers.cloudflare.com/workers/platform/limits/
- Browser file writer compatibility and failures: https://developer.mozilla.org/en-US/docs/Web/API/FileSystemFileHandle/createWritable
- Background Fetch limitations: https://developer.mozilla.org/en-US/docs/Web/API/Background_Fetch_API

# Lost & Paired
![Status: alpha](https://img.shields.io/badge/status-alpha-294958)

A device-local return desk for matching lost reports to found items without publishing their identifying details. [Open the desk](https://bhav1212.github.io/lost-and-paired/).

![Invented intake records ranked for a staff review](docs/demo.png)
## Problem and features
Public galleries can reveal the details staff need to verify a claim. File lost/found tickets, optionally estimate colour from an item-only photo, compare eligible candidates using category, dates, area and description overlap, and record a return only after independent ownership verification. A shareable enquiry slip excludes private notes, colour, location and detailed descriptions.
## Quickstart
Use the live app or `npm ci && npm run dev` with Node 22.18+. File a found ticket and a separate lost report. Review the matching reasons and ask for an undisclosed feature **before** showing the private verification panel. An enquiry slip or a high ranking never establishes ownership.
## Configuration and privacy
No account, server-side inventory, telemetry or keys. Records stay in tab memory by default. To retain them, export a passphrase-encrypted archive (Web Crypto AES-GCM, PBKDF2-SHA256 with a fresh salt); there is no password recovery. A photo is reduced to an editable coarse colour estimate; pixels are not archived. Do not enter contact information or upload faces, identification documents or sensitive valuables. Use only a trusted workstation; the static app provides no staff authentication or multi-user access control.
## Architecture
```mermaid
flowchart LR
  Intake --> LocalTickets --> Ranking --> HumanReview --> Return
  LocalTickets --> EncryptedArchive
```
## Roadmap
Operator-defined retention policies and staff-managed multi-device service.
## Contributing and license
[Contributing](CONTRIBUTING.md) · [MIT](LICENSE).

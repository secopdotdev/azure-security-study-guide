---
title: "Data, Storage & Key Management — Full Guide"
aliases:
  - "30-Data-Storage-KeyVault"
  - "Data Storage & Key Management — Full Guide"
  - "Unit 3 — Data, Storage & Key Management"
tags:
  - az500
  - sc100
  - full-guide
  - key-vault
  - managed-hsm
  - storage
  - encryption
  - tde
  - always-encrypted
  - byok
  - cmk
  - immutable-storage
  - defender-for-storage
  - defender-for-databases
tier: full
unit: data-storage-keyvault
exam_weighting: "AZ-500: 6 topics · SC-100: 4 topics"
prereqs: [identity-access-foundations]
---

# Data, Storage & Key Management — Full Guide

> **Unit 3 of 8.** The comprehensive full-coverage note for *Data, Storage & Key Management (Key Vault, BYOK, TDE/Always Encrypted, immutable storage, DB protection)*.
> **Companion notes:** quick recall in [[01-Cheat-Sheet#2 Data, Storage & Key Management|the cheat-sheet section]] · the highest-yield concepts in [[02-High-ROI-Explanations#Unit 3 — Data, Storage & Key Management|the High-ROI entry]] · date-sensitive facts, glossary, and the objective index in [[99-Appendix]].
> **Prerequisite:** [[01-identity-access-foundations|Identity, Access & Privileged Access]] — Azure RBAC, role assignments, managed identities, service principals, PIM, Conditional Access. Referenced here, **not** re-taught.

> [!abstract] The organizing axis
> This is the **data-at-rest control plane**. It consolidates every Azure Storage and Azure SQL data-protection control with **Azure Key Vault / Managed HSM** key, secret, and certificate management, and maps each **AZ-500 _operate_** task onto the **SC-100 _design_** decision for the same concept. **AZ-500 turns the knob; SC-100 decides which knob exists, where it belongs, and why.** Identity/RBAC mechanics are a hard prerequisite ([[01-identity-access-foundations|Identity, Access & Privileged Access]]); disk encryption (ADE, encryption-at-host, confidential disk) belongs to [[04-secure-compute-containers|Secure Compute, Containers & Endpoints]] and is referenced here only where Key Vault keys feed it.

> [!tip] The exam spine — read this first
> - **AZ-500 = configure/operate the control.** Assign the role, flip the switch, set the SAS, enable the Defender plan.
> - **SC-100 = choose _which_ control, _where_, and _why_** — designed across SQL / Synapse / Cosmos / Storage at scale.
> - **BYOK / CMK is only meaningful applied to the thing it encrypts** (Storage, SQL, disk). The key in Key Vault is the hub; the encryption it serves is the spoke.
> - **Identity is the only hard prerequisite:** every authorization decision here resolves through Azure RBAC, managed identities, or Entra authentication — all taught in [[01-identity-access-foundations|Identity, Access & Privileged Access]].

---

## Part A — The encryption foundation (read this before anything else)

Every data-protection feature in this unit is an instance of one pattern: **envelope encryption**. A fast symmetric **Data Encryption Key (DEK)** encrypts the actual bytes; a **Key Encryption Key (KEK)** *wraps* (envelopes) the DEK. Rotating or revoking the KEK is cheap (you only re-wrap the small DEK); re-encrypting all the data is not. Only three knobs vary:

1. **Who owns the KEK** — Microsoft (MMK / platform-managed key) vs you (CMK / BYOK).
2. **Where the data is in its lifecycle** — at rest, in transit, or in use.
3. **How many independent layers** — single (service) vs double (infrastructure) encryption.

### A.1 Microsoft-managed vs customer-managed keys (CMK / BYOK)

- **Microsoft-managed keys (MMK / platform-managed keys, PMK)** — the default, zero-config option; Microsoft handles rotation per its compliance obligations. You have no audit trail of, or control over, that rotation.
- **Customer-managed keys (CMK)** — you generate and own the KEK in **Azure Key Vault** or **Managed HSM**. Benefits: full key-lifecycle control (create, rotate, revoke, delete), auditability, separation of duties between key custodians and data owners, and a *kill-switch* — revoking the key makes the DEK un-unwrappable, so the data becomes inaccessible while remaining encrypted.
- **BYOK (Bring Your Own Key)** is a *subset* of CMK: you generate the key in an **on-premises HSM** and securely *import* it into Key Vault / Managed HSM (the key material is transferred wrapped, never exposed in the clear). Once imported it behaves like any other CMK.

> [!note] CMK vs BYOK — the precise distinction
> **CMK** = the customer manages the key lifecycle in Key Vault / Managed HSM. **BYOK** = the customer *imports* an externally-generated (on-prem HSM) key and then uses it as a CMK. BYOK is a way of *populating* a CMK, not a separate feature. The terms are often used interchangeably; the exam cares that you know BYOK implies externally-originated key material.

### A.2 Single vs double (infrastructure) encryption

- **Service-level encryption (SSE)** is the always-on first layer (AES-256, FIPS 140-2). Its KEK may be MMK or CMK.
- **Infrastructure-level encryption** is an optional **second** layer using a **different algorithm** and a **separate, always-Microsoft-managed** key. The two at-rest layers use **separate keys from independent key hierarchies, managed by different operators** — for Azure Storage you control the service-level key while Microsoft controls the infrastructure-level key. It defends against the scenario where one algorithm or key is compromised.

> [!warning] CMK ≠ double encryption — different axes
> **CMK** answers *who holds the key*. **Double encryption** answers *how many layers*. They are orthogonal:
> - Storage + CMK = **one** layer (just your key).
> - Storage + infrastructure encryption = **two** layers, but the second is Microsoft's key.
> - Storage + CMK + infrastructure encryption = **two** layers, one of which is yours.
> - **Cosmos DB + CMK = automatically two layers** (MMK + CMK) — but only on the main transactional store, **not** on Synapse Link or continuous-backup (PITR) tiers.
> - **Managed disks**: "double encryption at rest with platform- and customer-managed keys" is an explicit disk option, **not supported on Ultra Disks or Premium SSD v2** (disk encryption itself lives in [[04-secure-compute-containers|Secure Compute, Containers & Endpoints]]).

> [!warning] Creation-time only (Storage)
> For Azure Storage, **infrastructure (double) encryption must be enabled when the account or encryption scope is created** (e.g., the `--require-infrastructure-encryption` flag) and **cannot be added afterward**. The encryption-scope infrastructure setting is immutable after the scope is created. Microsoft positions infrastructure encryption as being for **specific compliance requirements**; for most workloads SSE alone is cryptographically sufficient.

---

## Part B — Azure Key Vault & Managed HSM

Key Vault is the keystone of this unit: it stores the **keys** (CMK/BYOK for Storage, SQL TDE, disks, Cosmos), the **secrets** (connection strings, passwords, API keys), and the **certificates** that every other control consumes.

### B.1 Choosing the vault — Key Vault vs Managed HSM

| Dimension | Key Vault (Standard) | Key Vault (Premium) | Managed HSM |
|---|---|---|---|
| Key protection | Software | HSM-backed | HSM-backed |
| FIPS validation | 140-2 Level 1 | 140-2 Level 2 | **140-3 Level 3** |
| Tenancy | Multi-tenant | Multi-tenant | **Single-tenant, dedicated cluster** |
| Security domain | n/a | n/a | Customer-specific; cryptographically isolates the cluster |
| Control-plane authz | Azure RBAC | Azure RBAC | Azure RBAC |
| Data-plane authz | **Azure RBAC or access policy** | Azure RBAC or access policy | **Managed HSM local RBAC only** |
| Best for | General secrets/keys/certs | HSM-backed keys, moderate compliance | Strict compliance, full HSM custody, isolation |

> [!warning] Managed HSM Security Domain
> With Managed HSM you own the **Security Domain** — the cryptographic blob that defines the HSM and allows recovery. **Lose the Security Domain and Microsoft cannot recover your keys.** Premium Key Vault = Microsoft manages availability; Managed HSM = *you* own the recovery responsibility.

> [!note] SC-100 design cue
> Choose **Managed HSM** when you need FIPS 140-3 Level 3, single-tenancy, a customer-controlled security domain, or local-RBAC isolation that even a subscription owner cannot override. Otherwise standard/premium Key Vault.

### B.2 The two planes — the central, most-tested concept

Every Key Vault operation falls into exactly one of two authorization planes:

- **Control (management) plane** (`management.azure.com`) — manage the vault *resource*: create/delete, configure networking, set the permission model, read properties. **Always Azure RBAC**, scoped at management group → subscription → resource group → vault.
- **Data plane** (`<vault>.vault.azure.net`, or `<hsm>.managedhsm.azure.net`) — actually *use* the contents: get/wrap/unwrap keys, read/write secrets, manage certificates.

**The Key Vault data plane has two authorization models — you pick one per vault:**

1. **Azure RBAC (recommended)** — data-plane roles such as `Key Vault Administrator`, `Key Vault Secrets User`, `Key Vault Crypto Officer`, `Key Vault Certificates Officer`. Centralized, auditable, supports **deny assignments** and **PIM** just-in-time elevation. Crucially, only **Owner** / **User Access Administrator** can grant permissions — separating *who administers* from *who uses*.
2. **Vault access policy (legacy)** — assign granular get/list/set/delete permissions per object type directly to a principal at vault scope. No deny, no per-object scope.

> [!example] Why the two-plane split is exam-critical — the access-policy escalation
> A developer is given **Contributor** on a resource group to deploy apps. Under the **access-policy** model, Contributor includes `Microsoft.KeyVault/vaults/write`, so the developer can simply *edit the vault's access policy and grant themselves* Get-Secret — reading every production secret with zero data-plane permission originally intended. Switching the vault to the **Azure RBAC** model closes this: `Contributor` alone does **not** include `Key Vault Secrets User`, and only Owner / User Access Administrator can hand out data-plane roles. This is *separation of security duties from administration* — exactly the design decision SC-100 rewards. Walkthrough: [[02-High-ROI-Explanations#Unit 3 — Data, Storage & Key Management|High-ROI #2]].

> [!note] Managed HSM sharpens the distinction
> Managed HSM uses **Managed HSM local RBAC** (enforced *inside* the HSM) for the data plane. Scopes: `/` or `/keys` (whole HSM) and `/keys/<name>` (one key, all versions). Built-in roles include `Managed HSM Administrator`, `Managed HSM Crypto Officer`, `Managed HSM Crypto User`. **Granting control-plane (Azure RBAC) access does NOT grant data-plane access — by design.** Even a subscription owner cannot read keys unless they are a data-plane administrator. Combine with **PIM** for just-in-time admin activation.

> [!info] Documented access-policy exception
> A vault uses **one model at a time**, and Azure Policy *"Azure Key Vault should use RBAC permission model"* drives migration to the recommended model. A few services historically *require* the access-policy model (for example, **Azure Firewall Premium** TLS-inspection certificate integration uses access policy with Secret Get/List on the firewall's managed identity). This is a documented exception, not a reason to default to access policy.

### B.3 Managing keys, secrets, and certificates

- **Keys** — RSA / RSA-HSM / EC / oct-HSM. Operations: encrypt/decrypt, wrap/unwrap, sign/verify. Consumed as TDE protectors and Storage/Disk/Cosmos CMKs. Keys are **automatically versioned**.
- **Secrets** — arbitrary values up to 25 KB (connection strings, passwords, API keys). Apps fetch them via managed identity — **never embed secrets in code or config** (cross-ref the workload-identity pattern in [[01-identity-access-foundations|Identity, Access & Privileged Access]]).
- **Certificates** — managed lifecycle with an issuer (an integrated CA such as DigiCert/GlobalSign, or self-signed); supports auto-enrollment and auto-renewal.

### B.4 Recovery — soft-delete & purge protection

- **Soft-delete is always on for vaults created after 2019-09-01 and cannot be disabled once enabled.** Retention is **7–90 days (default 90)**, **chosen at vault creation and immutable thereafter**. Deleted vaults/objects are recoverable; **vault names are globally unique**, so a soft-deleted name cannot be reused until purged or expired. Note: recovering a soft-deleted vault does **not** restore integrated services (RBAC assignments, Event Grid subscriptions) — recreate them.
- **Purge protection is opt-in**, **requires soft delete first**, and **once enabled cannot be disabled or overridden by anyone — including Microsoft.** No purge is possible until the retention period elapses. This is the anti-ransomware control for keys, and it is **frequently required**: **Storage CMK requires purge protection** to prevent data loss. The tradeoff is irreversibility — it also blocks legitimate immediate reuse of a name.
- **Purge** (permanent delete during retention) requires the **`Key Vault Purge Operator`** role or subscription-owner privileges.
- **Managed HSM** uses the same model; its soft-delete retention is **7–90 days (default 90), set at HSM creation and not changeable**, and **soft-deleted Managed HSM resources continue to incur billing until purged**.
- Enforce both with Azure Policy (*"Key vaults should have soft delete enabled"* / *"...deletion protection enabled"*, deployIfNotExists).

> [!example] Anti-ransomware for keys
> An attacker with compromised admin rights tries to delete the CMK that encrypts Storage and SQL — destroying the data by destroying the key. **Soft-delete** keeps the deleted key recoverable; **purge protection** blocks the permanent purge until retention elapses, so the destruction cannot be finalized. This ties into the ransomware-resiliency strategy in [[08-architecture-strategy-capstone|the Capstone unit]].

### B.5 Backup & recovery — distinct from soft-delete

> [!warning] Backup ≠ soft-delete — a different mechanism
> `az keyvault key|secret|certificate backup` downloads the object as an **encrypted blob** that **cannot be decrypted outside Azure** and can be **restored only into a vault in the same Azure subscription AND the same Azure geography**. There is **no whole-vault backup** — keys, secrets, and certificates are backed up **individually**. A **restored key is fully independent of the original**, so a leaked backup restored elsewhere is a genuine exposure. **Restrict the `backup` permission** to identities that truly need it — this is what protecting backups means here.

### B.6 Key rotation

- Configure an **auto-rotation policy per key**: an expiry (`ExpiresIn`, e.g. 720 days) plus a `Rotate` lifetime action (e.g. after 540 days) that auto-creates a new key version; **Rotate Now** triggers an on-demand rotation. Auto-rotation creates a new version with **no downtime** — old versions remain so existing ciphertext can still be unwrapped.
- Requires the **`Key Vault Crypto Officer`** role (or the equivalent rotation permissions under the access-policy model).
- **Best practice: rotate at least every two years**, more often per compliance. Azure Policy *"Keys should have a rotation policy…"* audits compliance.
- Auto-rotation enables **end-to-end, zero-touch CMK rotation** for consuming services (Storage, SQL). Consuming services may take **1–24 hours** to pick up a new key version.
- **Certificates** auto-renew via the issuer policy. **Secrets** have no native auto-rotate — use the **Azure Functions + Event Grid** pattern (single-credential, or dual-credential for zero-downtime rotation of resources with two key sets, e.g. storage account keys).

### B.7 Network settings

- **Firewall** — default allow-all; restrict to **selected virtual networks (service endpoints)** and **IP ranges**. *"Allow trusted Microsoft services to bypass this firewall"* lets first-party services (Storage CMK, SQL TDE, Azure Firewall, etc.) reach the vault.
- **Private Link / private endpoint** — give the vault a private IP in your VNet (private DNS zone `privatelink.vaultcore.azure.net`), removing the public endpoint. Preferred over firewall for production. Networking primitives themselves live in [[02-secure-networking|Secure Networking & Edge Protection]].
- **Disable public network access** — the hardest posture; vault reachable only via private endpoint. Enforceable via Azure Policy *"Azure Key Vault should disable public network access."*
- All data/management/auth traffic is HTTPS on **443** (occasional **80** for CRL retrieval). Monitor with **Microsoft Defender for Key Vault** + Sentinel for anomalous access (see [[05-posture-governance-defender-cloud|Posture & Governance]] and [[06-secops-siem-xdr-soar|Security Operations]]).

### B.8 AZ-500 (operate) ↔ SC-100 (architect) — Key Vault

| | **AZ-500 — operate** | **SC-100 — architect** |
|---|---|---|
| Permission model | Choose RBAC vs access policy; assign least-privilege roles | Standardize on **RBAC + PIM** across every landing-zone vault |
| Recovery | Enable purge protection; back up objects; restrict `backup` | Mandate purge protection for any CMK protecting production data |
| Network | Set firewall / private endpoint / trusted-services bypass | Design private-endpoint-only vault topology per landing zone |
| Rotation | Create per-key rotation policies | Design rotation cadence that flows end-to-end to consumers |
| Tier | Provision Standard / Premium / Managed HSM | Choose **Premium vs Managed HSM** by sovereignty / key-custody need |

---

## Part C — Azure Storage

### C.1 Access control / authorization (three mechanisms, ranked)

A request to a storage account is authorized by one of:

1. **Microsoft Entra ID (OAuth) + Azure RBAC (preferred)** — data roles such as `Storage Blob Data Reader/Contributor/Owner` and the `Storage File Data SMB Share` roles (plus ABAC conditions on blobs). No keys to leak; integrates with PIM and Conditional Access.
2. **Shared Access Signature (SAS)** — scoped, time-limited tokens, distinguished by *what signs them*:
   - **User-delegation SAS (best)** — signed by an **Entra-ID-issued** key, **Blob only**; revoked by revoking the delegation key; no account secret is shared.
   - **Service SAS** — signed by the **account key**; one service; can bind to a **stored access policy** for server-side revocation.
   - **Account SAS** — signed by the **account key**; spans services; broadest blast radius if leaked.
3. **Shared Key (account access keys)** — **full account access**. Two keys (**key1 / key2**) exist so you can rotate with zero downtime (serve on key2 while key1 rolls). **Disable where possible**; if used, rotate regularly and store in Key Vault.

Additional hardening: turn **off anonymous public blob access** (default off on new accounts), require **HTTPS-only** (`supportsHttpsTrafficOnly`), and set a **minimum TLS version**.

> [!example] Kill Shared Key, prefer Entra + user-delegation SAS
> A leaked **account SAS** URL grants an outsider months of blob access with no identity attached and no easy revocation (you'd have to rotate the account key). Account and service SAS are signed by the all-powerful account key; the **user-delegation SAS** (Blob only) is signed by an Entra-issued key and revoked by revoking that delegation key. Setting **`allowSharedKeyAccess=false`** rejects all Shared-Key-authorized requests (account *and* service SAS) while **user-delegation SAS still works** (it is Entra-signed) — and is the **prerequisite for applying Conditional Access to the storage account**.

### C.2 Managing storage account access keys

- Keep two keys so you can **rotate without downtime**: switch clients to key2, regenerate key1, switch back. Automate via the Key Vault dual-credential rotation pattern (§B.6).
- Prefer eliminating keys entirely (Entra RBAC / user-delegation SAS). **Defender for Storage** specifically flags suspicious activity from **entities with no identity** using leaked / over-permissive SAS (§C.7).

### C.3 Access to Azure Files

Azure Files supports **identity-based SMB authentication** via exactly **one** identity source per storage account (it applies to all shares in the account), enforced with share-level Azure RBAC roles plus NTFS ACLs:

- **On-premises AD DS** — the storage account is domain-joined; requires Entra Connect sync of identities.
- **Microsoft Entra Domain Services** — managed domain.
- **Microsoft Entra Kerberos** — for hybrid (and cloud-only) identities, using AES-256.

The fallback is the **storage account key** (full access). For Files over REST, **SAS** is used; for SMB, **Kerberos**. Tools: SMB mount, REST, AzCopy, Azure File Sync.

### C.4 Access to Azure Blob Storage

Entra RBAC, SAS, Shared Key, or anonymous (discouraged). Choose by caller type: apps → managed identity + RBAC; external partners → user-delegation SAS; **never anonymous for sensitive data**.

### C.5 Data-threat protection (soft delete, versioning, immutable / WORM)

These defend against the **ransomware / accidental-deletion / tamper** threat — a top SC-100 priority (ransomware resilience). **Enable blob soft delete first**, before applying immutability.

- **Soft delete** — at **blob and container** level; deleted data recoverable within a retention window (a recycle bin).
- **Versioning** — automatically preserves the prior state on each overwrite/delete; protects against malicious *overwrite*, not just delete.
- **Point-in-time restore (PITR)** — rolls a block-blob container back to an earlier moment; **requires versioning + change feed + soft delete**; **incompatible with version-level WORM and last-access tracking**.
- **Azure Backup for blobs/files** — operational and vaulted tiers via a Recovery Services vault (see [[08-architecture-strategy-capstone|the Capstone (BCDR) unit]]).
- **Immutable storage (WORM)** — the strong tamper/ransomware guarantee:

| | **Time-based retention** | **Legal hold** |
|---|---|---|
| Effect | Create + read, but no modify/delete for an interval | Immutable until explicitly cleared |
| Interval | Min **1 day**, max **146,000 days (400 years)** | N/A |
| Compliance | **Lock** the policy → SEC 17a-4(f) compliant, irreversible | — |

  - **Container-level WORM** — policy at container scope only; **no prerequisite**.
  - **Version-level WORM** — policy at **account / container / version**; **requires blob versioning**; precedence Version → Container → Account; **not supported on hierarchical-namespace (ADLS Gen2) accounts**, nor on accounts with **NFS 3.0 or SFTP** enabled; incompatible with PITR and last-access tracking.
  - **Unlocked vs locked:** a new time-based policy is **unlocked for testing and provides NO delete protection**; **locking** makes it compliant with **SEC 17a-4(f), FINRA 4511, and CFTC 1.31** (validated by Cohasset Associates) and is **irreversible** (it can only be extended).
  - **Limit:** 10,000 containers per account with unique time-based policies (an account-level policy can exceed that via inheritance).
  - Pair **immutable + soft delete + versioning** for a ransomware-resilient backup target.

> [!example] A tamper-proof, ransomware-proof data vault
> A SOC must retain SQL audit logs (or trade records) tamper-proof for 7 years to satisfy **SEC 17a-4(f)**. Write to a blob container with a **version-level WORM time-based retention of 7 years**, then **lock** it: even a global admin cannot delete those blobs before expiry. While **unlocked**, the policy is for testing only and gives no protection. Layer **soft delete + versioning + immutability** so that even an attacker holding account keys cannot silently overwrite or purge the data. (Because SQL audit *appends*, also set the storage account's **"Allow protected append writes"** — see §D.5.)

### C.6 Encryption at rest, in transit

- **Storage Service Encryption (SSE)** — **always on**, **256-bit AES**, **FIPS 140-2 compliant**, **cannot be disabled**, MMK by default.
- **Customer-managed keys (CMK)** — key in **Key Vault or Managed HSM**; the account's **managed identity** (system- or user-assigned) needs **`wrapkey`, `unwrapkey`, `get`**, and the vault needs **purge protection**.
  - **Blob and Files are always CMK-protected** once CMK is configured.
  - **Queue and Table** are CMK-protected **only if** the account was created with an **account-scoped encryption key** (a creation-time decision).
  - Use an **encryption scope** for per-container/blob CMK granularity. Cross-tenant CMK is supported (ISV scenario). Azure Policy can require CMK.
- **Infrastructure (double) encryption** — second 256-bit AES layer, separate Microsoft-managed key, different algorithm — **enable at account or scope creation only** (§A.2).
- **In transit:** *"Require secure transfer"* forces HTTPS; set a **minimum TLS version**.

> [!example] Encryption at the right altitude
> "Our data is already encrypted at rest — why add anything?" **SSE** (always on) covers stolen-disk scenarios. **CMK/BYOK** adds *key custody*: the key lives in your vault and revoking it instantly cuts access (compliance + kill-switch) — but it is still **one layer**. **Infrastructure encryption** adds a *second* layer with a separate algorithm/key — but only at creation time, and only where compliance demands it. Each layer answers a different threat; you don't stack them blindly. **SC-100** decides *whether* this workload's compliance regime actually requires double encryption, or whether single-layer CMK suffices.

### C.7 Microsoft Defender for Storage (detective layer)

Encryption and immutability are *preventive*; Defender is *detective*. **Agentless**, enabled at **subscription** scope (auto-covers existing + new accounts, with opt-out) or per-resource; protects Blob, Files, Data Lake; **no diagnostic/resource logs required**.

- **Activity monitoring** — ML + Microsoft Threat Intelligence detect anomalous access, exfiltration, malicious IPs/Tor, and **suspicious SAS use by entities with no identity** (leaked / over-permissive SAS).
- **Malware scanning** — Microsoft Defender Antivirus; **on-upload** (scans each blob as written) and **on-demand**; **billed per GB scanned**.
- **Sensitive data threat detection** — integrates **Microsoft Purview sensitive-information types & labels** to prioritize alerts on the data that actually matters (toggle at no extra cost).
- The current plan supersedes **Defender for Storage (classic)** — migrate for malware scanning + sensitive-data detection.

### C.8 AZ-500 (operate) ↔ SC-100 (architect) — Storage

| | **AZ-500 — operate** | **SC-100 — architect** |
|---|---|---|
| Access | Manage keys, choose SAS type, disable Shared Key | Design **Entra-first** access (managed identities, Shared Key off) |
| Network | Configure firewall / private endpoints | Design private-endpoint isolation |
| Data protection | Enable soft delete / versioning / immutable WORM | Design immutable WORM for regulated retention + ransomware resilience |
| Encryption | Enable CMK / infrastructure encryption | Choose **which** layers per workload threat model |
| Detection | Enable Defender for Storage | Include it as the data-plane workload-protection layer |

---

## Part D — Azure SQL, SQL Managed Instance, Synapse & Cosmos DB

### D.1 Microsoft Entra database authentication

- **Microsoft Entra authentication (recommended)** — centralized identity, SSO, **MFA**, Conditional Access, no password proliferation, single-place rotation, group-based access. Identities can be users, groups, service principals, or **managed identities** (the recommended app pattern).
- **SQL authentication** — username/password. **Windows authentication is not supported** in Azure SQL Database.
- **Critical nuance:** Entra auth for Azure SQL **does NOT integrate with Azure RBAC.** You must create the identity as a **database principal** — `CREATE LOGIN ... FROM EXTERNAL PROVIDER` (server principal) or `CREATE USER ... FROM EXTERNAL PROVIDER` (contained user). The `SQL Server Contributor` / `SQL DB Contributor` Azure roles govern **management-plane** operations, *not* database connectivity.
- **Prerequisite:** set a **Microsoft Entra admin** on the logical server, then create the contained DB users. Enabling this is the AZ-500 task.

### D.2 Database auditing

- Tracks DB events; destinations are **Azure Storage account**, **Log Analytics workspace**, or **Event Hubs** (you can target multiple). Configurable at **server level** (applies to all DBs) or **database level**. Feeds **Microsoft Sentinel** for hunting (see [[06-secops-siem-xdr-soar|Security Operations]]).
- **Storage-destination auth:** use **Managed Identity** (system- or user-assigned) — Microsoft warns **against storage access keys** (compromise risk).
- **Default retention = 0 (unlimited).** Changing it only affects logs written after the change.
- **Entra failed logins do NOT appear in the SQL audit log** — they are recorded in the **Microsoft Entra admin center**. (Successful logins are audited in both; the gateway rejects bad Entra credentials before the DB is reached.) When targeting Log Analytics / Event Hubs, a diagnostic-settings resource is auto-created — if deleted, **auditing fails silently**; alert on its deletion.
- **Immutable audit logs:** write to a WORM container with **"Allow protected append writes"** set to **Append blobs** or **Block and append blobs** (the **None** option is unsupported), and the **storage retention must be shorter than the SQL Auditing retention**.

### D.3 Transparent Data Encryption (TDE) — encryption at rest

Encrypts the **whole database at rest** (data + log + backups) transparently with AES, via the **Database Encryption Key (DEK)**. **On by default for newly created Azure SQL databases.** Applies to **Azure SQL Database, SQL Managed Instance, and Azure Synapse Analytics dedicated SQL pools**. Protects against offline theft of files/backups; the service itself *can* read plaintext (it is at-rest only). Two models:

- **Service-managed** — the DEK is protected by a built-in server certificate (AES-256) that Microsoft rotates.
- **Customer-managed (CMK / BYOK)** — the **TDE protector**, a customer-managed **asymmetric (RSA 2048+)** key in **Key Vault or Managed HSM**, wraps the DEK and never leaves the vault. The logical server's **managed identity** (system- or user-assigned) needs **Get / WrapKey / UnwrapKey** on the vault. Configurable at **server level (inherited by all DBs)** or **per database** (enables ISV/multi-tenant, even cross-tenant, key isolation).

> [!info] TDE operational facts
> Switching service-managed → customer-managed re-encrypts **only the DEK** — a fast, **online, no-downtime** operation; database *files* are not re-encrypted. **Revoking the key vault permissions makes the database inaccessible** while all data stays encrypted (a deliberate kill-switch). If a server is configured with CMK, an individual DB on it cannot revert to a service-managed key.

### D.4 Always Encrypted (AE) — encryption in use (client-side)

**Column-level** encryption performed by the **client driver**; the **encryption key is never exposed to the SQL engine**, so DBAs, cloud operators, and anyone server-side see only ciphertext. Two-key hierarchy: a **Column Encryption Key (CEK)** encrypts the data, and a **Column Master Key (CMK)** wraps the CEK and lives in **Azure Key Vault or the Windows Certificate Store**.

- **Deterministic** encryption — same plaintext → same ciphertext; supports **equality, joins, grouping, indexing**, but **leaks value patterns**.
- **Randomized** encryption — **stronger**; **no server-side operations** without enclaves.
- **Always Encrypted with secure enclaves** — a trusted execution region inside the engine that can handle keys, enabling **range / `LIKE` / pattern / sort** queries and **in-place encryption/re-encryption** without exporting data. (Enclave operations require randomized encryption and compatibility level 160+.)

| Enclave | Type | Availability | Notes |
|---|---|---|---|
| **VBS** | Software (Virtualization-Based Security) | **All Azure SQL Database offerings** | Set `preferredEnclaveType=VBS` |
| **Intel SGX** | Hardware | **DC-series only** | **Max 40 cores, no serverless**; attestation via Azure Attestation |

> [!example] TDE vs Always Encrypted — the most-tested SQL distinction
> Two requirements: (a) if someone steals the backup files they get nothing; (b) the DBA must never see customers' national ID numbers. **(a) is TDE** — transparent, whole-database, at-rest, on by default; but the DBA still sees plaintext through normal queries (use customer-managed TDE/BYOK for *key custody*, not to hide from the DBA). **(b) is Always Encrypted** — column-level, keys (CMK → CEK) the SQL engine never sees, so even the DBA cannot decrypt. Choose **deterministic** for equality/joins (accepting pattern leakage), **randomized** for strength, add **secure enclaves** for rich queries. **Recommend Always Encrypted when you must protect data from the platform itself / privileged insiders** (PII, PCI card numbers, national IDs).
> *Caching gotcha (multi-tenant apps):* drivers cache plaintext CEKs per application, so a second user can hit a cached key without a fresh authorization check — disable CEK caching for true per-user isolation (at a performance cost).

### D.5 Dynamic Data Masking (DDM) — obfuscation on read

A **policy-based presentation-layer** feature: masks designated columns in **query result sets** for non-privileged users; **the stored data is unchanged** — it is **NOT encryption**. Mask functions: **default** (full), **email**, **random** (numeric), **custom string** (partial). Applies to Azure SQL Database, SQL Managed Instance, **Synapse dedicated pools**, and Fabric SQL.

> [!warning] DDM is NOT a security boundary
> - **Does not protect against high-privilege users** (`db_owner`, `CONTROL`/`CONTROL SERVER`, sysadmin) or holders of `UNMASK` — they see plaintext.
> - **Cannot prevent inference / brute-force** via ad-hoc queries (best practice: deny ad-hoc query rights to masked-data users).
> - **Cannot coexist with Always Encrypted on the same column** — you choose encryption-in-use *or* masking per column. Also cannot be applied to **FILESTREAM, COLUMN_SET / sparse-set, computed, FULLTEXT-key, or PolyBase external-table** columns.
> - Use DDM **alongside** Always Encrypted / Row-Level Security / auditing / RBAC — **never as a substitute**.

### D.6 Data Discovery & Classification

Built into **Azure SQL Database, SQL Managed Instance, and Synapse** — discovers and **labels** sensitive columns and computes real-time result-set sensitivity for auditing. This is the **Azure-data flavor**; Microsoft 365 sensitivity labels / DLP and the broader **Purview Data Map** belong to the governance unit ([[05-posture-governance-defender-cloud|Posture & Governance]]). SC-100 drives the *controls* (DDM, AE, auditing) from these classification labels.

### D.7 Synapse & Cosmos DB specifics (SC-100 breadth)

- **Synapse** — TDE (service- or customer-managed) on dedicated SQL pools; DDM supported; Entra pass-through to the data lake; serverless-pool storage access via **database-scoped credentials** (Managed Identity / SAS / service principal). Auditing to a firewalled storage account requires the workspace's **system-assigned MI** with **Storage Blob Data Contributor** (UAMI not supported).
- **Cosmos DB** — SSE always on; **CMK = automatic double encryption** on transactional storage (not Synapse Link / continuous backup, §A.2); **server-side Dynamic Data Masking** for NoSQL; RBAC + private endpoints for access. Threat protection via **Microsoft Defender for Azure Cosmos DB** — **API for NoSQL only** — detecting SQL-injection variants, anomalous access (Tor / odd geo / unusual apps), and suspicious key-listing / exfiltration.

### D.8 Microsoft Defender for Databases (detective layer)

Four separately-priced offerings:

- **Defender for Azure SQL Databases**
- **Defender for SQL Servers on Machines**
- **Defender for Open-Source Relational Databases** (PostgreSQL / MySQL / MariaDB, incl. AWS RDS)
- **Defender for Azure Cosmos DB** (NoSQL API only)

For SQL = **Vulnerability Assessment** (finds misconfigurations, excessive permissions, missing hardening) + **Advanced Threat Protection** (SQL injection, anomalous logins, unusual access patterns). One enablement covers all DBs on a server/MI; managing it needs the **SQL Security Manager** role (or DB/server admin). Alerts surface in **Defender for Cloud** and stream to **Microsoft Sentinel** for correlation/SOAR.

> [!example] The data-plane detection layer
> Someone uploads a malicious file to a blob container, and separately runs a SQL-injection probe. **Defender for Storage** scans malware on upload, raises severity when an alert touches a Purview-tagged PII container, and flags abused/leaked SAS. **Defender for SQL** alerts on the injection attempt. Both export to Sentinel — the *detect-and-respond* half that encryption cannot provide.

### D.9 Choosing the encryption layer — the design heuristic

| Threat / requirement | Control |
|---|---|
| Stolen media / backup theft | **TDE** (transparent, at rest) |
| Insider / privileged user must not see specific columns | **Always Encrypted** (randomized + enclaves if you need queries) |
| Casual over-exposure to app users | **DDM** (cosmetic only — layer with real controls) |
| Regulatory key custody / revocation | **CMK / BYOK** for TDE and Storage |

### D.10 AZ-500 (operate) ↔ SC-100 (architect) — SQL / Synapse / Cosmos

| | **AZ-500 — operate** | **SC-100 — architect** |
|---|---|---|
| Auth | Switch database sign-in to Entra ID | One central identity model for database users |
| Audit | Configure auditing to LAW / Storage / Event Hub (Managed Identity) | Design centralized logging into Sentinel; alert on diagnostic-settings deletion |
| At-rest | Implement TDE (incl. BYOK) | Choose TDE vs AE per threat model; CMK vs service-managed |
| Anti-insider | Judge whether a column needs Always Encrypted | Map column-level protection across SQL / Synapse / Cosmos |
| Masking | Plan and implement DDM | Position DDM as cosmetic layering, never the boundary |
| Classification | Enable Data Discovery & Classification | Drive controls from classification labels |
| Detection | Configure Defender for Databases | Include it as the data-plane protection layer |

---

## Part E — The operate ↔ architect throughline

> [!summary] How this unit's pieces connect
> - **Key Vault is the hub.** It holds the CMK/BYOK keys that TDE, Storage CMK, and disk encryption (compute unit) consume, plus the secrets/certs apps need. *Operate* = assign roles, rotate, network-lock. *Architect* = standardize RBAC + PIM + purge-protection + private-endpoints, choose Premium vs Managed HSM, design rotation that flows end-to-end.
> - **Encryption decisions are layered:** SSE / TDE (always-on, at-rest) → CMK / BYOK (key custody) → infrastructure / double encryption (defense-in-depth) → Always Encrypted (in-use, anti-insider). AZ-500 flips the switches; SC-100 decides *which* switches and *where*, justified against the threat.
> - **Defender for Storage + Defender for Databases** are the data-plane *detective* layer atop everything above. They feed [[05-posture-governance-defender-cloud|Defender for Cloud posture / Secure Score]] and [[06-secops-siem-xdr-soar|Sentinel]] for response.

### The unifying exam heuristic

For every control in this unit: **AZ-500 = "configure/enable the knob"**, **SC-100 = "decide whether this knob is the right control for this data class, compliance regime, and threat — and how it composes with the others."** Master the knobs *and* the layering logic together and you pass both with one pass through this unit.

---

## Part F — High-yield gotchas (highest miss-rate)

> [!warning] Don't miss these
> 1. **CMK ≠ double encryption** — different axes; Storage CMK alone is single-layer.
> 2. **Infrastructure / double encryption is creation-time only** on Storage — never retrofittable.
> 3. **Access-policy model = self-escalation risk** (Contributor can self-grant data access); the RBAC model restricts grants to **Owner / User Access Administrator**.
> 4. **Control-plane access ≠ data-plane access** — enforced hard in **Managed HSM**.
> 5. **Soft-delete retention is fixed at vault creation** (7–90 days, default 90); **purge protection, once on, is permanent.**
> 6. **DDM does not stop admins or ad-hoc inference**, and **can't coexist with Always Encrypted on the same column.**
> 7. **Always Encrypted without enclaves = deterministic equality only** (randomized has no server-side ops without enclaves).
> 8. **Entra SQL auth doesn't use Azure RBAC** — create principals inside the DB.
> 9. **Entra failed logins go to Entra logs, not the SQL audit log.**
> 10. **Unlocked WORM policy gives no delete protection**; only **locked** is compliant (SEC 17a-4(f) / FINRA 4511 / CFTC 1.31) and irreversible.
> 11. **Version-level WORM needs versioning** and is **unsupported on ADLS Gen2 / NFS 3.0 / SFTP** accounts.
> 12. **Storage CMK requires Key Vault purge protection.**
> 13. **Cosmos DB CMK is automatically double** — but not on Synapse Link / continuous backup; **Defender for Cosmos DB = NoSQL API only.**
> 14. **A restored Key Vault key is independent of the original** (same subscription + same geography only) — restrict the `backup` permission and treat backups as sensitive.
> 15. **Always Encrypted Intel SGX enclaves = DC-series only, max 40 cores, no serverless.**
> 16. **`allowSharedKeyAccess=false`** denies account & service SAS but **not** user-delegation SAS, and is the prerequisite for Conditional Access on the storage account.
> 17. **Storage Queue/Table get CMK only if the account-scoped encryption key was set at creation;** Blob and Files always honor CMK.

---

## Part G — Cross-references

- **Prerequisite:** [[01-identity-access-foundations|Identity, Access & Privileged Access]] — RBAC, managed identities, PIM, Conditional Access (every authorization here resolves through it).
- **Adjacent units:**
  - [[02-secure-networking|Secure Networking & Edge Protection]] — Private Link / Private Endpoints for Key Vault and Storage; TLS.
  - [[04-secure-compute-containers|Secure Compute, Containers & Endpoints]] — disk encryption (ADE, encryption-at-host, confidential disk) that also consumes Key Vault keys via Disk Encryption Sets.
  - [[05-posture-governance-defender-cloud|Posture, Governance, Multicloud & Compliance]] — Defender for Cloud posture / Secure Score; Microsoft Purview data discovery, sensitivity labels & DLP; Azure Policy.
  - [[06-secops-siem-xdr-soar|Security Operations: Sentinel, Defender XDR, SOAR]] — Sentinel / Azure Monitor / Log Analytics for auditing and alert response.
  - [[08-architecture-strategy-capstone|Capstone: Strategy & Resiliency]] — Backup, BCDR & ransomware-resilience strategy.
- **Recall & index:** [[01-Cheat-Sheet#2 Data, Storage & Key Management|Cheat Sheet — Unit 2]] · [[02-High-ROI-Explanations#Unit 3 — Data, Storage & Key Management|High-ROI — Unit 3]] · [[99-Appendix]] · [[00-Strategy-and-Map|Strategy & Map]]

---

## Part H — Authoritative references

- [Storage service encryption (SSE)](https://learn.microsoft.com/azure/storage/common/storage-service-encryption)
- [Enable infrastructure (double) encryption](https://learn.microsoft.com/azure/storage/common/infrastructure-encryption-enable)
- [Double encryption at rest](https://learn.microsoft.com/azure/security/fundamentals/double-encryption)
- [Storage customer-managed keys](https://learn.microsoft.com/azure/storage/common/customer-managed-keys-overview)
- [Cosmos DB customer-managed keys & double encryption](https://learn.microsoft.com/azure/cosmos-db/how-to-setup-customer-managed-keys)
- [Managed disk encryption (double encryption at rest)](https://learn.microsoft.com/azure/virtual-machines/disk-encryption)
- [Key Vault RBAC guide](https://learn.microsoft.com/azure/key-vault/general/rbac-guide) · [RBAC vs access policy](https://learn.microsoft.com/azure/key-vault/general/rbac-access-policy)
- [Managed HSM access control](https://learn.microsoft.com/azure/key-vault/managed-hsm/access-control) · [Managed HSM overview](https://learn.microsoft.com/azure/key-vault/managed-hsm/overview)
- [Key Vault recovery (soft-delete & purge protection)](https://learn.microsoft.com/azure/key-vault/general/soft-delete-overview)
- [Key Vault backup & restore](https://learn.microsoft.com/azure/key-vault/general/backup)
- [Configure key rotation](https://learn.microsoft.com/azure/key-vault/keys/how-to-configure-key-rotation)
- [Key Vault network security](https://learn.microsoft.com/azure/key-vault/general/network-security)
- [Storage account access keys](https://learn.microsoft.com/azure/storage/common/storage-account-keys-manage) · [Prevent Shared Key authorization](https://learn.microsoft.com/azure/storage/common/shared-key-authorization-prevent)
- [Storage SAS overview](https://learn.microsoft.com/azure/storage/common/storage-sas-overview) · [Azure Files identity-based auth](https://learn.microsoft.com/azure/storage/files/storage-files-active-directory-overview)
- [Immutable storage for Blob Storage](https://learn.microsoft.com/azure/storage/blobs/immutable-storage-overview) · [Version-level WORM](https://learn.microsoft.com/azure/storage/blobs/immutable-version-level-worm-policies)
- [Transparent Data Encryption (TDE)](https://learn.microsoft.com/azure/azure-sql/database/transparent-data-encryption-tde-overview?view=azuresql) · [TDE with BYOK](https://learn.microsoft.com/azure/azure-sql/database/transparent-data-encryption-byok-overview?view=azuresql)
- [Always Encrypted (Database Engine)](https://learn.microsoft.com/sql/relational-databases/security/encryption/always-encrypted-database-engine?view=sql-server-ver17) · [Always Encrypted with secure enclaves](https://learn.microsoft.com/azure/azure-sql/database/always-encrypted-enclaves-plan?view=azuresql)
- [Dynamic data masking](https://learn.microsoft.com/sql/relational-databases/security/dynamic-data-masking?view=sql-server-ver17) · [Entra authentication for Azure SQL](https://learn.microsoft.com/azure/azure-sql/database/authentication-aad-overview?view=azuresql)
- [Azure SQL auditing](https://learn.microsoft.com/azure/azure-sql/database/auditing-overview?view=azuresql)
- [Microsoft Defender for Storage](https://learn.microsoft.com/azure/defender-for-cloud/defender-for-storage-introduction) · [Microsoft Defender for Databases](https://learn.microsoft.com/azure/defender-for-cloud/defender-for-databases-overview)
- [AZ-500 study guide](https://learn.microsoft.com/credentials/certifications/resources/study-guides/az-500) · [SC-100 study guide](https://learn.microsoft.com/credentials/certifications/resources/study-guides/sc-100)

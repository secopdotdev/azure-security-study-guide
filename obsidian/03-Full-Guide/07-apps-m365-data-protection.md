---
title: "Application, API & M365 Data-Protection Architecture — Full Guide"
aliases:
  - "Apps, API & M365 Data Protection — Full Guide"
  - "Unit 7 — Application, API & M365 Data Protection — Full"
tags: [az500, sc100, full-guide, apim, waf, app-lifecycle, threat-modeling, devsecops, defender-office-365, defender-cloud-apps, intune, purview, copilot, secure-score, study-guide]
tier: full
unit: 7
prereqs: [secure-networking, data-storage-keyvault, posture-governance-defender-cloud]
---

# Application, API & M365 Data-Protection Architecture — Full Guide

> **Tier navigation.** Last-mile recall: [[01-Cheat-Sheet#5 Capstone — Apps/API, M365 Data Protection & Strategy]] · Understand-once concepts: [[02-High-ROI-Explanations#Unit 7 — Application, API & M365 Data Protection]] · Cross-reference, dates & licensing index: [[99-Appendix]]
>
> **Prerequisite units:** [[02-secure-networking|Secure Networking & Edge Protection]] (WAF / Front Door / Application Gateway plumbing, TLS to applications) · [[03-data-storage-keyvault|Data, Storage & Key Management]] (Key Vault, encryption, data classification) · [[05-posture-governance-defender-cloud|Posture, Governance, Multicloud & Compliance]] (Defender for Cloud, its DevOps connector, and *its* secure score).

> [!abstract] Where this unit sits
> This unit covers two halves joined by a single theme — *protecting the application and productivity surface*: (1) the **application & API security lifecycle** (threat modeling → SDL → DevSecOps → APIM/WAF), and (2) the **Microsoft 365 / Defender XDR data-protection suite** (Defender for Office 365, Defender for Cloud Apps, Intune, Purview for M365, Copilot). Of the entire unit, **AZ-500 touches only one operational topic** — hardening Azure API Management — while **everything else is SC-100 design**. That asymmetry is the organizing principle: **APIM is where you operate; the rest is where you architect.** Master the APIM policy chain for AZ-500, and master the product/plan/mode/policy decision tables for SC-100.

This unit references the WAF/Front Door/Application Gateway *plumbing* (taught in networking), Key Vault/encryption/data-at-rest (taught in the data unit), and Defender for Cloud posture including its DevOps connector and *its* secure score (taught in the posture unit). It does **not** re-teach those — it consumes them at the application altitude.

---

## Part A — Azure API Management security (AZ-500 operate + SC-100 design)

### A.1 Why APIM is a security control
APIM is a managed reverse-proxy gateway. It decouples API consumers from backends and lets you enforce authentication, authorization, throttling, transformation, and content validation **at the edge**, before requests touch backend services. The exam treats it both ways: AZ-500 wants the *specific policies/settings* that harden it; SC-100 wants you to *place* it in an end-to-end design and justify the choice.

### A.2 Inbound authentication and authorization
Two OAuth-validation policies, applied at the gateway before forwarding to the backend:

- **`validate-jwt`** — generic. Enforces existence and validity of a JWT from any OIDC provider. Configure `<issuers>`, `<audiences>` (at least one audience required), `<required-claims>`, and signing keys (via `<openid-config>` pointing at the provider's `.well-known/openid-configuration`, which APIM caches roughly hourly). It auto-checks signature and expiry.
- **`validate-azure-ad-token`** — **preferred** when the issuer is **Microsoft Entra ID**. Entra-aware, less boilerplate; specify `tenant-id` and allowed `client-application-ids`.

**Scenario decision tree:**

- Backend *can* speak OAuth → validate the token at the gateway, optionally forward it (or exchange it via `send-request`/managed identity) to the backend.
- Backend is **legacy** and *can't* do OAuth → validate the token at APIM (issuer + audience minimum), then secure the gateway→backend hop separately (mTLS or APIM managed identity). The audience/scope of the token is between the *caller and the APIM gateway*.
- Org wants a **standardized** front-end authorization regardless of mixed backends → converge all front-end auth on OAuth at APIM.

> [!tip] Defense-in-depth, not gateway-only trust
> The backend should **re-validate tokens** even when the gateway already validates them — gateway policy config drifts, and tokens can be replayed. The gateway is a control point, not the *only* control point.

### A.3 Subscription keys and products
APIs are published through **products**; a product can **require a subscription**. Callers then present a **subscription key** (`Ocp-Apim-Subscription-Key` header). Subscription keys are pre-shared secrets — weaker than OAuth, with no built-in expiry/rotation (a key A / key B pair you rotate manually) — so best practice is OAuth **plus** subscription keys for per-consumer identification, auditing, and throttling. **Do not use open products** (products that don't require a subscription). Require **subscription approval** and review requests.

### A.4 Backend (gateway→origin) protection
- **mTLS to backend** — natively supported by API Management; the backend trusts only APIM's client certificate.
- **APIM managed identity to backend** (`authentication-managed-identity`) — a system- or user-assigned identity obtains a token for the backend; no stored secret.
- **Network isolation** — deploy APIM with a **Private Endpoint** or in a **VNet in internal mode** so backends and the gateway aren't publicly reachable (note: some isolation modes require Standard v2 / Premium tiers).

### A.5 Secrets, certificates, named values
- Store secrets as **named values** marked **"secret"**, or integrate named values with **Azure Key Vault** (centralized rotation/revocation), authenticating to the vault with APIM's **managed identity**.
- **Never** store secrets in plaintext named values, policy files, or source control.

### A.6 Defense-in-depth policies (offload to the gateway)
- **`validate-client-certificate`** for front-end mTLS — set `validate-revocation`, `validate-trust`, `validate-not-before`, `validate-not-after` all to **true**.
- **`ip-filter`** — restrict caller IPs using an **allowlist** (not a blocklist).
- **Content validation** — `validate-content` (JSON/XML schema, max size), `validate-headers`, `validate-graphql-request` (`max-size`/`max-depth` for GraphQL).
- **`set-header`** — strip response headers that leak implementation detail; **disable API tracing** in production (it exposes sensitive request data).
- **TLS hygiene** — disable TLS 1.0/1.1 and weak ciphers; accept HTTPS/WSS only; enforce/audit with **Azure Policy**.
- **CORS** — never use wildcard `*`; explicitly allowlist origins.
- **Policy structure** — always inherit parent policies via the `<base>` tag; treat policy changes with SDL rigor (policies run with a privileged view of API traffic).
- **Defender for APIs** (a Microsoft Defender for Cloud plan) — runtime API threat detection, security insights, and recommendations.

### A.7 The APIM hardening table (recall)

| Control | Policy / setting |
|---|---|
| Validate caller token (generic OIDC) | `validate-jwt` — check issuer + audience minimum; signature/expiry/claims |
| Validate Entra token (preferred) | `validate-azure-ad-token` — simpler, Entra-aware |
| Pre-shared key per product | **subscription keys** (`Ocp-Apim-Subscription-Key`); avoid **open products** |
| Secrets | **named values** marked secret + **Key Vault** via **managed identity** — never plaintext |
| Front-end client cert (mTLS) | `validate-client-certificate` — revocation/trust/not-before/not-after = `true` |
| Backend auth | mTLS to backend, or APIM **managed identity** (`authentication-managed-identity`) |
| IP allowlist | `ip-filter` (allowlist, not blocklist) |
| TLS | disable TLS 1.0/1.1 + weak ciphers; HTTPS/WSS only (enforce via Azure Policy) |
| Hide internals | `set-header` to strip headers; no API tracing in prod |
| Content guards | `validate-content`, `validate-headers`, `validate-graphql-request` |
| Threat detection | **Defender for APIs** (Defender for Cloud plan) |
| Network isolation | Private Endpoint or VNet **internal mode** |
| Policy hygiene | always inherit `<base>`; CORS no wildcard `*` |

### A.8 OWASP API Top 10 mapping (SC-100-style reasoning)
"Security misconfiguration" → correct gateway TLS, validate-jwt/validate-azure-ad-token before backend, no wildcard CORS, private endpoint/internal VNet, named values + Key Vault, products require subscription. This is the kind of *design-justification* SC-100 expects: you state a requirement, then map it to the concrete APIM control that satisfies it.

---

## Part B — WAF and web-workload security (SC-100 design; mechanics in [[02-secure-networking|secure-networking]])

This unit owns two SC-100 concerns: where Azure Web Application Firewall (WAF) protects applications, and what web workloads must satisfy. The WAF *configuration mechanics* and Front Door / Application Gateway networking are in [[02-secure-networking|Secure Networking & Edge Protection]]; here you reason at the **application layer**.

- **Placement choice:** WAF on **Azure Front Door** = global edge (CDN, global scale, edge DDoS) for internet-facing apps; WAF on **Application Gateway** = regional L7 near the backend. Teach *which* + the OWASP angle here.
- **Managed rules = OWASP Core Rule Set (CRS)** — covers the OWASP Top 10 (SQLi, XSS, etc.).
- **Custom rules** — rate limiting, geo-filtering, IP allow/block; **bot protection** rulesets for credential stuffing / scraping.
- **Mode** — **Detection** first (log, tune false positives), then **Prevention** (enforce/block).
- **Web workload requirements** (the "specify requirements" objective): TLS in transit, WAF in front, backend reachable only from the WAF tier (service tags / Private Link), **managed identity** to the data tier, secrets in Key Vault, logging/diagnostics for non-repudiation.

> [!example] End-to-end secure web design
> Front Door + WAF (Prevention mode, CRS) → private backend (reachable only via the WAF tier) → **managed identity** to the data tier → secrets in **Key Vault** → SQL/Storage protected by their own [[03-data-storage-keyvault|data-unit]] controls (TDE, firewall, private endpoints).

---

## Part C — Application security lifecycle (SC-100 design)

This section covers the application-lifecycle topics and how to review the apps you already run.

### C.1 Evaluate an existing application portfolio
Inventory applications, classify **business criticality**, and identify which are **business-critical** (the ones to threat-model first). Assess each for exposure, identity model, data sensitivity, and existing controls. This produces the prioritized list that drives the rest of the lifecycle.

### C.2 Threat modeling (design phase)
- **Microsoft Threat Modeling Tool** — a core element of the **Microsoft Security Development Lifecycle (SDL)**, design-analysis-centered, usable by non-security experts; it draws data-flow diagrams across trust boundaries.
- **STRIDE** methodology — each threat class maps to a security property and candidate Azure mitigations:

| STRIDE threat | Security property | Example Azure mitigation |
|---|---|---|
| **S**poofing | Authentication | Require HTTPS / Entra auth |
| **T**ampering | Integrity | Validate TLS certificates |
| **R**epudiation | Non-repudiation | Azure Monitor logging |
| **I**nformation disclosure | Confidentiality | Encrypt at rest |
| **D**enial of service | Availability | Rate-limit / WAF / monitor & filter |
| **E**levation of privilege | Authorization | PIM / least privilege |

- Make it a **continuous discipline**: revisit models as architecture evolves. The **Microsoft cloud security benchmark (MCSB)** control **DS-1** ("Conduct threat modeling") formalizes this, including modeling the **CI/CD pipeline and artifacts**, not just runtime.

### C.3 SDL and DevSecOps standards
- **Microsoft SDL** = the body of secure-development practices (equivalent in spirit to OWASP SAMM). It defines secure design, secure-coding training, threat modeling, and verification.
- **Shift-left DevSecOps** — embed security early: **SAST** (Static Application Security Testing — analyzes source/bytecode without running it; catches injection / insecure design) and **DAST** (Dynamic — runtime testing).
- **Tooling:** **GitHub Advanced Security** (secret scanning, code scanning, dependency review) and **Microsoft Defender for Cloud DevOps security** (connects **GitHub / Azure DevOps / GitLab**).

> [!note] Division of labor with the posture unit
> The Defender for Cloud **DevOps security** connector *as a posture-management control* is taught in [[05-posture-governance-defender-cloud|Posture, Governance, Multicloud & Compliance]]. Here it is the *process/tooling* layer of the SDL — the same connector, viewed from the development-lifecycle altitude rather than the posture altitude. ("Defender for DevOps" is the legacy name; current docs call it **DevOps security**.)

### C.4 Map technologies to requirements & workload identity
Matching technology to application needs is a translation exercise: requirement → Microsoft control. Example mappings:

| Requirement | Microsoft control |
|---|---|
| Prevent injection | SAST + WAF CRS |
| Protect secrets | Key Vault + named values |
| Authenticate without stored credentials | **managed identity (workload identity)** |
| Runtime attack detection | Defender for APIs / WAF Prevention |

**Workload identity = managed identity** is the canonical "app authenticates to Azure resources without secrets" answer. Its identity-side mechanics live in [[01-identity-access-foundations|the identity unit]]; here it is consumed as the "app authenticates to Azure" control.

---

## Part D — Defender for Office 365 (MDO) — email/collaboration (SC-100 design)

Layered email/collaboration protection above **Exchange Online Protection (EOP)** (the baseline anti-spam / anti-malware in every mailbox).

- **MDO Plan 1 — prevent & detect:** **Safe Attachments** (sandbox detonation of attachments, including for SharePoint / OneDrive / Teams), **Safe Links** (time-of-click URL rewriting in email, Office clients, and Teams), **anti-phishing policies with impersonation protection** (user/domain impersonation, mailbox-intelligence / contact-graph, phishing thresholds), **real-time detections**, Tenant Allow/Block List, **ZAP for Teams**.
- **MDO Plan 2 — everything in P1 plus investigate / respond / automate:** **Threat Explorer**, **Threat Trackers / campaign views**, **Automated Investigation and Response (AIR)**, **Attack simulation training**, **priority account protection**, **advanced hunting** and incident/alert investigation in **Microsoft Defender XDR**.
- **Safe Documents** is **not** in either MDO plan — it requires **M365 A5 / the Microsoft Defender suite**. (Classic distractor.)
- **ZAP** (zero-hour auto purge) retroactively removes malicious mail (and Teams messages) discovered *after* delivery.

> [!tip] The verb test
> Requirement says *prevent / block the malicious link or attachment* → **Plan 1**. Requirement says *investigate / automate / simulate / hunt* → **Plan 2**. **AIR is the clearest Plan 2 marker.**

---

## Part E — Defender for Cloud Apps (MDCA) / CASB (SC-100 design)

MDCA is a **Cloud Access Security Broker**. Three deployment modes solve different problems:

1. **Cloud Discovery (shadow IT):** analyzes proxy/firewall traffic logs, or integrates with **Microsoft Defender for Endpoint** to see traffic beyond the corporate network. Scores apps from a catalog of **~31,000 apps** against **~90 risk factors**. Workflow: discover → assess risk → **tag unsanctioned** → block via firewall/proxy/MDE; alert via **app discovery policies**.
2. **API connectors:** connect sanctioned apps (M365 and third-party SaaS) for continuous monitoring — **file policies**, **anomaly detection**, **app governance** (OAuth app permissions / overprivileged-app hygiene), and governance actions (revoke sharing, quarantine, suspend user).
3. **Conditional Access App Control (CAAC):** a **reverse proxy**. You create a Conditional Access policy in **Microsoft Entra ID** that routes the session through MDCA, which then applies:
   - **Access policies** — real-time control over *logins*.
   - **Session policies** — real-time control over *in-session activity*: block download, force **label-on-download**, monitor, require step-up MFA on sensitive actions, control access from unmanaged devices / risky IPs.
   - It operates at the **application level, not the file level** (you can't exclude individual files); it **requires Entra CA integration**.

**Policy taxonomy:** access (CA), session (CA), file (info protection), app discovery (shadow IT), malware detection (built-in threat), anomaly detection.

**Integrations:** Entra ID (CA + identity protection), Intune (device compliance), Defender for Endpoint (traffic-based discovery + endpoint governance), Purview (classification), Microsoft Sentinel (export Cloud Discovery logs for KQL hunting).

> [!note] Conditional Access mechanics are taught in [[01-identity-access-foundations|the identity unit]]; MDCA *consumes* CA as its routing/enforcement layer.

> [!tip] Mode discrimination (the favorite exam pivot)
> "We don't know what SaaS users adopted" → **Cloud Discovery** (visibility). "Continuously monitor sanctioned apps + risky OAuth apps" → **API connectors** (monitoring). "Block download to unmanaged devices in real time" → **CAAC** (real-time inline control). CAAC's Entra-CA dependency and app-level granularity are the favorite distractors.

---

## Part F — Microsoft Intune — device management (SC-100 design)

Judging an Intune-based device management design starts with three policy types, and a crucial division of labor: **Intune evaluates; Microsoft Entra Conditional Access enforces.**

| Policy type | Purpose | Enrollment | How it enforces |
|---|---|---|---|
| **Compliance policy** | Rules a managed device must meet (encryption, min OS, jailbreak/root, MTD risk level). Two parts: tenant-wide *compliance policy settings* (how unassigned devices are treated) + *device compliance policies* (platform-specific rule sets). | MDM-enrolled | Reports a **compliance status** to Entra; **Conditional Access** does **device-based CA** gating. |
| **Configuration profile** | Push device settings / security baselines. | MDM-enrolled | Applied directly via MDM. |
| **App protection policy (MAM)** | Contain org data inside managed apps (block copy/paste/save-out, encrypt app data, require PIN, conditional wipe). | **No enrollment** — works on personal/BYOD devices. | **App-based CA** ("require approved client app or app protection policy"). |

**Key facts:**
- Intune *evaluates* compliance; **Microsoft Entra Conditional Access enforces** it. The CA node is identical whether opened from Intune or Entra. CA requires **Entra ID P1/P2** (app-based CA is also satisfied by EMS licensing).
- **Device-based CA** = compliant/enrolled device required (managed scenarios).
- **App-based CA** = managed app required (BYOD without enrolling the whole device).
- Mobile Threat Defense (MTD) risk can feed the compliance signal.

> [!tip] Requirement → policy mapping
> "Secure corporate data on unenrolled BYOD" → **app protection (MAM)** + app-based CA. "Only healthy/managed laptops reach M365" → **compliance policy** + device-based CA. "Standardize OS hardening across the fleet" → **configuration profile / security baseline**.

---

## Part G — Microsoft Purview for M365 data (delta from [[03-data-storage-keyvault|data-storage-keyvault]])

The data unit covers Azure data-plane encryption and classification generally; here we cover Purview as it governs **Microsoft 365** content.

- **Sensitivity labels** — the cornerstone: classify content, apply encryption/visual marking, and (critically for Copilot) get **cited in output**. Support default labels, mandatory labeling, **auto-labeling** (E5), and **container labels** for Teams/Groups/SharePoint sites (E5).
- **Data Loss Prevention (DLP)** — identify, monitor, and protect sensitive items across M365 services and endpoints. **Endpoint DLP** (on Purview-onboarded Windows devices) can warn/block actions like *pasting sensitive content into third-party generative-AI sites* (e.g., pasting a credit-card number into ChatGPT in a browser).
- **Content explorer** — verify what's labeled/classified.
- **Insider Risk Management** — detect/investigate/mitigate internal risks (IP theft, data leakage), with privacy controls (pseudonymization, RBAC).
- **Retention policies** — keep/delete obligations.
- **Permissions interplay:** content granting **VIEW but not EXTRACT** usage rights can't be summarized by Copilot — a direct bridge to Part H.

---

## Part H — Copilot for Microsoft 365 — data security & compliance (SC-100 design)

Before rolling out Copilot, check what it can reach and which Purview safeguards apply to its answers.

**Foundational behaviors:**
- Copilot enforces each user's **existing permissions** — it can only ground on content the user can already access.
- It honors Purview **sensitivity labels and encryption**; for files where the user lacks EXTRACT rights, Copilot **won't summarize** (it can reference with a link).
- Generated content **inherits the highest-priority** sensitivity label from its source data.
- An advanced PowerShell setting for sensitivity labels can **block Office apps from sending content to connected experiences**, including Copilot.

**Purview DLP for the "Microsoft 365 Copilot and Copilot Chat" location** — three protections, two licensing tiers:

1. **Restrict processing of sensitive prompts (by SIT)** — blocks Copilot from responding when a prompt contains specified **sensitive information types** (credit card, SSN, passport, custom SITs). **Available to ALL Copilot / Copilot Chat licenses.**
2. **Restrict files/emails with specific sensitivity labels from being processed (grounding/summarization)** — labeled items still appear in **citations**, but their **content isn't used** in the response. **Requires M365 E5 / the Purview suite** (E3 / business tiers don't get this).
3. **Restrict external web grounding** when a prompt contains sensitive data (preview) — keeps SITs from being sent to external web search while still using permitted internal sources.

> [!warning] Authoring gotcha
> You **cannot combine** a "content contains sensitive info types" condition and a "content contains sensitivity labels" condition in the **same rule**. Create a **separate rule per condition** within the same policy.

> [!example] Worked scenario
> Contoso wants Copilot to (a) refuse to answer prompts containing SSNs and (b) never summarize files labeled "Highly Confidential."
> - (a) → **Restrict by SIT** — works on **all** Copilot licenses.
> - (b) → **Restrict by sensitivity label** — requires **E5 / Purview suite**; the labeled file still appears in citations, but its content isn't used.
> - Because (a) is a SIT condition and (b) is a label condition, they go in **two separate rules** in the same policy.

**Auditing & coverage caveats:** Copilot interactions are captured by **Purview Audit** (centralized logging objective links to [[06-secops-siem-xdr-soar|the SecOps unit]]). Coverage caveats: emails supported on/after **Jan 1, 2025**; only files in SharePoint Online / OneDrive for Business; calendar invites not supported.

---

## Part I — Microsoft Secure Score — and the classic trap (SC-100 design)

For email, Teams and the other work apps, the headline number is **Microsoft Secure Score**.

**Microsoft Secure Score** lives at **`security.microsoft.com/securescore`** in the **Microsoft Defender portal**. It measures M365 / productivity & collaboration posture, organizing **improvement actions** into four groups:

- **Identity** (Entra accounts & roles)
- **Device** (Defender for Endpoint — "Secure Score for Devices")
- **Apps** (email & cloud apps — Office 365 + Defender for Cloud Apps)
- **Data** (Microsoft Purview Information Protection)

It spans roughly 17 products (Entra ID, Defender for Endpoint, Defender for Identity, Defender for Office 365, Defender for Cloud Apps, Purview Information Protection, Exchange/SharePoint/Teams Online, GitHub, and third-party SaaS such as Salesforce, ServiceNow, Okta, Zoom), supports **benchmark comparison** with similar orgs, KPI tracking, and crediting non-Microsoft mitigations.

### The classic SC-100 trap — two different Secure Scores

| | **Microsoft Secure Score** (THIS unit) | **Microsoft Defender for Cloud Secure Score** ([[05-posture-governance-defender-cloud|posture unit]]) |
|---|---|---|
| Portal | `security.microsoft.com/securescore` (Defender portal) | Azure portal / Defender for Cloud |
| Scope | Microsoft 365 / productivity & collaboration | Azure + AWS + GCP **workloads** |
| Organized by | Identity / Device / Apps / Data | **MCSB** security controls (risk-based model adds asset criticality) |
| Calculation | Improvement actions across M365 products | Built-in MCSB recommendations only |

They are **different models with different math and values**. **Discriminator = the workload:** if the scenario is about *email/identity/collaboration/M365* posture → **Microsoft Secure Score**. If it's about *Azure/multicloud infrastructure* posture → **Defender for Cloud Secure Score** (taught in the posture unit). Memorize the four groups (**Identity / Device / Apps / Data**) as the fingerprint of the M365 one.

---

## Part J — The AZ-500 (operate) ↔ SC-100 (architect) relationship, made explicit

| Concept | AZ-500 — OPERATE | SC-100 — ARCHITECT |
|---|---|---|
| **APIM** | Configure `validate-jwt` / `validate-azure-ad-token`, named values + Key Vault, require subscriptions, `ip-filter`, disable TLS 1.0/1.1, enable Defender for APIs | Architect the whole API layer: gateway placement, OAuth strategy, internal-VNet isolation, backend mTLS/managed identity, WAF in front |
| **WAF** | (in [[02-secure-networking\|secure-networking]]) configure CRS, custom rules, Prevention mode | Choose Front Door vs Application Gateway; set the bar each web app must meet; tie WAF rules to the threat model |
| **Lifecycle** | — (no operate objective) | Threat-model with STRIDE / MS Threat Modeling Tool; design SDL/DevSecOps standards; name the tool that satisfies each security need |
| **MDO / MDCA / Intune / Purview-M365 / Copilot** | — (M365 admin, not AZ-500) | Evaluate/select the right plan, mode, and policy type for the stated requirement |
| **Secure Score** | — | Read M365 health from **Microsoft Secure Score** (not the Defender-for-Cloud score in the posture unit) |

**The takeaway:** APIM is the single place this unit asks you to *configure*. Everything else is *choose the right product, plan, mode, or policy* and *justify placement in a design*. The reusable SC-100 decision tables: **MDO P1 vs P2** (prevent vs prevent+respond/automate — AIR is the P2 marker), **MDCA's three modes** (discovery / API connector / CAAC), **Intune's three policy types** (compliance / configuration / MAM, with CA as the enforcement point), **Copilot DLP's two tiers** (SIT-on-prompts = all licenses; label-blocking = E5), and **the two Secure Scores** (M365 vs Defender-for-Cloud).

---

## Cross-references
- Cheat-sheet (recall): [[01-Cheat-Sheet#5 Capstone — Apps/API, M365 Data Protection & Strategy]]
- High-ROI (understand once): [[02-High-ROI-Explanations#Unit 7 — Application, API & M365 Data Protection]]
- Prereqs: [[02-secure-networking|Secure Networking & Edge Protection]] · [[03-data-storage-keyvault|Data, Storage & Key Management]] · [[05-posture-governance-defender-cloud|Posture, Governance, Multicloud & Compliance]]
- Related: [[01-identity-access-foundations|Identity, Access & Privileged Access]] (Conditional Access, managed/workload identity) · [[06-secops-siem-xdr-soar|Security Operations]] (Defender XDR, Purview Audit centralized logging)
- Dates, licensing & exam index: [[99-Appendix]]

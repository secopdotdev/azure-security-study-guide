---
title: "Appendix — Cross-Reference & Exam Index"
tags:
  - az500
  - sc100
  - appendix
  - glossary
  - exam-index
  - reference
tier: appendix
---

# Appendix — Cross-Reference & Exam Index

This is the connective tissue for the whole vault, referenced from [[00-Strategy-and-Map]] and from every unit's Full guide. It has three parts:

1. **[Glossary](#a-glossary-of-key-terms)** — the key terms used across all units, defined once.
2. **[Exam-objective coverage map](#b-exam-objective-coverage-map)** — AZ-500 (32) and SC-100 (36) topics, each mapped to the one unit that owns it.
3. **[Consolidated authoritative references](#c-consolidated-authoritative-references)** — the deduplicated Microsoft Learn + external source list from all units.

> [!abstract] The defining pattern
> **AZ-500 operates the control; SC-100 designs and evaluates it.** Use the coverage map below to find which unit hosts a given topic; check your coverage against Microsoft's study guides.

The eight units, in study order:

- [[01-identity-access-foundations|Unit 1 — Identity, Access & Privileged Access]]
- [[02-secure-networking|Unit 2 — Secure Networking & Edge Protection]]
- [[03-data-storage-keyvault|Unit 3 — Data, Storage & Key Management]]
- [[04-secure-compute-containers|Unit 4 — Secure Compute, Containers & Endpoint Baselines]]
- [[05-posture-governance-defender-cloud|Unit 5 — Posture, Governance, Multicloud & Compliance]]
- [[06-secops-siem-xdr-soar|Unit 6 — Security Operations: Sentinel, Defender XDR, SOAR]]
- [[07-apps-m365-data-protection|Unit 7 — Application, API & M365 Data Protection]]
- [[08-architecture-strategy-capstone|Unit 8 — Capstone: Strategy & Resiliency]]

---

## A. Glossary of key terms

Terms are grouped by the unit that owns the concept. Each entry links back to its host unit.

### Identity & access — [[01-identity-access-foundations|Unit 1 — Identity, Access & Privileged Access]]

- **Azure RBAC** — The authorization system for **Azure resources** (VMs, storage, Key Vault). A role assignment binds a security principal + role definition + scope; scope nests **management group → subscription → resource group → resource** and inherits downward. Stored in Azure Resource Manager.
- **Microsoft Entra roles** — The authorization system for **directory objects** (users, groups, app registrations, Conditional Access). Tenant-wide by default; some scopable to an administrative unit or app. Stored in Microsoft Entra ID. *Distinct from Azure RBAC — the single most-tested identity distinction.*
- **`NotActions` / `NotDataActions`** — Subtraction from a wildcard within one role definition, **not deny rules**; a second assignment granting the action still wins. True deny requires **Azure deny assignments**.
- **User Access Administrator (UAA)** — Azure role that grants access only (role assignments), no resource operations. **RBAC Administrator** is the constrained least-privilege delegation variant; **Owner** is full control plus grant.
- **PIM (Privileged Identity Management)** — Just-in-time, time-bound, audited privilege. Requires **Entra ID P2 or Entra ID Governance**. Converts **eligible** (must activate) assignments into temporary active rights gated by MFA, justification, time limit, and optional approval. Goal: zero standing active privilege except break-glass.
- **Eligible vs Active assignment** — *Eligible* = the user must activate before privileges apply; *Active* = privileges apply immediately. Combined with time bounds this yields four shapes (perm-eligible, perm-active, time-bound eligible, time-bound active).
- **PIM for Groups** — Makes group membership/ownership eligible, indirectly gating any access the group confers. For an Azure role assigned to such a group, the user activates the **group first, then the role**.
- **Break-glass account** — Two cloud-only emergency Global Administrator accounts, permanently active, **excluded from Conditional Access and PIM**, with split offline credentials, so a misconfiguration can't lock you out.
- **Conditional Access (CA)** — Microsoft's Zero Trust policy engine: **if-then** rules evaluated **after** first-factor authentication. Requires **Entra ID P1**. Signals include user/group, location, device state, app, and real-time risk; controls include block, require MFA, require authentication strength, require compliant device.
- **Authentication strength** — A named set of allowed methods in a CA grant control (e.g. *phishing-resistant MFA* = FIDO2 / Windows Hello / certificate).
- **Continuous Access Evaluation (CAE)** — Near-real-time token revocation: Entra pushes critical events (account disable/delete, password reset, MFA enabled, admin revocation, Entra ID Protection high risk) to resource APIs. CAE-aware tokens carry a **24-hour** lifetime for resilience instead of the standard 60–90 minutes.
- **Protected actions** — A CA authentication-context requirement wrapped around the highest-impact Entra operations (e.g. editing CA policies, editing cross-tenant access), so a stolen admin token can't dismantle the controls.
- **Security defaults** — Free, all-or-nothing baseline MFA for tenants without P1; mutually exclusive with CA policies.
- **Application object (app registration)** — The global application *template* in its home tenant: declares scopes, app roles, redirect URIs, the Application ID URI, and credentials. One per application.
- **Service principal** — The **local instance** of an application within a tenant; the concrete identity that receives role assignments and consent. The *Enterprise applications* blade is the SP view; *App registrations* is the application-object view.
- **Managed identity** — A service principal whose credentials Azure manages (no secret in code). **System-assigned** = 1:1 with one resource, shares its lifecycle; **user-assigned** = standalone, reusable across resources. Tokens are obtained from the **Instance Metadata Service (IMDS)**.
- **Workload identity federation (FIC)** — OIDC trust that lets an external workload (GitHub Actions, Kubernetes, AWS, GCP) exchange its own IdP token for an Entra token — **no stored secret**. A federated credential is set on a **user-assigned managed identity or app registration** (not a system-assigned MI); default audience `api://AzureADTokenExchange`.
- **Delegated permission (scope)** — Permission used on behalf of a signed-in user; bounded by both the granted scope and the user's own rights. Recorded as an `oauth2PermissionGrant`.
- **Application permission (app role)** — App-only permission used by daemons with no user; bounded only by the permission and **always requires admin consent**. Recorded as an `appRoleAssignment`.
- **Consent phishing (illicit consent grant)** — Attack where a user is tricked into consenting to a malicious app, granting durable token-based access that survives password resets. Mitigated by restricting user consent, the admin consent workflow, publisher verification, and OAuth-grant audits.
- **B2B collaboration** — Inviting external users as **guest** objects in your workforce tenant. *B2B direct connect* is a mutual trust with **no guest object** (e.g. Teams shared channels). *Microsoft Entra External ID in external tenants* is the CIAM successor to Azure AD B2C.
- **Cross-tenant access settings** — Govern B2B inbound/outbound, including **trusting MFA and device claims** from a partner so guests aren't re-challenged.
- **Microsoft Entra Verified ID** — Decentralized identity: issue and verify holder-controlled verifiable credentials.
- **Enterprise access model** — Successor to the legacy AD tier model. **Tier 0 = control plane**; former Tier 1 splits into management plane + data/workload plane; former Tier 2 into user access + app access. Lower planes never control higher planes.
- **Privileged Access Workstation (PAW)** — A dedicated, hardened device used *only* for administration — the single trusted entry point to the control plane (Credential/Device/Exploit Guard, AppLocker, BitLocker, deny-default web).
- **CIEM (Cloud Infrastructure Entitlement Management)** — Least-privilege analysis of human and workload identities across clouds. *Currency note:* standalone **Microsoft Entra Permissions Management was retired October 1, 2025**; CIEM now lives in **Microsoft Defender for Cloud (Defender CSPM plan)** across Azure/AWS/GCP.

### Data, storage & key management — [[03-data-storage-keyvault|Unit 3 — Data, Storage & Key Management]]

- **Key Vault management vs data plane** — *Management plane* (Azure RBAC) governs the vault resource (create/delete, networking, permission model); *data plane* (Azure RBAC **or** vault access policy) governs reading/using keys, secrets, and certs. RBAC is recommended (object-scoped, central, PIM-able, supports deny).
- **Key Vault tiers** — Standard (software keys), Premium (HSM-backed keys, **FIPS 140-2 Level 2**), Managed HSM (single-tenant, **FIPS 140-2 Level 3**, you own the Security Domain).
- **Soft-delete (Key Vault)** — Always on, cannot be disabled; retention 7–90 days (default 90). **Purge protection** is optional and, once enabled, irreversible — nobody (including Microsoft) can purge before retention elapses; defends against malicious key destruction.
- **SSE (Storage Service Encryption)** — Always-on 256-bit AES encryption at rest for storage, Microsoft-managed key by default.
- **CMK / BYOK** — Customer-managed key in Key Vault/Managed HSM that adds key custody; revoking it cuts access. *BYOK* specifically imports an externally generated HSM key for use as the CMK.
- **Infrastructure (double) encryption** — A second encryption layer with a separate Microsoft-managed key and algorithm; **must be enabled at account/scope creation, immutable thereafter**.
- **SAS (Shared Access Signature)** — Delegated storage access. *Account SAS* and *Service SAS* are signed by the account key (hard to revoke); the **user delegation SAS** (Blob only, recommended) is signed by an Entra-issued key and revoked by revoking that key.
- **`allowSharedKeyAccess=false`** — Rejects all Shared-Key-authorized requests (account/service SAS); user-delegation SAS and Entra ID still work. **Prerequisite for applying Conditional Access to a storage account.**
- **Immutable storage (WORM)** — Write-Once-Read-Many. *Time-based retention* (1 day–400 years; lockable for SEC 17a-4(f)) vs *legal hold*. *Container-level WORM* needs no prerequisite; *version-level WORM* requires versioning.
- **TDE (Transparent Data Encryption)** — Whole-database encryption at rest, **on by default for new Azure SQL**; transparent, protects files/backups, but **does not protect from a DBA** querying normally. Customer-managed TDE puts the **TDE Protector** in Key Vault.
- **Always Encrypted (AE)** — Column-level encryption where keys (**Column Master Key → Column Encryption Key**) are **never seen by the SQL engine**, protecting from privileged users including DBAs. *Deterministic* (equality/join, leaks patterns) vs *Randomized* (stronger). **Secure enclaves** (VBS software / Intel SGX hardware) enable rich operations on encrypted columns.
- **Dynamic Data Masking (DDM)** — Obfuscates fields in the result set only; **not a security boundary** (bypassable by direct query; admins always see plaintext).
- **Defender for Storage** — Agentless workload protection: activity monitoring, malware scanning on upload, sensitive-data threat detection, and detection of abused/leaked SAS ("entities without identities").
- **Defender for Databases** — Workload protection for Azure SQL, SQL-on-machines, OSS (PostgreSQL/MySQL/MariaDB), and **Cosmos DB (NoSQL API only)** — SQLi, anomalous access, exfiltration.

### Networking — [[02-secure-networking|Unit 2 — Secure Networking & Edge Protection]]

- **WAF (Web Application Firewall)** — L7 firewall protecting against OWASP Top 10. Hosted on **Application Gateway** (regional) or **Azure Front Door** (global). Runs in Detection (log) or Prevention (block) mode. *Not to be confused with WAF the Well-Architected Framework — see [[08-architecture-strategy-capstone|Unit 8 — Capstone: Strategy & Resiliency]].*
- **Private Endpoint / Private Link** — A private IP in your VNet for a PaaS service, removing public exposure.
- **Microsoft Entra Internet Access** — Secure web gateway (SWG) component of Security Service Edge (SSE).
- **Microsoft Entra Private Access** — Zero-Trust private-application access (ZTNA) component of SSE, replacing legacy VPN for app access.

### Compute, containers & endpoints — [[04-secure-compute-containers|Unit 4 — Secure Compute, Containers & Endpoint Baselines]]

- **Azure Bastion** — Managed PaaS jump host providing RDP/SSH over TLS 443 with no public IP on the target VM. Deploys into a subnet named exactly `AzureBastionSubnet`.
- **Just-in-time (JIT) VM access** — Defender for Cloud feature (requires **Defender for Servers Plan 2**) that keeps management ports closed until a time-boxed, RBAC-approved request opens one from the requester's source IP. Bastion governs the *path*; JIT governs the *window*.
- **SSE (disk, always on)** — Encrypts OS/data disks at rest but **not temp disks/caches**, so Defender for Cloud reports the VM **Unhealthy** for disk encryption.
- **Encryption at host** — Extends encryption to temp disks, caches, and the compute↔storage flow at **no CPU cost**; Defender reports **Healthy**. Recommended for new VMs.
- **Azure Disk Encryption (ADE)** — In-guest BitLocker (Windows) / dm-crypt (Linux) with a KEK in Key Vault; consumes VM CPU. **Retiring September 15, 2028** — do not design new workloads on it.
- **Confidential disk encryption** — Binds OS-disk keys to the VM's vTPM on confidential VM SKUs (DCasv5/ECasv5); the control when the host/hypervisor operator is outside the trust boundary.
- **Disk Encryption Set (DES)** — The resource that references a Key Vault Premium / Managed HSM key to provide CMK for SSE, encryption at host, and confidential disk encryption.
- **AKS local accounts** — A built-in cluster-admin certificate that bypasses Entra; **disable in production** (`--disable-local-accounts`) and enforce via Azure Policy. Re-enabling them is the break-glass path during an Entra outage.
- **Microsoft Entra Workload ID (AKS)** — OIDC federation letting pods authenticate to Azure resources without secrets; replaces the deprecated pod-managed identity.
- **ACR admin account** — A single shared registry credential, **disabled by default**; keep it off and use Entra RBAC / managed-identity pulls instead.
- **ACR ABAC mode** — In "RBAC Registry + ABAC Repository Permissions" mode, `AcrPull`/`AcrPush`/`AcrDelete` are **not honored**; use **Container Registry Repository Reader/Writer/Contributor** (with optional per-repository ABAC conditions).
- **Windows LAPS** — Automatically generates, rotates, and backs up the built-in **local administrator** password (unique per device), defeating pass-the-hash/lateral movement. Backs up to **Entra ID** (RBAC-secured) or **Active Directory** (ACL-secured); configured via Intune or Group Policy.
- **Microsoft Defender for IoT** — Agentless, passive network monitoring (SPAN/TAP) for **OT/ICS** asset discovery and anomaly detection; integrates with Sentinel. The designated SC-100 OT/ICS solution.
- **Defender for Containers** — Workload protection for **Kubernetes environments only — AKS, EKS, GKE, and Azure Arc-enabled Kubernetes** (runtime threat detection, Kubernetes hardening, and image vulnerability assessment via Microsoft Defender Vulnerability Management). It does **not** protect Azure Container Instances (ACI) or Azure Container Apps (ACA) as runtime environments; container images are scanned only at the **registry (ACR)** level.

### Posture, governance & compliance — [[05-posture-governance-defender-cloud|Unit 5 — Posture, Governance, Multicloud & Compliance]]

- **Azure Policy** — Governance engine that audits/denies/modifies/deploys to enforce rules across resources; initiatives group policies for compliance baselines.
- **Defender for Cloud Secure Score** — Posture metric for **Azure resource** security. *Distinct from the M365 Secure Score* (productivity workloads, [[07-apps-m365-data-protection|Unit 7 — Application, API & M365 Data Protection]]) — a common distractor.
- **CSPM / CWPP** — Cloud Security Posture Management (recommendations/Secure Score, with the Defender CSPM plan adding attack paths, Cloud Security Explorer, and CIEM) vs Cloud Workload Protection Platforms (the Defender for Servers/Storage/Databases/Containers plans).
- **Microsoft Defender Vulnerability Management (MDVM)** — Vulnerability assessment for VMs, images, and workloads, powering Defender for Servers and Defender for Containers scanning.
- **Defender EASM (External Attack Surface Management)** — Discovers and maps internet-facing assets from the attacker's outside-in perspective.
- **Microsoft Security Exposure Management** — Shows how an attacker could chain weaknesses together and tracks progress through themed initiatives (Zero Trust is one).
- **Azure Arc** — Projects non-Azure and on-prem machines into Azure for unified policy, Defender, and monitoring.
- **MCSB (Microsoft cloud security benchmark)** — The canonical, prescriptive control set, cloud-agnostic, mapped to CIS/NIST 800-53/PCI-DSS; the default standard in Defender for Cloud's Regulatory Compliance dashboard. v1 has 12 domains; v2 (preview) adds an **Artificial Intelligence Security** domain.
- **Microsoft Purview** — Data governance and compliance suite: sensitivity labels, DLP, retention, eDiscovery, Audit, Insider Risk Management.
- **Microsoft Priva** — Privacy-risk management addressing data-privacy requirements.

### Security operations — [[06-secops-siem-xdr-soar|Unit 6 — Security Operations: Sentinel, Defender XDR, SOAR]]

- **Microsoft Sentinel** — Cloud-native **SIEM + SOAR** built on a Log Analytics workspace (LAW); one Sentinel instance per LAW.
- **Microsoft Defender XDR** — The **XDR** layer correlating Microsoft first-party endpoint/identity/email/SaaS/cloud signals into cross-domain incidents with automated investigation & response (AIR).
- **Unified security operations (Defender portal)** — Onboarding the Sentinel workspace into the Defender portal. Workspaces first onboarded **after July 1, 2025** by a subscription Owner/User Access Administrator are auto-onboarded. Azure-portal Sentinel retires **March 31, 2027**.
- **Data Collection Rule (DCR)** — Azure Monitor resource defining what to collect, an optional ingestion-time KQL transformation (pre-billing — cuts cost and strips PII), and where to send it. The **Azure Monitor Agent (AMA)** (which replaced the retired MMA, August 31, 2024) is governed by DCRs.
- **Analytics rule** — Detection logic in Sentinel. *Scheduled* (KQL + lookback) is the workhorse; *NRT* runs ~every minute; *Anomaly* writes to the Anomalies table (no alerts); *Fusion* correlates many low-fidelity alerts into multistage incidents; *Microsoft security* turns other MS alerts into incidents. **Fusion and Microsoft-security rules auto-disable** under the Defender portal (XDR owns incident creation).
- **Automation rule** — Sentinel's central orchestrator: triggers on incident create/update or alert create; can tag/assign/close/add-tasks/run-playbooks in order without code.
- **Playbook** — An **Azure Logic Apps** workflow performing the actual response (isolate device, disable user, ticket). The Sentinel service account needs **Microsoft Sentinel Automation Contributor** on the playbook's resource group to run it.
- **MITRE ATT&CK** — The adversary tactics/techniques knowledge base; matrices **Enterprise, Mobile, ICS**. Sentinel's MITRE page (aligned to ATT&CK v18) shows current coverage (active rules) and simulated coverage (available templates).
- **Microsoft Purview Audit** — The M365 audit-log backbone. *Standard* gives baseline logging; **Premium** adds longer retention and intelligent insights such as **MailItemsAccessed** (essential for BEC forensics).

### Apps, M365 & strategy — [[07-apps-m365-data-protection|Unit 7]] and [[08-architecture-strategy-capstone|Unit 8]]

- **Azure API Management (APIM)** — Managed API gateway applying security policies (`validate-jwt`, `validate-azure-ad-token`, `ip-filter`) at inbound/backend/outbound stages. **Subscription keys are weak alone** — use OAuth in addition; they have no built-in expiry/rotation. Deploy WAF upstream and have the **backend re-validate tokens** (defense in depth).
- **Defender for Office 365** — Email/collaboration protection: Safe Links, Safe Attachments, anti-phishing (P2 adds Threat Explorer, AIR, Attack Simulation).
- **Defender for Cloud Apps (MDCA)** — CASB: Shadow IT discovery, OAuth app governance, real-time session policies via Conditional Access App Control.
- **Microsoft Intune** — Device/app management (compliance policies, configuration profiles, app protection/MAM); compliance state feeds Conditional Access.
- **Microsoft 365 Copilot data controls** — Copilot operates **within the M365 service boundary** and honors existing permissions; for encrypted content the user must have **EXTRACT and VIEW** usage rights. Generated content inherits the **highest-priority (most restrictive)** source label. **Oversharing is the #1 risk**. DLP for Copilot and Endpoint DLP add guardrails.
- **STRIDE** — Threat-modeling framework: Spoofing, Tampering, Repudiation, Information disclosure, Denial of service, Elevation of privilege.
- **DevSecOps (Defender for Cloud DevOps Security)** — Connects GitHub / Azure DevOps / GitLab for in-pipeline code, secret, and IaC scanning.
- **MCRA (Microsoft Cybersecurity Reference Architectures)** — Technical reference *architectures* (updated April 2025), part of the Security Adoption Framework (SAF). *MCRA = what the architecture looks like; MCSB = which controls you must meet.*
- **CAF (Cloud Adoption Framework)** — Organizational/process adoption lifecycle (Strategy → Plan → Ready → Adopt → Govern → Manage); hosts **Azure landing zones** (management-group hierarchy, policy guardrails, hub-spoke, identity/management/connectivity subscriptions).
- **WAF (Well-Architected Framework)** — Workload-level design across five pillars: Reliability, Security, Cost Optimization, Operational Excellence, Performance Efficiency. *Not the Web Application Firewall.*
- **Zero Trust** — Principles: verify explicitly, use least-privilege access, assume breach.
- **RaMP (Rapid Modernization Plan)** — The project-management layer of Zero Trust: prioritized quick-win checklists. Two distinct RaMPs exist — the **Zero Trust RaMP** (access) and the **Privileged Access RaMP**.
- **BCDR** — Business Continuity & Disaster Recovery. **Azure Site Recovery (ASR)** = replication/failover (DR ≠ backup); **Azure Backup immutable vault + soft delete + multi-user authorization (MUA)** protect recovery points. Ransomware priority order: **(1) secure backups → (2) privileged access → (3) the rest**.

---

## B. Exam-objective coverage map

> [!note] These topic titles are our own
> The titles below are short summaries written for this guide. They are not Microsoft's exam objectives and they group several of them together. For the official list, read Microsoft's study guide for [AZ-500](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/az-500) and [SC-100](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/sc-100).

Each topic is assigned to **exactly one** unit (**32 AZ-500 + 36 SC-100 = 68** topics). The recurring pattern: **AZ-500 = operate/configure; SC-100 = design/evaluate** the same surface.

### Per-unit counts

| Unit | AZ-500 | SC-100 |
|---|---:|---:|
| [[01-identity-access-foundations\|Unit 1 — Identity]] | 5 | 7 |
| [[02-secure-networking\|Unit 2 — Networking]] | 7 | 2 |
| [[03-data-storage-keyvault\|Unit 3 — Data/Key Vault]] | 6 | 4 |
| [[04-secure-compute-containers\|Unit 4 — Compute/Containers]] | 4 | 5 |
| [[05-posture-governance-defender-cloud\|Unit 5 — Posture/Governance]] | 6 | 5 |
| [[06-secops-siem-xdr-soar\|Unit 6 — SecOps]] | 3 | 3 |
| [[07-apps-m365-data-protection\|Unit 7 — Apps & M365]] | 1 | 5 |
| [[08-architecture-strategy-capstone\|Unit 8 — Capstone]] | 0 | 5 |
| **Total** | **32** | **36** |

### AZ-500 objective → unit

#### [[01-identity-access-foundations|Unit 1 — Identity, Access & Privileged Access]] (5)
- Role assignment and custom role definitions
- Just-in-time privilege with PIM
- MFA and Conditional Access for Azure
- App registrations, permissions and consent
- Non-human identities: service principals and managed identities

#### [[02-secure-networking|Unit 2 — Secure Networking & Edge Protection]] (7)
- Traffic filtering, routing and central network management
- Network-to-network links: peering, VPN, Virtual WAN and ExpressRoute encryption
- Private access to PaaS: endpoints and Private Link
- Isolating App Service, Functions, ASE and SQL Managed Instance
- Firewalls and network monitoring
- Web entry points: TLS, Application Gateway, Front Door and WAF
- DDoS protection choices

#### [[03-data-storage-keyvault|Unit 3 — Data, Storage & Key Management]] (6)
- Who and what can reach storage, Files and Blobs
- Data resilience: deletion, versioning, immutability and backups
- Storage encryption and customer-supplied keys
- Azure SQL sign-in and auditing
- SQL data protection: TDE, masking and Always Encrypted
- Key Vault permissions, networking and object lifecycle

#### [[04-secure-compute-containers|Unit 4 — Secure Compute, Containers & Endpoint Baselines]] (4)
- Administrator access to VMs: Bastion and JIT
- VM disk encryption options
- AKS isolation, identity and monitoring
- Container registry access and container runtime monitoring

#### [[05-posture-governance-defender-cloud|Unit 5 — Posture, Governance, Multicloud & Compliance]] (6)
- Azure Policy guardrails
- Controls for backups and assets
- Secure Score, inventory and compliance standards
- Onboarding other clouds and DevOps platforms
- External attack surface with Defender EASM
- Workload protection plans, agentless scanning and vulnerability management

#### [[06-secops-siem-xdr-soar|Unit 6 — Security Operations: Sentinel, Defender XDR, SOAR]] (3)
- Defender for Cloud alerts and automated response
- Network telemetry collection with DCRs
- Sentinel ingestion, detection and automation

#### [[07-apps-m365-data-protection|Unit 7 — Application, API & M365 Data Protection]] (1)
- API Management hardening

### SC-100 objective → unit

#### [[01-identity-access-foundations|Unit 1 — Identity, Access & Privileged Access]] (7)
- Access architecture across cloud, hybrid and SaaS estates
- Tenant design with hybrid, external and decentralized identities
- Modern sign-in strategy: Conditional Access, continuous evaluation and risk
- Active Directory hardening and resilience
- Delegation and governance of privilege: PIM, entitlements and access reviews
- Privileged administration: secured workstations and tenant management
- Workload identities and permission right-sizing with CIEM

#### [[02-secure-networking|Unit 2 — Secure Networking & Edge Protection]] (2)
- Reviewing network architecture
- Security Service Edge: Entra Internet Access and Private Access

#### [[03-data-storage-keyvault|Unit 3 — Data, Storage & Key Management]] (4)
- Secret, key and certificate strategy
- Data discovery, classification and threat priorities
- Encryption architecture for stored and moving data
- Protecting SQL, Synapse, Cosmos DB and storage, with Defender plans

#### [[04-secure-compute-containers|Unit 4 — Secure Compute, Containers & Endpoint Baselines]] (5)
- Server, client and mobile hardening baselines, including Windows LAPS
- IoT, embedded and industrial (OT/ICS) protection
- Container and orchestrator requirements
- What to lock down in each cloud service model
- Securing Azure AI services

#### [[05-posture-governance-defender-cloud|Unit 5 — Posture, Governance, Multicloud & Compliance]] (5)
- Measuring posture: Secure Score and the cloud security benchmark
- Hybrid and multicloud posture with Defender for Cloud and Arc
- Exposure management and the external attack surface
- From regulations to Azure Policy controls
- Compliance and privacy with Purview and Priva

#### [[06-secops-siem-xdr-soar|Unit 6 — Security Operations: Sentinel, Defender XDR, SOAR]] (3)
- XDR with SIEM architecture and central audit logs
- SOC workflows and SOAR
- Detection coverage measured against MITRE ATT&CK

#### [[07-apps-m365-data-protection|Unit 7 — Application, API & M365 Data Protection]] (5)
- Microsoft 365 workload protection: Defender, Intune and posture metrics
- Microsoft 365 and Copilot data protection
- Application portfolio risk and threat modelling
- Secure development lifecycle strategy
- API, web application and WAF design

#### [[08-architecture-strategy-capstone|Unit 8 — Capstone: Strategy & Resiliency]] (5)
- Ransomware resilience, continuity and recovery
- Ranking critical assets and keeping them updated
- Reference architectures and threat-based best practices
- Zero Trust modernization with RaMP
- Cloud Adoption and Well-Architected governance, landing zones and DevSecOps

---

## C. Consolidated authoritative references

Deduplicated across all units. The two official study guides are listed once each (URL variants normalized to the canonical `learn.microsoft.com/credentials/...` form).

### Official exam study guides

- [AZ-500 study guide](https://learn.microsoft.com/credentials/certifications/resources/study-guides/az-500)
- [SC-100 study guide](https://learn.microsoft.com/credentials/certifications/resources/study-guides/sc-100)

### Identity & access — [[01-identity-access-foundations|Unit 1 — Identity, Access & Privileged Access]]

- [Configure PIM](https://learn.microsoft.com/entra/id-governance/privileged-identity-management/pim-configure)
- [PIM getting started](https://learn.microsoft.com/entra/id-governance/privileged-identity-management/pim-getting-started)
- [PIM deployment plan](https://learn.microsoft.com/entra/id-governance/privileged-identity-management/pim-deployment-plan)
- [PIM — change default settings](https://learn.microsoft.com/entra/id-governance/privileged-identity-management/pim-how-to-change-default-settings)
- [PIM for Groups](https://learn.microsoft.com/entra/id-governance/privileged-identity-management/concept-pim-for-groups)
- [Entra ID Governance licensing fundamentals](https://learn.microsoft.com/entra/id-governance/licensing-fundamentals)
- [Azure custom roles](https://learn.microsoft.com/azure/role-based-access-control/custom-roles)
- [Azure RBAC scope overview](https://learn.microsoft.com/azure/role-based-access-control/scope-overview)
- [Azure role definitions](https://learn.microsoft.com/azure/role-based-access-control/role-definitions)
- [Permissions and consent overview](https://learn.microsoft.com/entra/identity-platform/permissions-consent-overview)
- [Microsoft Graph permissions overview](https://learn.microsoft.com/graph/permissions-overview)
- [Managed identities overview](https://learn.microsoft.com/entra/identity/managed-identities-azure-resources/overview)
- [Workload identity federation](https://learn.microsoft.com/entra/workload-id/workload-identity-federation)
- [Workload identity federation — considerations](https://learn.microsoft.com/entra/workload-id/workload-identity-federation-considerations)
- [Conditional Access overview](https://learn.microsoft.com/entra/identity/conditional-access/overview)
- [Continuous access evaluation](https://learn.microsoft.com/entra/identity/conditional-access/concept-continuous-access-evaluation)
- [Secure with CAE](https://learn.microsoft.com/security/zero-trust/develop/secure-with-cae)
- [Protected actions overview](https://learn.microsoft.com/entra/identity/role-based-access-control/protected-actions-overview)
- [Cross-tenant access overview](https://learn.microsoft.com/entra/external-id/cross-tenant-access-overview)
- [External identities overview](https://learn.microsoft.com/entra/external-id/external-identities-overview)
- [App objects and service principals](https://learn.microsoft.com/entra/identity-platform/app-objects-and-service-principals)
- [Expose web API scopes](https://learn.microsoft.com/entra/identity-platform/scenario-protected-web-api-expose-scopes)
- [Decentralized identifiers overview (Verified ID)](https://learn.microsoft.com/entra/verified-id/decentralized-identifier-overview)
- [Permissions Management in Defender for Cloud (CIEM)](https://learn.microsoft.com/azure/defender-for-cloud/permissions-management)
- [Privileged access model](https://learn.microsoft.com/security/privileged-access-workstations/privileged-access-access-model)
- [Zero Trust — privileged access](https://learn.microsoft.com/security/zero-trust/security-concept-privileged-access)

### Data, storage & key management — [[03-data-storage-keyvault|Unit 3 — Data, Storage & Key Management]]

- [Key Vault recovery (soft-delete & purge protection)](https://learn.microsoft.com/azure/key-vault/general/key-vault-recovery)
- [Key Vault backup](https://learn.microsoft.com/azure/key-vault/general/backup)
- [Configure key rotation](https://learn.microsoft.com/azure/key-vault/keys/how-to-configure-key-rotation)
- [Key Vault RBAC guide](https://learn.microsoft.com/azure/key-vault/general/rbac-guide)
- [Key Vault network security](https://learn.microsoft.com/azure/key-vault/general/network-security)
- [Managed HSM soft-delete overview](https://learn.microsoft.com/azure/key-vault/managed-hsm/soft-delete-overview)
- [Storage account access keys](https://learn.microsoft.com/azure/storage/common/storage-account-keys-manage)
- [Prevent Shared Key authorization](https://learn.microsoft.com/azure/storage/common/shared-key-authorization-prevent)
- [Storage SAS overview](https://learn.microsoft.com/azure/storage/common/storage-sas-overview)
- [Azure Files Active Directory overview](https://learn.microsoft.com/azure/storage/files/storage-files-active-directory-overview)
- [Storage Service Encryption](https://learn.microsoft.com/azure/storage/common/storage-service-encryption)
- [Enable infrastructure encryption](https://learn.microsoft.com/azure/storage/common/infrastructure-encryption-enable)
- [Customer-managed keys overview (storage)](https://learn.microsoft.com/azure/storage/common/customer-managed-keys-overview)
- [Immutable storage overview](https://learn.microsoft.com/azure/storage/blobs/immutable-storage-overview)
- [TDE overview](https://learn.microsoft.com/azure/azure-sql/database/transparent-data-encryption-tde-overview)
- [TDE with customer-managed key (BYOK)](https://learn.microsoft.com/azure/azure-sql/database/transparent-data-encryption-byok-overview)
- [Always Encrypted](https://learn.microsoft.com/sql/relational-databases/security/encryption/always-encrypted-database-engine)
- [Always Encrypted with secure enclaves — plan](https://learn.microsoft.com/azure/azure-sql/database/always-encrypted-enclaves-plan)
- [Dynamic Data Masking overview](https://learn.microsoft.com/azure/azure-sql/database/dynamic-data-masking-overview)
- [Data Discovery & Classification](https://learn.microsoft.com/azure/azure-sql/database/data-discovery-and-classification-overview)
- [Azure SQL auditing overview](https://learn.microsoft.com/azure/azure-sql/database/auditing-overview)
- [Defender for Storage introduction](https://learn.microsoft.com/azure/defender-for-cloud/defender-for-storage-introduction)
- [Defender for Databases overview](https://learn.microsoft.com/azure/defender-for-cloud/defender-for-databases-overview)
- [Defender for Azure Cosmos DB](https://learn.microsoft.com/azure/defender-for-cloud/concept-defender-for-cosmos)

### Compute, containers & endpoints — [[04-secure-compute-containers|Unit 4 — Secure Compute, Containers & Endpoint Baselines]]

- [Azure Bastion configuration settings](https://learn.microsoft.com/azure/bastion/configuration-settings)
- [Bastion SKU comparison](https://learn.microsoft.com/azure/bastion/bastion-sku-comparison)
- [JIT VM access overview](https://learn.microsoft.com/azure/defender-for-cloud/just-in-time-access-overview)
- [Disk encryption overview (VM)](https://learn.microsoft.com/azure/virtual-machines/disk-encryption-overview)
- [Confidential VM overview](https://learn.microsoft.com/azure/confidential-computing/confidential-vm-overview)
- [AKS cluster authentication concepts](https://learn.microsoft.com/azure/aks/concepts-cluster-authentication)
- [AKS identity concepts](https://learn.microsoft.com/azure/aks/concepts-identity)
- [AKS Entra ID control-plane authentication](https://learn.microsoft.com/azure/aks/entra-id-control-plane-authentication)
- [AKS workload identity overview](https://learn.microsoft.com/azure/aks/workload-identity-overview)
- [Defender for Containers introduction](https://learn.microsoft.com/azure/defender-for-cloud/defender-for-containers-introduction)
- [Defender for Containers support matrix](https://learn.microsoft.com/azure/defender-for-cloud/support-matrix-defender-for-containers)
- [ACR authentication](https://learn.microsoft.com/azure/container-registry/container-registry-authentication)
- [ACR RBAC built-in roles overview](https://learn.microsoft.com/azure/container-registry/container-registry-rbac-built-in-roles-overview)
- [ACR RBAC ABAC repository permissions](https://learn.microsoft.com/azure/container-registry/container-registry-rbac-abac-repository-permissions)
- [ACR token-based repository permissions](https://learn.microsoft.com/azure/container-registry/container-registry-token-based-repository-permissions)
- [Windows LAPS overview](https://learn.microsoft.com/windows-server/identity/laps/laps-overview)
- [Windows LAPS concepts](https://learn.microsoft.com/windows-server/identity/laps/laps-concepts-overview)
- [Defender for IoT organizations overview](https://learn.microsoft.com/azure/defender-for-iot/organizations/overview)
- [Microsoft cloud security benchmark — introduction](https://learn.microsoft.com/security/benchmark/azure/introduction)

### Security operations — [[06-secops-siem-xdr-soar|Unit 6 — Security Operations: Sentinel, Defender XDR, SOAR]]

- [Sentinel threat detection](https://learn.microsoft.com/azure/sentinel/threat-detection)
- [Sentinel automation overview](https://learn.microsoft.com/azure/sentinel/automation/automation)
- [Automate incident handling with automation rules](https://learn.microsoft.com/azure/sentinel/automate-incident-handling-with-automation-rules)
- [Playbook triggers and actions](https://learn.microsoft.com/azure/sentinel/automation/playbook-triggers-actions)
- [Automate responses with playbooks](https://learn.microsoft.com/azure/sentinel/automation/automate-responses-with-playbooks)
- [Defender XDR + Sentinel integration](https://learn.microsoft.com/azure/sentinel/microsoft-365-defender-sentinel-integration)
- [Onboard Sentinel to the unified portal](https://learn.microsoft.com/unified-secops/microsoft-sentinel-onboard)
- [Sentinel workspaces in the Defender portal](https://learn.microsoft.com/azure/sentinel/workspaces-defender-portal)
- [Sentinel MITRE ATT&CK coverage](https://learn.microsoft.com/azure/sentinel/mitre-coverage)
- [Scheduled analytics rules overview](https://learn.microsoft.com/azure/sentinel/scheduled-rules-overview)
- [Work with anomaly rules](https://learn.microsoft.com/azure/sentinel/work-with-anomaly-rules)
- [Compare analytics rules and custom detections](https://learn.microsoft.com/azure/sentinel/compare-analytics-rules-custom-detections)
- [Map data fields to entities](https://learn.microsoft.com/azure/sentinel/map-data-fields-to-entities)
- [Enable Sentinel auditing & health monitoring](https://learn.microsoft.com/azure/sentinel/enable-monitoring)
- [SIEM + XDR overview (Zero Trust)](https://learn.microsoft.com/security/zero-trust/siem-xdr-overview)
- [Data Collection Rule overview](https://learn.microsoft.com/azure/azure-monitor/essentials/data-collection-rule-overview)
- [Microsoft Purview Audit solutions overview](https://learn.microsoft.com/purview/audit-solutions-overview)
- [MITRE ATT&CK](https://attack.mitre.org/)

### Apps, M365 & strategy — [[07-apps-m365-data-protection|Unit 7]] and [[08-architecture-strategy-capstone|Unit 8]]

- [Well-Architected service guide — API Management](https://learn.microsoft.com/azure/well-architected/service-guides/azure-api-management)
- [APIM authentication & authorization overview](https://learn.microsoft.com/azure/api-management/authentication-authorization-overview)
- [Mitigate OWASP API threats in APIM](https://learn.microsoft.com/azure/api-management/mitigate-owasp-api-threats)
- [APIM subscriptions — manage subscription keys](https://learn.microsoft.com/azure/api-management/api-management-subscriptions)
- [validate-jwt policy](https://learn.microsoft.com/azure/api-management/validate-jwt-policy)
- [Microsoft 365 Copilot — architecture, data protection & auditing](https://learn.microsoft.com/microsoft-365/copilot/microsoft-365-copilot-architecture-data-protection-auditing)
- [Microsoft Purview data security for Microsoft 365 Copilot](https://learn.microsoft.com/purview/ai-m365-copilot)
- [Configure a secure & governed data foundation for Microsoft 365 Copilot](https://learn.microsoft.com/microsoft-365/copilot/configure-secure-governed-data-foundation-microsoft-365-copilot)
- [Zero Trust for Microsoft 365 Copilot](https://learn.microsoft.com/security/zero-trust/copilots/zero-trust-microsoft-365-copilot)
- [Microsoft Cybersecurity Reference Architectures (MCRA)](https://learn.microsoft.com/security/adoption/mcra)
- [MCSB v1 overview](https://learn.microsoft.com/security/benchmark/azure/overview-mcsb-v1)
- [Defender for Cloud regulatory-compliance FAQ](https://learn.microsoft.com/azure/defender-for-cloud/faq-regulatory-compliance)
- [Zero Trust RaMP overview](https://learn.microsoft.com/security/zero-trust/zero-trust-ramp-overview)
- [RaMP — explicitly validate trust for all access requests](https://learn.microsoft.com/security/zero-trust/user-access-productivity-validate-trust)
- [Security Rapid Modernization Plan (privileged access)](https://learn.microsoft.com/security/privileged-access-workstations/security-rapid-modernization-plan)
- [Rapidly modernize security posture](https://learn.microsoft.com/security/zero-trust/adopt/rapidly-modernize-security-posture)
- [Secure remote & hybrid work (RaMP plan phase)](https://learn.microsoft.com/security/zero-trust/adopt/secure-remote-hybrid-work)
- [Azure landing zones](https://learn.microsoft.com/azure/cloud-adoption-framework/ready/landing-zone/)
- [Azure Well-Architected Framework](https://learn.microsoft.com/azure/well-architected/)
- [Azure Backup immutable vault](https://learn.microsoft.com/azure/backup/backup-azure-immutable-vault-concept)

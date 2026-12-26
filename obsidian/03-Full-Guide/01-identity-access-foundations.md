---
title: "Identity, Access & Privileged Access — Full Guide"
aliases:
  - "10-Identity-Access-Foundations"
  - "Identity Access & Privileged Access — Full Guide"
tags:
  - az500
  - sc100
  - identity
  - entra
  - rbac
  - pim
  - conditional-access
  - zero-trust
  - full-guide
tier: full
---

# Identity, Access & Privileged Access — Full Guide

> **Unit 1 of 8.** The comprehensive full-coverage note for *Identity, Access & Privileged Access (Entra, RBAC, PIM, Conditional Access)*.
> **Companion notes:** quick recall in [[01-Cheat-Sheet#1 Identity, Access & Privileged Access|the cheat-sheet section]] · the highest-yield concepts in [[02-High-ROI-Explanations#Unit 1 — Identity, Access & Privileged Access|the High-ROI entry]] · date-sensitive facts, glossary, and the deprecation timeline in [[99-Appendix]].
> **Prerequisites:** none. Identity is the front-loaded Zero Trust control plane and the universal prerequisite for every later unit — see the sequencing rationale in [[00-Strategy-and-Map]].

> [!abstract] The organizing axis
> **AZ-500 operates the control; SC-100 designs and evaluates it.** Every concept below is taught operationally first (the knob you turn), then the design/governance layer is attached as a small delta for the same primitive. *AZ-500 turns the knobs; SC-100 decides which knobs exist and why.*

Identity is the Zero Trust control plane and the prerequisite for every later unit. This unit owns the identity primitives end to end. Where identity is merely a *consumer* or *signal source*, the relevant unit is referenced rather than re-taught: Key Vault (the [[30-Data-Storage-KeyVault|Data, Storage & Key Management]] unit teaches the vault; here we wire a managed identity to it), Entra Internet/Private Access SSE (the [[20-Secure-Networking|Secure Networking]] unit), Defender for Identity AD *attack detection* and Identity Protection risk *engine internals* (the [[70-SecOps-SIEM-XDR-SOAR|Security Operations]] unit), Intune device compliance (the [[40-Secure-Compute-Containers|Secure Compute & Endpoint]] unit), and Azure Policy governance (the [[60-Posture-Governance-Compliance|Posture & Governance]] unit).

---

## 1. Microsoft Entra ID as the identity foundation (hybrid + multicloud)

Entra ID is the cloud IdP providing SSO, the directory of users/groups/apps, and the issuer of tokens. SC-100 has you architect the tenant across hybrid and multicloud estates; AZ-500 assumes the tenant exists and you operate within it.

### Hybrid identity sync

On-prem AD DS is synchronized into Entra via **Microsoft Entra Connect Sync** (server-based, the traditional full-featured engine) or **Entra Cloud Sync** (lightweight agent, multi-forest, Microsoft-managed). Three authentication methods, in increasing order of cloud trust:

- **Password Hash Synchronization (PHS)** — a *hash of the on-prem password hash* syncs to the cloud and Entra authenticates locally. Simplest and most resilient (survives an on-prem outage), and it enables **leaked-credential detection**. This is the **default recommendation**.
- **Pass-Through Authentication (PTA)** — credential validation happens *on-prem* via lightweight agents; no password material lands in the cloud, but you carry an on-prem dependency for every sign-in.
- **Federation (AD FS)** — an external Security Token Service; the most complex option with the largest attack surface. Microsoft actively steers customers *away* from AD FS toward cloud authentication — the **AD FS-to-Entra migration** is an SC-100-relevant modernization play.

### Multicloud

Entra federates to AWS/GCP for human SSO, and **workload identity federation** (§6) handles non-human identities across clouds. SC-100 frames Entra as the **single control plane** spanning SaaS / PaaS / IaaS / on-prem / multicloud.

> [!note] AZ-500 ↔ SC-100
> **AZ-500** operates within an existing tenant. **SC-100** designs the Entra ID solution itself — sync topology, auth method choice (PHS as default), AD FS retirement, and the multicloud federation strategy.

---

## 2. Azure RBAC vs Microsoft Entra roles — two separate authorization systems

This distinction is the single most heavily tested identity concept and the most common distractor source on both exams. **They are separate systems with separate stores.**

| | **Azure RBAC** | **Microsoft Entra roles** |
|---|---|---|
| Controls | Azure **resources** (control + data plane) | **Tenant/directory** objects (users, groups, apps, CA policies) |
| Scope | Management group → subscription → resource group → resource (inherits down) | Tenant-wide (some scopable to AU or to a specific app) |
| Definition | `Actions` / `NotActions` / `DataActions` / `NotDataActions` + `AssignableScopes` | Fixed permission sets; custom roles via Entra role permissions |
| Stored in | Azure Resource Manager | Microsoft Entra ID |
| Example roles | Owner, Contributor, Reader, **User Access Administrator**, **RBAC Administrator** | Global Administrator, Privileged Role Administrator, User Administrator |

### Azure RBAC mechanics

A **role assignment** binds **three things**: a **security principal** (user, group, service principal, or managed identity) + a **role definition** + a **scope**. Scope has **four nested levels** — **management group → subscription → resource group → resource** — and permissions **inherit downward**, so a role granted at subscription scope applies to every RG and resource beneath it. Least privilege means assigning at the **narrowest** scope that works.

A role definition lists `Actions` and `NotActions` (control plane — managing the resource) and `DataActions` / `NotDataActions` (data plane — e.g. reading a blob's *contents* vs managing the storage account). Critically:

> [!warning] `NotActions` / `NotDataActions` are NOT deny rules
> They merely **subtract** from a wildcard *within that one definition*. If a **second** assignment grants the same action, the user **is allowed** — RBAC is additive across assignments. True deny requires **Azure deny assignments** (created by Blueprints / managed apps), which override allow.

### Built-in roles to know cold

- **Owner** — full access *plus* the right to grant access (manage role assignments).
- **Contributor** — full access to manage resources, *except* it **cannot grant access** (no role assignments).
- **Reader** — view only.
- **User Access Administrator** — manage *access* only (role assignments), no resource operations.
- **Role Based Access Control Administrator** — assign roles but **constrained**: it can be scoped so a delegate may hand out only specific roles. This is the **least-privilege delegation role**, unlike Owner which can grant anything.

> [!example] Owner vs UAA vs RBAC Administrator
> Owner = full + grant access. User Access Administrator = grant access *only*. RBAC Administrator = grant access but constrained to a least-privilege delegation set. When the exam asks "who can delegate role assignments without granting full control," the answer is **RBAC Administrator**, not Owner.

### Microsoft Entra roles

These authorize operations on **directory objects** — managing users, groups, app registrations, Conditional Access, etc. Examples: **Global Administrator**, **Privileged Role Administrator** (manages role assignments and PIM), **User Administrator**, **Application Administrator**, **Security Administrator**. They are tenant-wide by default; some can be scoped to an **administrative unit (AU)** or to specific app objects. Custom Entra roles are built from Entra role permissions and require **Entra ID P1**.

> [!example] The two-assignment trap (worked)
> A help-desk engineer must reset passwords AND restart VMs in one resource group. **Two assignments are required:** the Entra **User Administrator** role for password reset (a *directory* operation) and the Azure **Virtual Machine Contributor** role at the RG scope for the restart (a *resource* operation). Azure Owner does nothing for password reset; Global Administrator does nothing for the VM. The trap answer hands out Global Admin "to be safe" — wrong on least privilege and wrong on which *system* the operation lives in.

### Custom Azure roles (AZ-500 topic)

Start from a built-in role and edit the JSON. Hard limits and edge cases to memorize:

- **5,000 custom roles per tenant** (2,000 for Azure operated by 21Vianet).
- Only **one wildcard per action string**.
- `AssignableScopes` **cannot be root** (`/`) and **cannot contain wildcards**.
- Only **one management group** may appear in `AssignableScopes`.
- A role containing **`DataActions` cannot be assigned at management-group scope** (it can still be *defined* with a mgmt group in scope, but assigned only at subscription scope or lower).

A common real-world driver is the **role-assignment limit per scope**: collapsing several built-in roles held by one principal into a single custom role frees assignment slots.

> [!note] AZ-500 ↔ SC-100
> **AZ-500:** assign the right built-in/custom role at the right scope and troubleshoot limit errors. **SC-100:** design the *delegation model* — who can grant what — mapped onto the **enterprise access model** (§9), and evaluate whether assignments respect least privilege.

---

## 3. Privileged Identity Management (PIM)

PIM delivers **just-in-time, time-bound, audited** privilege, and is the engineering answer to "minimize standing admin rights." It requires **Entra ID P2 or Entra ID Governance**, licensed **per user** who holds an eligible/time-bound assignment, who can approve or reject activation requests, or who is assigned to or performs access reviews.

### Assignment model — eligible vs active

Every assignment is **eligible** (the user must perform an action — *activation* — before the privileges apply) or **active** (privileges apply immediately). Combined with optional start/end dates this yields **four shapes**:

1. Permanent eligible
2. Permanent active
3. Time-bound eligible
4. Time-bound active

> [!tip] Target state
> **Zero permanent *active* assignments** except break-glass. Everything else should be eligible (activate just-in-time) or at least time-bound.

### Activation (role) settings — configured per role

- Maximum activation **duration**.
- Require **MFA** on activation. (Nuance: MFA can be enforced on *eligible* activation; for an *active* assignment PIM can require MFA only at assignment time, since the user is already active.)
- Require **justification** and/or **ticket information**.
- Require **approval** — approvers need no role themselves; Microsoft recommends **≥2 approvers**.
- Require a **Conditional Access authentication context** — ties activation to a CA policy (e.g. phishing-resistant MFA + compliant device).

> [!danger] Lockout trap
> If approval is *required*, **no approvers are configured**, and all Global/Privileged Role Admins are merely *eligible*, you can lock yourself out of activation entirely. This is precisely why break-glass accounts stay permanent-active and excluded.

### Scope of PIM

PIM manages **Microsoft Entra roles**, **Azure resource roles** (integrated directly into the resource's *Access control (IAM)* blade), and **PIM for Groups** — making membership/ownership of a group eligible, which indirectly gates **any** access the group confers (roles, app assignments, SaaS access).

> [!example] PIM for Groups — activate twice
> For an Azure role assigned to a PIM-enabled group, the user **activates twice**: first the **group membership**, then the **role**. Miss the first activation and the role activation has nothing to attach to.

### Break-glass

Keep **two cloud-only emergency Global Administrator accounts**, **permanently active**, **not assigned to specific individuals**, **excluded from Conditional Access and PIM**, with credentials split and stored offline. License expiry of P2 removes *eligible* assignments and ends access reviews but leaves *permanent* assignments intact — another reason break-glass is permanent-active.

> [!note] AZ-500 ↔ SC-100
> **AZ-500:** work hands-on in PIM: who is eligible for what, and on which activation rules. **SC-100:** judge the governance model — PIM **+ access reviews** (recurring attestation of who still needs access, including guests) **+ entitlement management** (access packages bundling group/app/SaaS access with approval workflows and expiration) as one coherent identity-governance program, and design privileged-role delegation per the enterprise access model.

---

## 4. MFA and Conditional Access

### MFA — three delivery models (knowing which to recommend is tested)

- **Conditional Access-based MFA** — the modern, granular approach (require MFA only under risky conditions). Needs **Entra ID P1**. **Preferred.**
- **Per-user MFA** — legacy, applies to all sessions with no conditionality. **Avoid for new designs.**
- **Security defaults** — free, all-or-nothing baseline (MFA for admins and all users, blocks legacy auth). For tenants without P1; **mutually exclusive with CA policies**.

> [!info] Mandatory admin MFA
> Microsoft has moved to **mandatory MFA for administrative access** to the Azure portal, Azure CLI, Azure PowerShell, and other admin surfaces (phased enforcement through 2024–2025). "Admins sign in with password only" is **never** a valid end state on either exam.

### Conditional Access — the Zero Trust policy engine

CA is Microsoft's **Zero Trust policy engine**: simple **if-then** statements **evaluated after first-factor authentication** (so it is *not* a frontline defense against, e.g., DoS — the password check already happened). A policy = **assignments** (who/what) → **access controls** (grant or block).

**Signals / conditions:** user / group / role (and, in preview, agent identity), **IP / named location**, **device** (compliant via Intune, Microsoft Entra hybrid joined, or a **device filter** to target e.g. PAWs), **client app**, **sign-in / user risk** from **Entra ID Protection**, and **Defender for Cloud Apps** session signals.

**Grant controls:** *block*; or require one/more of — **MFA**, **authentication strength** (named methods, e.g. *phishing-resistant MFA* = FIDO2 / Windows Hello / certificate), **compliant device**, **hybrid-joined device**, **approved client app**, **app protection policy**, **password change**, **terms of use**.

**Session controls:** sign-in frequency, persistent browser, **app-enforced restrictions**, Defender for Cloud Apps conditional access app control, and **continuous access evaluation**.

> [!example] Gate privilege elevation with hardware MFA on a managed device (worked)
> Requirement: "admins activating a privileged role must use a phishing-resistant method from a compliant device." Create a CA policy targeting the PIM **authentication context**, granting access only with authentication-strength = phishing-resistant MFA **AND** device = compliant; then configure PIM to **require that context on activation**. Privilege elevation is now gated by hardware-backed MFA on a managed device.

> [!tip] Design discipline (SC-100: checking CA against Zero Trust)
> Structure policies around **personas** (admins, internal users, guests, workload identities); **always exclude break-glass**; require **phishing-resistant MFA for admins**; require **compliant/hybrid device** for sensitive apps; **block legacy authentication**; and validate with **report-only** mode before enforcing.

### Continuous Access Evaluation (CAE)

CAE solves the access-token latency problem. Standard access tokens live **60–90 minutes**, so a disabled user keeps access until expiry. CAE has Entra **push critical events** to CAE-capable resource APIs (Exchange Online, SharePoint, Microsoft Graph, Teams) in **near-real-time**:

- Account **disabled or deleted**
- Password **changed or reset**
- **MFA enabled**
- Admin **token revocation** (admin explicitly revokes all refresh tokens)
- **Entra ID Protection elevated (high) user risk**
- (CAE-enabled resources can also enforce **location-based** CA-policy changes mid-session)

**Critical-event evaluation needs no Conditional Access policy and works in any tenant**; CA-policy evaluation (e.g. location) is the part that re-checks your policies. Note **SharePoint Online does not honor user-risk events** — a tested exception.

As a resilience benefit, with CAE the resource-API token lifetime can **increase by up to 28 hours** (proactively refreshed by **MSAL**) instead of 60–90 minutes — longer-lived yet revocable in near-real-time, so you gain *both* security and resiliency.

### Protected actions

**Protected actions** add a CA **authentication-context** requirement to the highest-impact Entra operations *themselves* — e.g. modifying or deleting **Conditional Access policies** or editing **cross-tenant access settings**. This stops a compromised admin token from dismantling the very controls protecting the tenant. (It *defends the defenses*.)

### Risk scoring (SC-100 sign-in design)

Entra ID Protection computes **sign-in risk** (this authentication) and **user risk** (account likely compromised). CA **risk-based policies** then force MFA on medium-risk sign-ins and a secure password change on high user risk. The detection *internals* belong to the Defender / Identity-Protection unit ([[70-SecOps-SIEM-XDR-SOAR|Security Operations]]); **here you *consume* the risk signal in CA**.

> [!note] AZ-500 ↔ SC-100
> **AZ-500:** implement MFA and CA policies for Azure resources. **SC-100:** own the whole sign-in architecture, deciding how CA, CAE, risk signals, protected actions and authentication strengths fit together, then test the result against Zero Trust.

---

## 5. App registrations, service principals, and managed identities

Four objects, frequently conflated. Keep them distinct.

- **Application object (app registration)** — the **global definition** of an application, created in its **home tenant**. It declares redirect URIs, exposed **scopes** (delegated permissions) and **app roles** (application permissions), requested API permissions, the **Application ID URI** (default `api://{clientId}`), and credentials (client secrets / certificates / federated credentials). **One** application object exists regardless of how many tenants use the app.
- **Service principal** — the **local instance** of an application *within* a tenant; the concrete identity that receives **role assignments**, **consent grants**, and sign-in policies. A multi-tenant app has one app object (home tenant) and a service principal in *every* tenant that consents. The portal's **Enterprise applications** blade is the **service-principal view**; **App registrations** is the **application-object view**. (Managed-identity SPs and legacy/third-party SPs also exist.)
- **Managed identity** — a service principal whose **credential lifecycle Azure fully manages** (no secret in code):
  - **System-assigned** — created on a single Azure resource, shares its lifecycle, deleted with it. Use for **1:1, self-contained** workloads.
  - **User-assigned** — an **independent Azure resource** attachable to many resources, surviving any one of them. Use for **shared identity**, pre-provisioning, or to avoid re-granting permissions on redeploy.

Code obtains tokens from the **Instance Metadata Service (IMDS)** endpoint; `DefaultAzureCredential` in the Azure SDKs picks it up transparently — no secret on disk.

> [!example] Function App → Key Vault + Storage (worked)
> A Function App must read a Key Vault secret and write to Storage. Enable a **system-assigned managed identity**, grant it **Key Vault Secrets User** and **Storage Blob Data Contributor**, and the code fetches a token from **IMDS** with no secret on disk. If five Functions need identical access, switch to a **user-assigned** identity to manage one principal instead of five. (The vault itself is taught in [[30-Data-Storage-KeyVault|Data, Storage & Key Management]].)

**Operating them (AZ-500):** day-to-day work spans the app's definition (scopes, app roles), what users and admins agree to, and the identities that run it, whether managed identities or service principals (including credential rotation for app registrations — which managed identities make unnecessary). **Hardening:** prefer managed identity over app-registration secrets; if secrets are unavoidable prefer **certificates** or **federated credentials**; audit credential expiry and over-privileged app permissions.

> [!note] AZ-500 ↔ SC-100
> **AZ-500:** keep application identities and their granted permissions in order. **SC-100:** decide how workloads prove who they are — **managed identity is the default** for Azure-hosted workloads because it removes secrets entirely; the broader strategy minimizes non-human credentials, enforces least-privilege app permissions, and applies CA to workload identities (**Workload Identities Premium** adds risk-based CA for service principals).

---

## 6. Workload identity federation (secretless, including outside Azure)

Managed identities exist only for resources running *in* Azure. For workloads **elsewhere** — **GitHub Actions**, on-prem or non-Azure **Kubernetes** (AKS / EKS / GKE), **AWS**, **GCP** — **workload identity federation** removes secrets via OIDC trust.

You configure a **federated identity credential (FIC)** on a **user-assigned managed identity** *or* an **app registration**. It is **not supported on a system-assigned managed identity.** The FIC names an external IdP by:

- **Issuer** — matches the `iss` claim (an OIDC-discovery URL).
- **Subject** — matches the `sub` claim, e.g. `repo:org/name:ref:refs/heads/main` for GitHub or `system:serviceaccount:ns:sa` for Kubernetes.
- **Audience** — **exactly one**, verified during token exchange, default `api://AzureADTokenExchange`.

At runtime the external workload presents its own IdP-issued token; Entra validates issuer / subject / audience and **exchanges it for an Entra access token — no client secret stored anywhere**.

> [!example] GitHub Actions deploys to Azure (worked)
> Instead of storing a service-principal secret in GitHub (leaks, expires), add a **federated credential** on a user-assigned managed identity (or app registration) keyed to repo / branch / environment, audience `api://AzureADTokenExchange`. The runner presents its GitHub OIDC token; Entra validates issuer/subject and returns an access token. **Zero long-lived secrets.**

> [!warning] Edge case
> FICs under one identity must be created **sequentially** — creating several in parallel triggers **409 conflicts**.

> [!note] AZ-500 ↔ SC-100
> **AZ-500:** configure the FIC. **SC-100:** design it as the **secretless workload-identity pattern across clouds**. This is the canonical fix for "stop storing a service-principal secret in the CI/CD system."

---

## 7. OAuth permissions, scopes, and consent

The Microsoft identity platform has **two permission models**:

- **Delegated permissions (scopes / `oauth2Permissions`)** — used in **delegated access**: the app acts **on behalf of a signed-in user** and is bounded by **both** its granted scopes **and** the user's own privileges. An app with delegated `Files.Read.All` reads only files the *signed-in user* can read.
- **Application permissions (app roles / app-only)** — used in **app-only access** (daemons, background services): the app acts **as itself with no user**, bounded only by the permission. An app with application `Files.Read.All` reads **every** file in the tenant. **Application permissions always require admin consent.**

**Consent** is how permissions are granted:

- **User consent** can cover low-risk **delegated** scopes (subject to tenant **user-consent policies**).
- **Admin consent** is required for **application** permissions and for high-privilege delegated permissions (e.g. `Directory.ReadWrite.All`).

The result of consent is recorded as an **`oauth2PermissionGrant`** (delegated) or an **`appRoleAssignment`** (application). **Preauthorization** lets a resource owner grant client apps without prompting users; the **`.default`** scope drives the *Grant admin consent* experience.

**Configuring scopes (AZ-500):** expose a web API's delegated scopes (e.g. `access_as_user`, with "who can consent" = admins-only or admins-and-users) and define app roles for application callers under the app registration. Scopes typically take the form `resourceURI/scopeName`; the registration portal recommends the resource URI `api://{clientId}`. To client apps, scopes appear as **delegated permissions** and app roles appear as **application permissions**.

> [!danger] The threat — illicit consent / consent phishing (worked)
> An attacker registers a malicious **multi-tenant** app and emails a consent link requesting, say, `Mail.Read`. If your tenant allows unrestricted **user consent**, one click grants a hostile app **durable, token-based** mailbox access — **no password needed**, and it **survives password resets**.
> **Mitigations (AZ-500 operate / SC-100 design):** set **user consent** to *Do not allow* or *allow for verified publishers + low-impact permissions only*; enable the **admin consent workflow** (users request → admins approve); enforce **publisher verification**; and run **app-consent / OAuth-grant audits** and access reviews of consented apps (`oauth2PermissionGrant` / `appRoleAssignment`).

> [!note] AZ-500 ↔ SC-100
> **AZ-500:** control who can use enterprise apps and which OAuth grants they hold. **SC-100:** design the authorization strategy and harden tenant administration against illicit consent.

---

## 8. External identities

- **B2B collaboration** — invite external users as **guest** objects in your **workforce** tenant; they sign in with their own home identity and can be added to groups/apps like employees.
- **B2B direct connect** — a **mutual, two-way trust** between two Entra organizations with **no guest object created** (the canonical use is **Teams shared channels**); each side configures inbound/outbound.
- **Microsoft Entra External ID in external tenants** — the **CIAM** product for customer-facing apps; the **successor to Azure AD B2C** (B2C is on a deprecation path for new tenants). Separate external tenant, customized sign-up/sign-in, social IdPs.
- **Cross-tenant access settings** — govern B2B collaboration and direct connect: **inbound/outbound** scoping by user/group/app, **trust MFA and device claims** (compliant / hybrid-joined) from the partner so guests aren't re-challenged, automatic redemption, and **cross-cloud** collaboration (Commercial ↔ Government ↔ China, partner identified by tenant ID). **No limit** on the number of partner organizations.
- **External collaboration settings** — who may invite guests, guest default permissions, and allow/deny domain lists.
- **Decentralized identity / Microsoft Entra Verified ID** — issue and verify **verifiable credentials** (e.g. proof-of-employment) that the holder controls in a wallet; the SC-100 answer for decentralized identity.

> [!note] AZ-500 ↔ SC-100
> **AZ-500:** touches enterprise-app / guest management. **SC-100:** designs the external-identity strategy — B2B vs direct connect vs External ID, cross-tenant trust posture, guest access reviews / entitlement management, and Verified ID.

---

## 9. Enterprise access model, secure admin, CIEM, AD DS hardening, PAW

### Enterprise access model

The successor to the legacy AD tier model organizes privileged access by **plane**:

- **Tier 0 = the control plane** — identity systems and anything that can grant control of the environment. Ruthlessly minimized and isolated.
- Former Tier 1 splits into a **management plane** (enterprise-wide IT admin) and a **data/workload plane** (per-workload admin, dev/DevOps).
- Former Tier 2 splits into **user access** (incl. B2B/B2C/public) and **app access** (the API surface).

**Design rule:** lower planes never control higher planes.

### Privileged Access Workstation (PAW)

A **dedicated, hardened device used *only* for administration** — the *single trusted entry point* into the control plane. Controls: **Credential Guard, Device Guard, Exploit Guard, AppLocker** application control, **BitLocker**, Intune-managed with a security baseline, and **deny-default web access** (only a small allowlist of admin endpoints), with **no general browsing / email / productivity**. Tiered profiles run **Enterprise → Specialized → Privileged**. Admins use **separate accounts and devices** for productivity.

> [!tip] SC-100: privileged workstations and remote administration
> Maps directly to PAW. Secure remote admin flows through **Azure Bastion / jump servers** — never RDP from a productivity machine. (Bastion / JIT operations live in the [[40-Secure-Compute-Containers|Secure Compute]] unit.)

### CIEM — the major change

> [!danger] Stale-answer trap
> The standalone **Microsoft Entra Permissions Management** product is **no longer sold (since April 1, 2025) and was retired October 1, 2025**. "Use Entra Permissions Management" is a **stale answer**.

**CIEM now lives natively in Microsoft Defender for Cloud's Defender CSPM plan**, analyzing human and workload identities across **Azure, AWS, and GCP** to surface overprovisioned/inactive identities, enforce least privilege, and feed **attack-path / lateral-movement** analysis and **Cloud Security Explorer**. An SC-100 CIEM design should reference **Defender for Cloud CIEM**, *not* the retired Entra product. (The [[60-Posture-Governance-Compliance|Posture & Governance]] unit owns CSPM/CWPP depth; here CIEM is the identity-permissions lens.)

### AD DS hardening (SC-100)

What you produce for Active Directory is a written **hardening requirement set**, then a judgement on how well the directory would hold up against the usual attacks:

- Enforce **tier isolation** — Tier 0 admins never log on to lower tiers.
- Deploy **Windows LAPS** to randomize local admin passwords.
- **Remove standing membership** of Domain / Enterprise / Schema Admins (use just-in-time / PAM patterns).
- Protect domain controllers; restrict and monitor privileged groups.
- Detect AD attacks (Kerberoasting, DCSync, Golden Ticket) with **Defender for Identity** — the *detection* tooling belongs to the [[70-SecOps-SIEM-XDR-SOAR|Security Operations]] unit; here you produce the *requirements*.

### Securing tenant administration (SC-100)

Consolidate everything above into a coherent secure-administration design spanning the cloud tenant, SaaS, and multicloud: **PIM-gated eligible roles**, **phishing-resistant MFA via CA + authentication strength**, **protected actions** on tenant-control operations, **PAWs** for all control-plane admins, **break-glass governance**, and **access reviews** of admins and guests.

---

## AZ-500 (operate) ↔ SC-100 (design) — the through-line

| Concept | AZ-500 operates | SC-100 designs / evaluates |
|---|---|---|
| RBAC (Azure + Entra) | Assign built-in/custom roles at correct scope; fix limit errors | Delegation model via enterprise access model; least-privilege evaluation |
| PIM | Configure eligible assignments + role settings | Privileged-role delegation; evaluate PIM + access reviews + entitlement mgmt |
| MFA / CA | Implement MFA + CA policies for Azure | Modern auth strategy: CA + CAE + risk + protected actions; validate vs Zero Trust |
| App identities | Manage app regs, SPs, managed identities, consent | Workload-identity auth strategy (managed identity, federation, secretless) |
| External ID | Manage enterprise apps, guests, OAuth grants | B2B vs direct connect vs External ID, cross-tenant trust, Verified ID |
| Privileged access | (Azure Bastion / JIT covered in the compute unit) | Enterprise access model, PAW, secure admin, CIEM (Defender for Cloud), AD DS hardening |

---

## Cross-references

- **Quick recall:** [[01-Cheat-Sheet#1 Identity, Access & Privileged Access|Cheat-sheet — Unit 1]]
- **Highest-yield concepts + worked scenarios:** [[02-High-ROI-Explanations#Unit 1 — Identity, Access & Privileged Access|High-ROI — Unit 1]]
- **Glossary, exam index, deprecation/retirement timeline:** [[99-Appendix]]
- **Strategy & sequencing rationale:** [[00-Strategy-and-Map]]

### Downstream units that consume this unit's primitives

- [[20-Secure-Networking|Secure Networking & Edge Protection]] — Entra Internet/Private Access SSE consume Entra identity; identity is its prereq.
- [[30-Data-Storage-KeyVault|Data, Storage & Key Management]] — Key Vault access via RBAC and managed identity (wired here, taught there).
- [[40-Secure-Compute-Containers|Secure Compute, Containers & Endpoint Baselines]] — Bastion/JIT, AKS authentication, Windows LAPS.
- [[60-Posture-Governance-Compliance|Posture, Governance & Compliance]] — Azure Policy governance; **CIEM (Defender for Cloud)**.
- [[70-SecOps-SIEM-XDR-SOAR|Security Operations]] — Entra ID Protection risk-engine internals; Defender for Identity AD attack detection.
